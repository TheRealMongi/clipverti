import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createDatabaseClient } from "../../db/client";
import { authorize } from "../auth/authorize";
import { keyedHash } from "../auth/crypto";
import { googleService } from "../auth/google";
import { createOtpService, SESSION_MS } from "../auth/otp";
import { findSession, sessionCookie } from "../auth/session";
import { Database } from "../auth/test-database";
import { accountDeletionService, type DeletionStorage } from "./deletion";
import { handleAccount } from "./handler";

const secret = "account-deletion-test-secret-at-least-thirty-two-bytes";
const origin = "https://app.example.com";
const tokens = { a: "a".repeat(64), b: "b".repeat(64) };
const config = {
  APP_ENV: "production",
  APP_URL: origin,
  PRODUCTION_APP_URL: origin,
  EMAIL_FROM: "support@example.com",
  SUPPORT_EMAIL: "support@example.com",
  LEGAL_EMAIL: "legal@example.com",
  TAKEDOWN_EMAIL: "legal@example.com",
  AUTH_SECRET: secret,
  ACCOUNT_DELETION_ENABLED: "true",
};
class Storage implements DeletionStorage {
  keys = new Set<string>();
  deleted: string[] = [];
  fail = false;
  listCalls = 0;
  async list({ prefix, limit }: { prefix: string; limit: number }) {
    this.listCalls++;
    const keys = [...this.keys].filter((key) => key.startsWith(prefix)).sort();
    return {
      objects: keys.slice(0, limit).map((key) => ({ key })),
      truncated: keys.length > limit,
    };
  }
  async delete(keys: string[]) {
    if (this.fail) throw Error("private-provider-error");
    for (const key of keys) {
      this.deleted.push(key);
      this.keys.delete(key);
    }
  }
}
let db: Database;
let storage: Storage;
let now: number;
const cookie = (user: "a" | "b" = "a") => sessionCookie(tokens[user]);
const env = () => ({ ...config, DB: db, MEDIA: storage });
const service = () => accountDeletionService(env(), () => now);
function count(table: string) {
  return (
    db.sqlite.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get() as {
      n: number;
    }
  ).n;
}
beforeEach(async () => {
  db = new Database();
  storage = new Storage();
  now = Date.now();
  db.sqlite.exec(`
    INSERT INTO User VALUES('a','a@example.com',0),('b','b@example.com',0);
    INSERT INTO Project(id,user_id,title,source_file_ref,created_at) VALUES('pa','a','A','users/b/projects/pb/source.mp4',0),('pb','b','B','users/b/projects/pb/source.mp4',0);
    INSERT INTO Clip(id,project_id,start_ms,end_ms,hook_line,rank) VALUES('ca','pa',0,30000,'A',1),('cb','pb',0,30000,'B',1);
    INSERT INTO Job(id,project_id,stage,status,idempotency_key,created_at) VALUES('ja','pa','ingest','queued','a',0),('jb','pb','ingest','queued','b',0);
    INSERT INTO CreditLedger VALUES('la','a','purchase',100,'a',0),('lb','b','purchase',200,'b',0);
    INSERT INTO ConsentRecord VALUES('consent-a','a','pa','rights-v1',1),('consent-b','b','pb','rights-v1',2);
    INSERT INTO GoogleIdentity VALUES('google-a','a',0),('google-b','b',0);
    INSERT INTO AuthChallenge(id,email,code_hash,expires_at) VALUES('challenge-a','a@example.com','hash',9999999999999),('challenge-b','b@example.com','hash',9999999999999);
  `);
  for (const user of ["a", "b"] as const)
    await db
      .prepare("INSERT INTO AuthSession VALUES(?1,?2,?3)")
      .bind(
        await keyedHash(secret, "session", tokens[user]),
        user,
        now + SESSION_MS,
      )
      .run();
  storage.keys.add("users/a/projects/pa/source.mp4");
  storage.keys.add("users/a/orphaned-upload.bin");
  storage.keys.add("users/b/projects/pb/source.mp4");
});
afterEach(() => {
  vi.restoreAllMocks();
  db.sqlite.close();
});
async function begin() {
  const result = await service().remove(cookie());
  if (!result.cookie) throw Error("Missing test continuation");
  return result.cookie;
}
describe("durable owner-scoped deletion", () => {
  it("records intent before storage work, deletes all owned rows/media, preserves exact confirmations and B", async () => {
    for (let i = 0; i < 230; i++)
      storage.keys.add(`users/a/projects/pa/clip-${i}.mp4`);
    const resume = await begin();
    expect(storage.listCalls).toBe(0);
    expect(count("User")).toBe(2);
    const result = await service().remove(resume);
    expect(result.state).toBe("complete");
    for (const table of [
      "User",
      "Project",
      "Clip",
      "Job",
      "CreditLedger",
      "ConsentRecord",
      "GoogleIdentity",
      "AuthSession",
      "AuthChallenge",
    ])
      expect(count(table)).toBe(1);
    expect([...storage.keys]).toEqual(["users/b/projects/pb/source.mp4"]);
    expect(db.sqlite.prepare("SELECT * FROM ConsentArchive").all()).toEqual([
      {
        id: "consent-a",
        user_id: "a",
        project_id: "pa",
        wording_version: "rights-v1",
        recorded_at: 1,
      },
    ]);
    expect(
      db.sqlite
        .prepare(
          "SELECT user_id,initiating_session_hash,status FROM AccountDeletion",
        )
        .get(),
    ).toMatchObject({
      user_id: null,
      initiating_session_hash: null,
      status: "complete",
    });
    expect(await findSession(db, secret, cookie(), now)).toBeNull();
    expect(await findSession(db, secret, cookie("b"), now)).toHaveProperty(
      "id",
      "b",
    );
  });
  it("freezes existing principals and normal authentication while cleanup is pending", async () => {
    const principal = await authorize(
      new Request(origin, {
        method: "PATCH",
        headers: { Cookie: cookie(), Origin: origin },
      }),
      env(),
      () => now,
    );
    const client = createDatabaseClient(env(), principal);
    await begin();
    expect(await findSession(db, secret, cookie(), now)).toBeNull();
    await expect(
      authorize(
        new Request(origin, { headers: { Cookie: cookie() } }),
        env(),
        () => now,
      ),
    ).rejects.toHaveProperty("status", 401);
    await expect(client.getProject("pa")).rejects.toHaveProperty("status", 401);
    await expect(
      client.renameProject("pa", { title: "blocked" }),
    ).rejects.toHaveProperty("status", 401);
  });
  it("does not mint new email or Google sessions during deletion", async () => {
    await begin();
    let code = "";
    const otp = createOtpService({
      db,
      secret,
      now: () => now,
      sendCode: async (_email, value) => {
        code = value;
      },
    });
    const challenge = await otp.request("a@example.com", "network");
    expect(await otp.verify(challenge, code, "network")).toBeNull();
    const google = googleService({
      db,
      secret,
      clientId: "123-offline.apps.googleusercontent.com",
      clientSecret: "offline-client-secret-never-real",
      appUrl: origin,
      now: () => now,
      exchange: async () => ({ subject: "google-a", email: "a@example.com" }),
    });
    const started = await google.start("signin", "network", null);
    const state = new URL(started.authorizationUrl).searchParams.get("state");
    await expect(
      google.callback(
        new URLSearchParams({ state: state ?? "", code: "offline" }),
        started.cookie,
      ),
    ).rejects.toThrow();
    expect(count("AuthSession")).toBe(2);
  });
  it("is idempotent across duplicate starts, concurrent workers and completed retries", async () => {
    const [one, two] = await Promise.all([
      service().remove(cookie()),
      service().remove(cookie()),
    ]);
    expect(one.cookie).toBe(two.cookie);
    expect(count("AccountDeletion")).toBe(1);
    if (!one.cookie) throw Error("Missing continuation");
    await Promise.all([
      service().remove(one.cookie),
      service().remove(one.cookie),
    ]);
    const calls = storage.listCalls;
    expect((await service().remove(one.cookie)).state).toBe("complete");
    expect(storage.listCalls).toBe(calls);
    expect(count("ConsentArchive")).toBe(1);
  });
  it("keeps retryable progress on storage failure and completes through scheduled sweep without the browser", async () => {
    const resume = await begin();
    storage.fail = true;
    expect(await service().remove(resume)).toMatchObject({
      state: "deleting",
      retryable: true,
    });
    expect(count("User")).toBe(2);
    expect(count("ConsentArchive")).toBe(0);
    storage.fail = false;
    await service().sweep();
    expect((await service().status(resume)).state).toBe("complete");
    expect(count("User")).toBe(1);
  });
  it("uses bounded batches and resumes remaining pages", async () => {
    for (let i = 0; i < 450; i++) storage.keys.add(`users/a/many-${i}.bin`);
    const resume = await begin();
    expect((await service().remove(resume)).state).toBe("deleting");
    expect(storage.deleted).toHaveLength(400);
    expect((await service().remove(resume)).state).toBe("complete");
    expect([...storage.keys]).toEqual(["users/b/projects/pb/source.mp4"]);
  });
  it("recovers an expired lease without a second account or cross-user operation", async () => {
    const resume = await begin();
    db.sqlite
      .prepare(
        "UPDATE AccountDeletion SET status='clearing',lease_token='stale',lease_until=?",
      )
      .run(now + 60_000);
    expect((await service().remove(resume)).state).toBe("deleting");
    expect(storage.listCalls).toBe(0);
    now += 60_001;
    await service().sweep();
    expect((await service().status(resume)).state).toBe("complete");
  });
  it("rejects cross-prefix or malformed storage listings before deleting anything", async () => {
    const resume = await begin();
    vi.spyOn(storage, "list").mockResolvedValue({
      objects: [{ key: "users/b/projects/pb/source.mp4" }],
      truncated: false,
    });
    expect(await service().remove(resume)).toMatchObject({
      state: "deleting",
      retryable: true,
    });
    expect(storage.deleted).toHaveLength(0);
    expect(count("User")).toBe(2);
  });
  it("does not report completion when consent preservation conflicts", async () => {
    db.sqlite.exec(
      "INSERT INTO ConsentArchive VALUES('consent-a','different','different','different',99)",
    );
    const resume = await begin();
    expect(await service().remove(resume)).toMatchObject({
      state: "deleting",
      retryable: true,
    });
    expect(count("User")).toBe(2);
    expect(count("AuthChallenge")).toBe(2);
    expect(
      db.sqlite.prepare("SELECT status,last_error FROM AccountDeletion").get(),
    ).toMatchObject({ status: "clearing", last_error: "database" });
  });
  it("archives confirmations on parent deletion and makes confirmation/archive data immutable", () => {
    db.sqlite.exec("DELETE FROM Project WHERE id='pa'");
    expect(count("ConsentArchive")).toBe(1);
    expect(() =>
      db.sqlite.exec("UPDATE ConsentRecord SET wording_version='edited'"),
    ).toThrow();
    expect(() =>
      db.sqlite.exec("UPDATE ConsentArchive SET wording_version='edited'"),
    ).toThrow();
    expect(() => db.sqlite.exec("DELETE FROM ConsentArchive")).toThrow();
  });
  it("clears only email-specific throttles, retains shared budgets, and expires anonymous completion receipts", async () => {
    for (const scope of ["request-email", "request-cooldown"])
      await db
        .prepare("INSERT INTO AuthRateLimit VALUES(?1,1,?2)")
        .bind(
          await keyedHash(secret, `rate:${scope}`, "a@example.com"),
          now + 600000,
        )
        .run();
    db.sqlite.exec(
      "INSERT INTO AuthRateLimit VALUES('shared-network',1,9999999999999)",
    );
    const resume = await begin();
    await service().remove(resume);
    expect(count("AuthRateLimit")).toBe(1);
    now += 86_400_001;
    await expect(service().status(resume)).rejects.toHaveProperty(
      "status",
      401,
    );
    await service().sweep();
    expect(count("AccountDeletion")).toBe(0);
    expect(count("ConsentArchive")).toBe(1);
  });
  it("can recover continuation after the initial response was lost", async () => {
    const resume = await begin();
    const status = await service().status(cookie());
    expect(status).toMatchObject({ state: "deleting", cookie: resume });
  });
});
function req(
  method = "DELETE",
  body: unknown = { confirmation: "DELETE" },
  ownerCookie = cookie(),
  requestOrigin = origin,
) {
  return new Request(`${origin}/api/account?userId=b`, {
    method,
    headers: {
      Cookie: ownerCookie,
      Origin: requestOrigin,
      "Content-Type": "application/json",
      "CF-Connecting-IP": "192.0.2.1",
    },
    ...(method === "GET" ? {} : { body: JSON.stringify(body) }),
  });
}
describe("account deletion HTTP boundary", () => {
  it("requires authentication, exact confirmation, configured flag and trusted Origin", async () => {
    expect(
      (
        await handleAccount(
          req("DELETE", { confirmation: "DELETE" }, ""),
          env(),
        )
      ).status,
    ).toBe(401);
    expect(
      (await handleAccount(req("DELETE", { confirmation: "delete" }), env()))
        .status,
    ).toBe(400);
    expect(
      (
        await handleAccount(
          req("DELETE", { confirmation: "DELETE", userId: "b" }),
          env(),
        )
      ).status,
    ).toBe(400);
    expect(
      (
        await handleAccount(
          req(
            "DELETE",
            { confirmation: "DELETE" },
            cookie(),
            "https://evil.example",
          ),
          env(),
        )
      ).status,
    ).toBe(403);
    const disabled = { ...env(), ACCOUNT_DELETION_ENABLED: "false" };
    expect((await handleAccount(req(), disabled)).status).toBe(503);
    expect(count("User")).toBe(2);
    expect(storage.deleted).toHaveLength(0);
  });
  it("never returns continuation secrets in JSON and completes only the signed-in owner", async () => {
    const start = await handleAccount(req(), env());
    expect(start.status).toBe(202);
    const startBody = await start.json();
    expect(startBody).toEqual({ state: "deleting", retryable: false });
    expect(start.headers.get("Cache-Control")).toBe("no-store");
    const resume = start.headers.get("Set-Cookie");
    if (!resume) throw Error("Missing test cookie");
    for (const flag of [
      "Secure",
      "HttpOnly",
      "SameSite=Lax",
      "Path=/",
      "Max-Age=86400",
    ])
      expect(resume).toContain(flag);
    const finish = await handleAccount(
      req("DELETE", { confirmation: "DELETE" }, resume),
      env(),
    );
    expect(finish.status).toBe(200);
    expect(await finish.json()).toEqual({
      state: "complete",
      retryable: false,
    });
    expect(finish.headers.get("Set-Cookie")).toContain(
      "__Host-clipverti_session=;",
    );
    expect(db.sqlite.prepare("SELECT email FROM User").get()?.email).toBe(
      "b@example.com",
    );
    expect([...storage.keys]).toEqual(["users/b/projects/pb/source.mp4"]);
  });
  it("rate-limits repeated invalid deletion capabilities without data loss", async () => {
    for (let i = 0; i < 90; i++)
      await handleAccount(
        req(
          "DELETE",
          { confirmation: "DELETE" },
          "__Host-clipverti_deletion=" + "c".repeat(64),
        ),
        env(),
      );
    const response = await handleAccount(
      req("DELETE", { confirmation: "DELETE" }, ""),
      env(),
    );
    expect(response.status).toBe(429);
    expect(Number(response.headers.get("Retry-After"))).toBeGreaterThan(0);
    expect(count("User")).toBe(2);
  });
});

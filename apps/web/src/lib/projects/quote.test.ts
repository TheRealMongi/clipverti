import { beforeEach, afterEach, describe, it, expect, vi } from "vitest";
import { creditQuoteSchema } from "@clipverti/shared/credits";
import { Database } from "../auth/test-database";
import { sessionCookie } from "../auth/session";
import { keyedHash } from "../auth/crypto";
import { accountDeletionService } from "../account/deletion";
import { handleProjectQuote } from "./quote";
const origin = "https://app.example.com",
  secret = "quote-test-secret-with-at-least-thirty-two-bytes",
  id = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
  other = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
  tokens = { a: "a".repeat(64), b: "b".repeat(64) };
let db: Database, now: number;
const env = () => ({
  DB: db,
  AUTH_SECRET: secret,
  APP_ENV: "production",
  APP_URL: origin,
  PRODUCTION_APP_URL: origin,
  EMAIL_FROM: "support@example.com",
  SUPPORT_EMAIL: "support@example.com",
  LEGAL_EMAIL: "legal@example.com",
  TAKEDOWN_EMAIL: "takedown@example.com",
  PROJECTS_ENABLED: "true",
});
const request = (user: "a" | "b" = "a", method = "GET", path = "") =>
  new Request(`${origin}/api/projects/${id}/quote${path}`, {
    method,
    headers: {
      Cookie: sessionCookie(tokens[user]),
      "CF-Connecting-IP": "192.0.2.1",
    },
  });
const quote = (user: "a" | "b" = "a", projectId = id) =>
  handleProjectQuote(request(user), env(), projectId, () => now);
async function ledger(
  owner: string,
  kind: string,
  amount: number,
  ref = crypto.randomUUID(),
) {
  await db
    .prepare("INSERT INTO CreditLedger VALUES(?1,?2,?3,?4,?5,?6)")
    .bind(crypto.randomUUID(), owner, kind, amount, ref, now)
    .run();
}
function setDuration(duration: number) {
  db.sqlite
    .prepare("UPDATE Project SET duration_ms=? WHERE id=?")
    .run(duration, id);
  const metadata = {
    sizeBytes: 32,
    durationMs: duration,
    width: 16,
    height: 16,
    codec: "h264",
    hasAudio: false,
    frameDecoded: true,
  };
  db.sqlite
    .prepare("UPDATE ProjectUpload SET metadata_json=? WHERE project_id=?")
    .run(JSON.stringify(metadata), id);
}
beforeEach(async () => {
  db = new Database();
  now = Date.now();
  db.sqlite.exec(
    "INSERT INTO User VALUES('a','a@example.com',0),('b','b@example.com',0)",
  );
  for (const owner of ["a", "b"] as const)
    await db
      .prepare("INSERT INTO AuthSession VALUES(?1,?2,?3)")
      .bind(
        await keyedHash(secret, "session", tokens[owner]),
        owner,
        now + 86400000,
      )
      .run();
  for (const [projectId, owner] of [
    [id, "a"],
    [other, "b"],
  ] as const) {
    await db
      .prepare(
        "INSERT INTO Project(id,user_id,title,status,duration_ms,created_at) VALUES(?1,?2,'Source','ready',75000,?3)",
      )
      .bind(projectId, owner, now)
      .run();
    await db
      .prepare(
        "INSERT INTO UploadSession VALUES(?1,?2,?3,'video.mp4',32,'video/mp4',?4,'provider','complete',?5,?6,0)",
      )
      .bind(
        projectId,
        owner,
        crypto.randomUUID(),
        `users/${owner}/projects/${projectId}/source`,
        now,
        now + 86400000,
      )
      .run();
    await db
      .prepare(
        "INSERT INTO ProjectUpload(project_id,user_id,upload_id,parts_json,parts_hash,state,measured_size,source_etag,metadata_json,updated_at) VALUES(?1,?2,?1,'[]',?3,'ready',32,'etag',?4,?5)",
      )
      .bind(
        projectId,
        owner,
        "a".repeat(64),
        JSON.stringify({
          sizeBytes: 32,
          durationMs: 75000,
          width: 16,
          height: 16,
          codec: "h264",
          hasAudio: false,
          frameDecoded: true,
        }),
        now,
      )
      .run();
  }
});
afterEach(() => {
  vi.restoreAllMocks();
  db.sqlite.close();
});
describe("read-only authoritative credit quotes", () => {
  it("quotes actual saved duration and genuine empty-ledger zero without granting a trial", async () => {
    const response = await quote();
    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(creditQuoteSchema.parse(await response.json())).toMatchObject({
      ownerId: "a",
      projectId: id,
      sourceDurationMs: 75000,
      requiredSeconds: 75,
      balanceSeconds: 0,
      missingSeconds: 75,
      affordable: false,
    });
  });
  it("aggregates only the signed-in owner's append-only purchases/spends/refunds", async () => {
    await ledger("a", "purchase", 3600);
    await ledger("a", "spend", -120);
    await ledger("a", "refund", 60);
    await ledger("b", "purchase", 9000);
    expect(creditQuoteSchema.parse(await (await quote()).json())).toMatchObject(
      {
        balanceSeconds: 3540,
        requiredSeconds: 75,
        affordable: true,
        missingSeconds: 0,
      },
    );
  });
  it("rejects cross-account reads with the same neutral404as missing projects", async () => {
    await ledger("a", "purchase", 3600);
    const foreign = await quote("b"),
      missing = await quote("b", crypto.randomUUID());
    expect(foreign.status).toBe(404);
    expect(await foreign.json()).toEqual(await missing.json());
    expect((await quote("b", other)).status).toBe(200);
  });
  it("uses server metadata rather than browser duration or balance query parameters", async () => {
    await ledger("a", "purchase", 60);
    setDuration(60001);
    const response = await handleProjectQuote(
      request("a", "GET", "?durationMs=1&balance=999999"),
      env(),
      id,
      () => now,
    );
    expect(creditQuoteSchema.parse(await response.json())).toMatchObject({
      requiredSeconds: 61,
      balanceSeconds: 60,
      missingSeconds: 1,
      affordable: false,
    });
  });
  it("does not multiply cost by selected platforms or requested clip count", async () => {
    await db
      .prepare(
        "INSERT INTO ProjectSelection VALUES(?1,'a',?2,'2026-12-12.1',1,?3)",
      )
      .bind(
        id,
        JSON.stringify({
          platforms: ["tiktok", "x"],
          advanced: {
            mode: "custom",
            minSeconds: 20,
            maxSeconds: 90,
            requestedClips: 10,
          },
        }),
        now,
      )
      .run();
    expect(
      creditQuoteSchema.parse(await (await quote()).json()).requiredSeconds,
    ).toBe(75);
  });
  it("never adds a ledger entry,hold,job or consent when opened or refreshed", async () => {
    await ledger("a", "purchase", 3600);
    for (let n = 0; n < 3; n++) expect((await quote()).status).toBe(200);
    for (const [table, expected] of [
      ["CreditLedger", 1],
      ["Job", 0],
      ["ConsentRecord", 0],
    ] as const)
      expect(
        (
          db.sqlite.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get() as {
            n: number;
          }
        ).n,
      ).toBe(expected);
  });
  it("rechecks the balance on a fresh read instead of treating a prior quote as reservation", async () => {
    await ledger("a", "purchase", 75);
    expect(
      creditQuoteSchema.parse(await (await quote()).json()).affordable,
    ).toBe(true);
    await ledger("a", "spend", -1);
    expect(creditQuoteSchema.parse(await (await quote()).json())).toMatchObject(
      { balanceSeconds: 74, missingSeconds: 1, affordable: false },
    );
  });
  it.each(["processing", "failed", "uploading"])(
    "refuses an owned source in %s state",
    async (status) => {
      db.sqlite
        .prepare("UPDATE Project SET status=? WHERE id=?")
        .run(status, id);
      expect((await quote()).status).toBe(409);
    },
  );
  it("refuses unconfirmed completed-probe evidence", async () => {
    db.sqlite
      .prepare(
        "UPDATE ProjectUpload SET state='unconfirmed' WHERE project_id=?",
      )
      .run(id);
    expect((await quote()).status).toBe(409);
  });
  it("fails closed on mismatched or corrupt stored duration evidence", async () => {
    db.sqlite
      .prepare("UPDATE Project SET duration_ms=76000 WHERE id=?")
      .run(id);
    expect((await quote()).status).toBe(503);
    db.sqlite
      .prepare("UPDATE ProjectUpload SET metadata_json='{}' WHERE project_id=?")
      .run(id);
    expect((await quote()).status).toBe(503);
  });
  it("does not turn an invalid negative balance into a free affordable quote", async () => {
    await ledger("a", "spend", -1);
    const r = await quote();
    expect(r.status).toBe(503);
    expect(await r.json()).not.toHaveProperty("balanceSeconds");
  });
  it("blocks missing/expired sessions and a deleting account", async () => {
    const unauth = request();
    unauth.headers.delete("Cookie");
    expect(
      (await handleProjectQuote(unauth, env(), id, () => now)).status,
    ).toBe(401);
    await accountDeletionService(
      {
        ...env(),
        MEDIA: {
          async list() {
            return { objects: [], truncated: false };
          },
          async delete(_keys: string[]) {},
        },
      },
      () => now,
    ).remove(sessionCookie(tokens.a));
    expect((await quote()).status).toBe(401);
  });
  it("rechecks authorization after reading data", async () => {
    const original = db.prepare.bind(db);
    let revoked = false;
    vi.spyOn(db, "prepare").mockImplementation((sql) => {
      const statement = original(sql);
      if (sql.startsWith("SELECT p.status,p.duration_ms")) {
        const first = statement.first;
        statement.first = async <T>() => {
          const result = (await Reflect.apply(
            first,
            statement,
            [],
          )) as T | null;
          db.sqlite.exec("DELETE FROM AuthSession WHERE user_id='a'");
          revoked = true;
          return result;
        };
      }
      return statement;
    });
    expect((await quote()).status).toBe(401);
    expect(revoked).toBe(true);
  });
  it("requires identity/readiness feature support and only accepts GET", async () => {
    const disabled = { ...env(), PROJECTS_ENABLED: "false" };
    expect((await handleProjectQuote(request(), disabled, id)).status).toBe(
      503,
    );
    expect(
      (await handleProjectQuote(request("a", "POST"), env(), id)).status,
    ).toBe(405);
    expect(
      (await handleProjectQuote(request(), env(), "invalid-id")).status,
    ).toBe(400);
  });
  it("rate limits authenticated snapshots", async () => {
    let status = 0;
    for (let n = 0; n < 121; n++) status = (await quote()).status;
    expect(status).toBe(429);
  });
});

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createDatabaseClient } from "../../db/client";
import { authorize, type Principal } from "./authorize";
import { keyedHash } from "./crypto";
import { sessionCookie } from "./session";
import { Database } from "./test-database";

const secret = "authorization-test-secret-at-least-thirty-two-bytes";
const origin = "https://app.example.com";
const config = {
  APP_ENV: "production",
  APP_URL: origin,
  PRODUCTION_APP_URL: origin,
  EMAIL_FROM: "support@example.com",
  SUPPORT_EMAIL: "support@example.com",
  LEGAL_EMAIL: "legal@example.com",
  TAKEDOWN_EMAIL: "legal@example.com",
  AUTH_SECRET: secret,
};
let db: Database;
let now: number;
const tokens = { a: "a".repeat(64), b: "b".repeat(64) };
beforeEach(async () => {
  db = new Database();
  now = 1_800_000_000_000;
  db.sqlite.exec(`
    INSERT INTO User VALUES('a','a@example.com',0),('b','b@example.com',0);
    INSERT INTO Project(id,user_id,title,source_file_ref,created_at) VALUES
      ('pa','a','A','users/a/projects/pa/source.mp4',1),
      ('pa2','a','A2',NULL,2),
      ('pb','b','B','users/b/projects/pb/source.mp4',3);
    INSERT INTO Clip(id,project_id,start_ms,end_ms,hook_line,rank) VALUES
      ('ca','pa',0,30000,'A clip',1),('cb','pb',0,30000,'B clip',1);
    INSERT INTO CreditLedger VALUES('la','a','purchase',100,'purchase-a',1),('lb','b','purchase',999,'purchase-b',1);
  `);
  for (const user of ["a", "b"] as const) {
    await db
      .prepare("INSERT INTO AuthSession VALUES(?1,?2,?3)")
      .bind(
        await keyedHash(secret, "session", tokens[user]),
        user,
        now + 60_000,
      )
      .run();
  }
});
afterEach(() => {
  vi.restoreAllMocks();
  db.sqlite.close();
});
function request(user: "a" | "b", method = "GET", requestOrigin = origin) {
  return new Request(`${origin}/api/projects?userId=b`, {
    method,
    headers: {
      Cookie: sessionCookie(tokens[user]),
      Origin: requestOrigin,
      "X-User-Id": "b",
    },
  });
}
async function client(
  user: "a" | "b" = "a",
  method = "GET",
  requestOrigin = origin,
) {
  const principal = await authorize(
    request(user, method, requestOrigin),
    { ...config, DB: db },
    () => now,
  );
  return createDatabaseClient({ DB: db }, principal);
}
describe("session-derived authorization", () => {
  it("ignores spoofed owner headers/query values and reads only current user's records", async () => {
    const a = await client();
    const b = await client("b");
    expect(await a.getProject("pa")).toMatchObject({ user_id: "a" });
    expect(await a.getProject("pb")).toBeNull();
    expect(await a.getClip("cb")).toBeNull();
    expect((await a.listProjects()).map((p) => p.id)).toEqual(["pa2", "pa"]);
    expect(await a.listClips("pb")).toEqual([]);
    expect((await a.listClips("pa")).map((c) => c.id)).toEqual(["ca"]);
    expect(await a.getCreditBalance()).toBe(100);
    expect(await b.getCreditBalance()).toBe(999);
    expect(await b.getProject("pa")).toBeNull();
    expect(await b.getClip("ca")).toBeNull();
  });
  it("rejects missing, forged and duplicate session cookies", async () => {
    for (const cookie of [
      "",
      sessionCookie("c".repeat(64)),
      `${sessionCookie(tokens.a)}; ${sessionCookie(tokens.b)}`,
    ]) {
      const req = new Request(origin, {
        headers: { Cookie: cookie, "X-User-Id": "a" },
      });
      await expect(
        authorize(req, { ...config, DB: db }, () => now),
      ).rejects.toHaveProperty("status", 401);
    }
  });
  it("rejects forged and copied principal objects at runtime", async () => {
    const real = await authorize(
      request("a"),
      { ...config, DB: db },
      () => now,
    );
    for (const principal of [
      { id: "b", email: "b@example.com" },
      { ...real },
    ]) {
      expect(() =>
        createDatabaseClient({ DB: db }, principal as Principal),
      ).toThrow();
    }
  });
  it("does not let a principal from another database authorize coincident user IDs", async () => {
    const principal = await authorize(
      request("a"),
      { ...config, DB: db },
      () => now,
    );
    const other = new Database();
    try {
      other.sqlite.exec("INSERT INTO User VALUES('a','other@example.com',0)");
      await other
        .prepare("INSERT INTO AuthSession VALUES(?1,'a',?2)")
        .bind(await keyedHash(secret, "session", tokens.a), now + 60_000)
        .run();
      expect(() => createDatabaseClient({ DB: other }, principal)).toThrow();
    } finally {
      other.sqlite.close();
    }
  });
  it("rechecks expiry, revocation and deleted owner after the client was created", async () => {
    const a = await client("a", "PATCH");
    now += 60_000;
    await expect(a.getProject("pa")).rejects.toHaveProperty("status", 401);
    await expect(
      a.renameProject("pa", { title: "expired" }),
    ).rejects.toHaveProperty("status", 401);
    now -= 60_000;
    db.sqlite.prepare("DELETE FROM AuthSession WHERE user_id='a'").run();
    await expect(a.listProjects()).rejects.toHaveProperty("status", 401);
    const b = await client("b");
    db.sqlite.prepare("DELETE FROM User WHERE id='b'").run();
    await expect(b.getCreditBalance()).rejects.toHaveProperty("status", 401);
  });
});
describe("ownership constrained writes", () => {
  it("allows legitimate project/clip writes, with owner generated by session", async () => {
    const a = await client("a", "PATCH");
    expect(await a.renameProject("pa", { title: "New A" })).toMatchObject({
      id: "pa",
      user_id: "a",
      title: "New A",
    });
    expect(await a.setClipStatus("ca", "kept")).toMatchObject({
      id: "ca",
      status: "kept",
    });
    const created = await a.createProject({ title: "Created by A" });
    expect(created.user_id).toBe("a");
    expect(created.status).toBe("uploading");
    expect(created.source_file_ref).toBeNull();
  });
  it("rejects guessed other-user IDs without modifying them", async () => {
    const a = await client("a", "PATCH");
    for (const id of ["pb", "missing"])
      await expect(
        a.renameProject(id, { title: "stolen" }),
      ).rejects.toHaveProperty("status", 404);
    for (const id of ["cb", "missing"])
      await expect(a.setClipStatus(id, "removed")).rejects.toHaveProperty(
        "status",
        404,
      );
    expect(
      db.sqlite.prepare("SELECT title FROM Project WHERE id='pb'").get()?.title,
    ).toBe("B");
    expect(
      db.sqlite.prepare("SELECT status FROM Clip WHERE id='cb'").get()?.status,
    ).toBe("suggested");
  });
  it("prevents ownership injection, invalid IDs, status values and unbounded lists", async () => {
    const a = await client("a", "PATCH");
    await expect(
      a.createProject({ title: "Injected", user_id: "b" }),
    ).rejects.toThrow();
    await expect(
      a.renameProject("pa", { title: "Injected", user_id: "b" }),
    ).rejects.toThrow();
    await expect(a.getProject("pa' OR 1=1 --")).rejects.toThrow();
    await expect(a.setClipStatus("ca", "complete")).rejects.toThrow();
    await expect(a.listProjects(101)).rejects.toThrow();
    await expect(a.listClips("pa", -1)).rejects.toThrow();
    const title = "Quote '; UPDATE Project SET user_id='b'; --";
    expect(await a.renameProject("pa", { title })).toMatchObject({
      user_id: "a",
      title,
    });
  });
  it.each([
    ["GET", origin],
    ["PATCH", "https://evil.example"],
    ["POST", ""],
  ])("blocks writes for %s origin %s", async (method, requestOrigin) => {
    const a = await client("a", method, requestOrigin);
    expect(await a.getProject("pa")).toHaveProperty("id", "pa");
    await expect(
      a.renameProject("pa", { title: "denied" }),
    ).rejects.toHaveProperty("status", 403);
    await expect(a.setClipStatus("ca", "kept")).rejects.toHaveProperty(
      "status",
      403,
    );
    await expect(a.createProject({ title: "denied" })).rejects.toHaveProperty(
      "status",
      403,
    );
  });
  it("includes the live session predicate in the write itself, beyond a preflight check", async () => {
    const a = await client("a", "PATCH");
    const prepare = db.prepare.bind(db);
    vi.spyOn(db, "prepare").mockImplementation((sql) => {
      if (sql.startsWith("UPDATE Project"))
        db.sqlite.prepare("DELETE FROM AuthSession WHERE user_id='a'").run();
      return prepare(sql);
    });
    await expect(
      a.renameProject("pa", { title: "revoked mid-flight" }),
    ).rejects.toHaveProperty("status", 404);
    expect(
      db.sqlite.prepare("SELECT title FROM Project WHERE id='pa'").get()?.title,
    ).toBe("A");
  });
});
describe("project file access boundary", () => {
  it("permits owned file operations and prevents reading or changing another user's bytes", async () => {
    const a = await client("a", "PATCH");
    const own = "users/a/projects/pa/source.mp4",
      other = "users/b/projects/pb/source.mp4";
    const storage = new Map([
      [own, "A media"],
      [other, "B media"],
    ]);
    expect(
      await a.withProjectFile("pa", own, "read", async (key) =>
        storage.get(key),
      ),
    ).toBe("A media");
    await a.withProjectFile("pa", own, "write", async (key) => {
      storage.set(key, "A edited");
    });
    const operation = vi.fn(async (key: string) => {
      storage.set(key, "stolen");
      return storage.get(key);
    });
    await expect(
      a.withProjectFile("pb", other, "read", operation),
    ).rejects.toHaveProperty("status", 404);
    await expect(
      a.withProjectFile("pb", other, "write", operation),
    ).rejects.toHaveProperty("status", 404);
    await expect(
      a.withProjectFile("pa", other, "read", operation),
    ).rejects.toHaveProperty("status", 403);
    await expect(
      a.withProjectFile("pa", other, "write", operation),
    ).rejects.toHaveProperty("status", 403);
    expect(operation).not.toHaveBeenCalled();
    expect(storage.get(other)).toBe("B media");
    expect(storage.get(own)).toBe("A edited");
  });
  it.each([
    "users/a/projects/pa/../pb/source.mp4",
    "users/a/projects/pa/%2e%2e/source.mp4",
    "users/a/projects/pa/a%2fb.mp4",
    "users/a/projects/pa//source.mp4",
    "users/a/projects/pa/",
    "users/a/projects/pa/\\source.mp4",
    "users/a/projects/pa2/source.mp4",
    "users/a/projects/pa/source.mp4\u0000",
  ])("rejects malformed or mismatched key %s", async (key) => {
    const a = await client();
    const operation = vi.fn();
    await expect(
      a.withProjectFile("pa", key, "read", operation),
    ).rejects.toHaveProperty("status", 403);
    expect(operation).not.toHaveBeenCalled();
  });
  it("never trusts a source reference pointing outside the owner's namespace", async () => {
    db.sqlite
      .prepare(
        "UPDATE Project SET source_file_ref='users/b/projects/pb/source.mp4' WHERE id='pa'",
      )
      .run();
    const a = await client();
    const project = await a.getProject("pa");
    const operation = vi.fn();
    await expect(
      a.withProjectFile(
        "pa",
        project?.source_file_ref ?? "",
        "read",
        operation,
      ),
    ).rejects.toHaveProperty("status", 403);
    expect(operation).not.toHaveBeenCalled();
  });
  it("rejects file writes from read-only requests and file reads after revocation", async () => {
    const a = await client();
    const operation = vi.fn();
    await expect(
      a.withProjectFile(
        "pa",
        "users/a/projects/pa/source.mp4",
        "write",
        operation,
      ),
    ).rejects.toHaveProperty("status", 403);
    db.sqlite.exec("DELETE FROM AuthSession WHERE user_id='a'");
    await expect(
      a.withProjectFile(
        "pa",
        "users/a/projects/pa/source.mp4",
        "read",
        operation,
      ),
    ).rejects.toHaveProperty("status", 401);
    expect(operation).not.toHaveBeenCalled();
  });
});

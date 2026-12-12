import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PLATFORM_PRESET_VERSION } from "@clipverti/shared/presets/platforms";
import { selectionReplySchema } from "@clipverti/shared/presets/selection";
import { Database } from "../auth/test-database";
import { keyedHash } from "../auth/crypto";
import { sessionCookie } from "../auth/session";
import { accountDeletionService } from "../account/deletion";
import { safeWorkspaceReturn } from "./client";
import { handleProjectSelection } from "./selection";
const origin = "https://app.example.com",
  secret = "project-selection-test-secret-over-thirty-two-bytes",
  id = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
  other = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
  tokens = { a: "a".repeat(64), b: "b".repeat(64) };
const selection = {
    platforms: ["tiktok", "x"],
    advanced: { mode: "automatic" },
  },
  custom = {
    platforms: ["linkedin"],
    advanced: {
      mode: "custom",
      minSeconds: 30,
      maxSeconds: 60,
      requestedClips: 4,
    },
  };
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
const request = (method = "GET", user: "a" | "b" = "a", body?: unknown) =>
  new Request(`${origin}/api/projects/${id}/settings`, {
    method,
    headers: {
      Origin: origin,
      Cookie: sessionCookie(tokens[user]),
      "CF-Connecting-IP": "192.0.2.1",
      "Content-Type": "application/json",
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
const get = (user: "a" | "b" = "a", projectId = id) =>
  handleProjectSelection(request("GET", user), env(), projectId, () => now);
const put = (
  revision = 0,
  value: unknown = selection,
  user: "a" | "b" = "a",
  projectId = id,
) =>
  handleProjectSelection(
    request("PUT", user, {
      revision,
      presetVersion: PLATFORM_PRESET_VERSION,
      selection: value,
    }),
    env(),
    projectId,
    () => now,
  );
const count = () =>
  (
    db.sqlite.prepare("SELECT COUNT(*) AS n FROM ProjectSelection").get() as {
      n: number;
    }
  ).n;
beforeEach(async () => {
  db = new Database();
  now = Date.now();
  db.sqlite.exec(
    "INSERT INTO User VALUES('a','a@example.com',0),('b','b@example.com',0)",
  );
  for (const user of ["a", "b"] as const)
    await db
      .prepare("INSERT INTO AuthSession VALUES(?1,?2,?3)")
      .bind(
        await keyedHash(secret, "session", tokens[user]),
        user,
        now + 86400000,
      )
      .run();
  for (const [projectId, user] of [
    [id, "a"],
    [other, "b"],
  ] as const) {
    await db
      .prepare(
        "INSERT INTO Project(id,user_id,title,status,duration_ms,created_at) VALUES(?1,?2,'Source','ready',60000,?3)",
      )
      .bind(projectId, user, now)
      .run();
    await db
      .prepare(
        "INSERT INTO UploadSession VALUES(?1,?2,?3,'video.mp4',32,'video/mp4',?4,'provider','complete',?5,?6,0)",
      )
      .bind(
        projectId,
        user,
        crypto.randomUUID(),
        `users/${user}/projects/${projectId}/source`,
        now,
        now + 86400000,
      )
      .run();
    await db
      .prepare(
        "INSERT INTO ProjectUpload(project_id,user_id,upload_id,parts_json,parts_hash,state,measured_size,source_etag,metadata_json,updated_at) VALUES(?1,?2,?1,'[]',?3,'ready',32,'etag','{}',?4)",
      )
      .bind(projectId, user, "a".repeat(64), now)
      .run();
  }
});
afterEach(() => {
  vi.restoreAllMocks();
  db.sqlite.close();
});
describe("owned platform settings API", () => {
  it("returns automatic empty defaults without creating hidden global settings", async () => {
    const response = await get();
    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(selectionReplySchema.parse(await response.json())).toEqual({
      revision: 0,
      presetVersion: PLATFORM_PRESET_VERSION,
      selection: { platforms: [], advanced: { mode: "automatic" } },
    });
    expect(count()).toBe(0);
  });
  it("saves and restores project choices for another signed-in session of the same account", async () => {
    expect((await put()).status).toBe(200);
    const first = selectionReplySchema.parse(await (await get()).json());
    expect(first).toMatchObject({ revision: 1, selection });
    const token = "c".repeat(64);
    await db
      .prepare("INSERT INTO AuthSession VALUES(?1,'a',?2)")
      .bind(await keyedHash(secret, "session", token), now + 86400000)
      .run();
    const r = request();
    r.headers.set("Cookie", sessionCookie(token));
    expect(
      selectionReplySchema.parse(
        await (await handleProjectSelection(r, env(), id, () => now)).json(),
      ),
    ).toEqual(first);
    expect((await put(1, custom)).status).toBe(200);
    expect(
      selectionReplySchema.parse(await (await get()).json()),
    ).toMatchObject({ revision: 2, selection: custom });
    expect(count()).toBe(1);
  });
  it("returns neutral404for another user's settings and refuses writes", async () => {
    await put();
    const foreign = await get("b"),
      missing = await get("b", crypto.randomUUID());
    expect(foreign.status).toBe(404);
    expect(await foreign.json()).toEqual(await missing.json());
    expect((await put(0, selection, "b")).status).toBe(404);
    expect(count()).toBe(1);
  });
  it("does not overwrite concurrent or stale changes", async () => {
    const replies = await Promise.all([put(), put(0, custom)]);
    expect(replies.map((r) => r.status).sort()).toEqual([200, 409]);
    expect(count()).toBe(1);
    const before = selectionReplySchema.parse(await (await get()).json());
    expect((await put(0, custom)).status).toBe(409);
    expect(selectionReplySchema.parse(await (await get()).json())).toEqual(
      before,
    );
  });
  it("does not create a row using a future revision or accept an old preset version", async () => {
    expect((await put(2)).status).toBe(409);
    expect(count()).toBe(0);
    expect(
      (
        await handleProjectSelection(
          request("PUT", "a", {
            revision: 0,
            presetVersion: "2025-01-01.1",
            selection,
          }),
          env(),
          id,
          () => now,
        )
      ).status,
    ).toBe(400);
  });
  it("validates destination IDs, custom fields, counts and ranges on the server", async () => {
    for (const value of [
      { platforms: ["twitter"], advanced: { mode: "automatic" } },
      { platforms: ["x", "x"], advanced: { mode: "automatic" } },
      {
        platforms: ["x"],
        advanced: {
          mode: "custom",
          minSeconds: 90,
          maxSeconds: 20,
          requestedClips: 4,
        },
      },
      { ...custom, advanced: { ...custom.advanced, requestedClips: 11 } },
      { ...custom, userId: "b" },
    ])
      expect((await put(0, value)).status).toBe(400);
    expect(count()).toBe(0);
  });
  it("requires same-origin writes and a valid session", async () => {
    const foreign = request("PUT", "a", {
      revision: 0,
      presetVersion: PLATFORM_PRESET_VERSION,
      selection,
    });
    foreign.headers.set("Origin", "https://other.example");
    expect(
      (await handleProjectSelection(foreign, env(), id, () => now)).status,
    ).toBe(403);
    const r = request();
    r.headers.delete("Cookie");
    expect((await handleProjectSelection(r, env(), id, () => now)).status).toBe(
      401,
    );
  });
  it("bounds the request body and requires JSON", async () => {
    expect(
      (
        await handleProjectSelection(
          request("PUT", "a", { padding: "x".repeat(33000) }),
          env(),
          id,
          () => now,
        )
      ).status,
    ).toBe(413);
    const r = request("PUT", "a", selection);
    r.headers.set("Content-Type", "text/plain");
    expect((await handleProjectSelection(r, env(), id, () => now)).status).toBe(
      415,
    );
  });
  it("rejects settings for unverified or processing sources", async () => {
    db.sqlite
      .prepare("UPDATE ProjectUpload SET state='checking' WHERE project_id=?")
      .run(id);
    expect((await get()).status).toBe(409);
    expect((await put()).status).toBe(409);
    db.sqlite
      .prepare("UPDATE ProjectUpload SET state='ready' WHERE project_id=?")
      .run(id);
    db.sqlite
      .prepare("UPDATE Project SET status='processing' WHERE id=?")
      .run(id);
    expect((await put()).status).toBe(409);
    expect(count()).toBe(0);
  });
  it("rechecks readiness in the actual write instead of trusting an earlier read", async () => {
    const original = db.prepare.bind(db);
    vi.spyOn(db, "prepare").mockImplementation((sql) => {
      if (sql.startsWith("INSERT INTO ProjectSelection"))
        db.sqlite
          .prepare("UPDATE Project SET status='processing' WHERE id=?")
          .run(id);
      return original(sql);
    });
    expect((await put()).status).toBe(409);
    expect(count()).toBe(0);
  });
  it("rechecks session lifetime in the actual write", async () => {
    const original = db.prepare.bind(db);
    vi.spyOn(db, "prepare").mockImplementation((sql) => {
      if (sql.startsWith("INSERT INTO ProjectSelection"))
        db.sqlite.exec("DELETE FROM AuthSession WHERE user_id='a'");
      return original(sql);
    });
    expect((await put()).status).toBe(401);
    expect(count()).toBe(0);
  });
  it("blocks a deleting account and cascades only its project settings", async () => {
    await put();
    await put(0, selection, "b", other);
    const deletion = accountDeletionService(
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
    );
    const intent = await deletion.remove(sessionCookie(tokens.a));
    expect((await put(1, custom)).status).toBe(401);
    expect((await deletion.remove(intent.cookie ?? null)).state).toBe(
      "complete",
    );
    expect(count()).toBe(1);
    expect((await get("b", other)).status).toBe(200);
  });
  it("reports the stored preset version rather than silently rewriting settings", async () => {
    await put();
    db.sqlite
      .prepare("UPDATE ProjectSelection SET preset_version='2026-01-01.1'")
      .run();
    expect(
      selectionReplySchema.parse(await (await get()).json()).presetVersion,
    ).toBe("2026-01-01.1");
    expect((await put(1)).status).toBe(200);
    expect(
      selectionReplySchema.parse(await (await get()).json()).presetVersion,
    ).toBe(PLATFORM_PRESET_VERSION);
  });
  it("fails closed when features are off and rejects unsupported methods", async () => {
    const disabled = { ...env(), PROJECTS_ENABLED: "false" };
    expect(
      (
        await handleProjectSelection(
          request(),
          disabled,
          id,
        )
      ).status,
    ).toBe(503);
    const method = await handleProjectSelection(
      request("DELETE"),
      env(),
      id,
      () => now,
    );
    expect(method.status).toBe(405);
    expect(method.headers.get("Allow")).toBe("GET, PUT");
  });
  it("rate limits authenticated settings requests", async () => {
    let status = 0;
    for (let i = 0; i < 121; i++) status = (await get()).status;
    expect(status).toBe(429);
  });
  it("preserves a safe platform-step sign-in return path and creates no processing effects", async () => {
    expect(safeWorkspaceReturn(`/projects/${id}/platforms`)).toBe(
      `/projects/${id}/platforms`,
    );
    expect(
      safeWorkspaceReturn(`/projects/${id}/platforms?next=//other.example`),
    ).toBe("/new");
    await put();
    for (const table of ["Job", "CreditLedger", "ConsentRecord"])
      expect(
        (
          db.sqlite.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get() as {
            n: number;
          }
        ).n,
      ).toBe(0);
  });
});

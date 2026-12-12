import { createHash, createHmac } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { keyedHash } from "../auth/crypto";
import { sessionCookie } from "../auth/session";
import { Database } from "../auth/test-database";
import { accountDeletionService } from "../account/deletion";
import {
  MAX_UPLOAD_BYTES,
  PART_URL_SECONDS,
  UPLOAD_PART_BYTES,
} from "./config";
import { handleUploadStart } from "./handler";
import { handleUploadCancel } from "./cancel";
import type { UploadStorage } from "./storage";
const origin = "https://app.example.com",
  secret = "upload-authentication-test-secret-over-thirty-two-bytes";
const tokens = { a: "a".repeat(64), b: "b".repeat(64) };
const config = {
  APP_ENV: "production",
  APP_URL: origin,
  PRODUCTION_APP_URL: origin,
  EMAIL_FROM: "support@example.com",
  SUPPORT_EMAIL: "support@example.com",
  LEGAL_EMAIL: "legal@example.com",
  TAKEDOWN_EMAIL: "takedown@example.com",
  AUTH_SECRET: secret,
  UPLOADS_ENABLED: "true",
  R2_ACCOUNT_ID: "1".repeat(32),
  R2_UPLOAD_BUCKET: "test-private-media",
  R2_UPLOAD_ACCESS_KEY_ID: "fake-access-key-for-tests",
  R2_UPLOAD_SECRET_ACCESS_KEY: "fake-signing-secret-for-offline-tests-only",
};
const input = {
  requestId: "55555555-5555-4555-8555-555555555555",
  fileName: "An interview.mp4",
  sizeBytes: UPLOAD_PART_BYTES + 123,
  contentType: "video/mp4",
};
let db: Database, now: number;
const aborted: string[] = [],
  created: string[] = [];
let createHook: (() => Promise<void>) | undefined;
const media: UploadStorage = {
  async createMultipartUpload(key) {
    created.push(key);
    await createHook?.();
    return {
      key,
      uploadId: "storage-upload-id",
      async abort() {
        aborted.push(key);
      },
    };
  },
  resumeMultipartUpload(key) {
    return {
      async abort() {
        aborted.push(key);
      },
    };
  },
  async list() {
    return { objects: [], truncated: false };
  },
  async delete() {},
};
const env = () => ({ ...config, DB: db, MEDIA: media });
function req(
  body: unknown = input,
  user: "a" | "b" = "a",
  extra: Record<string, string> = {},
) {
  return new Request(`${origin}/api/uploads`, {
    method: "POST",
    headers: {
      Cookie: sessionCookie(tokens[user]),
      Origin: origin,
      "Content-Type": "application/json",
      "CF-Connecting-IP": "192.0.2.1",
      ...extra,
    },
    body: JSON.stringify(body),
  });
}
const run = (request = req(), overrides = {}) =>
  handleUploadStart(request, { ...env(), ...overrides }, () => now);
beforeEach(async () => {
  db = new Database();
  now = 1_800_000_000_000;
  aborted.length = 0;
  created.length = 0;
  createHook = undefined;
  db.sqlite.exec(
    "INSERT INTO User VALUES('a','a@example.com',0),('b','b@example.com',0)",
  );
  for (const user of ["a", "b"] as const)
    await db
      .prepare("INSERT INTO AuthSession VALUES(?1,?2,?3)")
      .bind(
        await keyedHash(secret, "session", tokens[user]),
        user,
        now + 86_400_000 * 2,
      )
      .run();
});
afterEach(() => {
  vi.restoreAllMocks();
  db.sqlite.close();
});
describe("authenticated direct upload initialization", () => {
  it("creates a staging session and signs exact parts without transferring media or charging", async () => {
    const fetch = vi
      .spyOn(globalThis, "fetch")
      .mockRejectedValue(Error("No network permitted"));
    const response = await run(),
      body = await response.json();
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(body.parts).toHaveLength(2);
    expect(body.parts[0]).toMatchObject({
      partNumber: 1,
      offset: 0,
      sizeBytes: UPLOAD_PART_BYTES,
    });
    expect(body.parts[1]).toMatchObject({
      partNumber: 2,
      offset: UPLOAD_PART_BYTES,
      sizeBytes: 123,
    });
    const url = new URL(body.parts[1].url);
    expect(url.origin).toBe(
      `https://${config.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
    );
    expect(url.pathname).toBe(
      `/${config.R2_UPLOAD_BUCKET}/users/a/projects/${body.uploadId}/source`,
    );
    expect(url.searchParams.get("uploadId")).toBe("storage-upload-id");
    expect(url.searchParams.get("partNumber")).toBe("2");
    expect(url.searchParams.get("X-Amz-Expires")).toBe(
      String(PART_URL_SECONDS),
    );
    expect(url.searchParams.get("X-Amz-SignedHeaders")).toBe(
      "content-type;host",
    );
    expect(JSON.stringify(body)).not.toContain(
      config.R2_UPLOAD_SECRET_ACCESS_KEY,
    );
    expect(JSON.stringify(body)).not.toContain("An interview");
    expect(fetch).not.toHaveBeenCalled();
    for (const table of ["Project", "Job", "CreditLedger", "ConsentRecord"])
      expect(db.sqlite.prepare(`SELECT * FROM ${table}`).all()).toEqual([]);
  });
  it("matches an independent SigV4 HMAC calculation", async () => {
    const body = await (await run()).json(),
      url = new URL(body.parts[0].url);
    const encode = (s: string) =>
      encodeURIComponent(s).replace(
        /[!'()*]/g,
        (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`,
      );
    const entries = [...url.searchParams.entries()]
      .filter(([k]) => k !== "X-Amz-Signature")
      .map(([k, v]): [string, string] => [encode(k), encode(v)])
      .sort(([ak, av], [bk, bv]) =>
        ak < bk ? -1 : ak > bk ? 1 : av < bv ? -1 : av > bv ? 1 : 0,
      );
    const canonical = [
      "PUT",
      url.pathname,
      entries.map(([k, v]) => `${k}=${v}`).join("&"),
      `content-type:application/octet-stream\nhost:${url.host}\n`,
      "content-type;host",
      "UNSIGNED-PAYLOAD",
    ].join("\n");
    const stamp = url.searchParams.get("X-Amz-Date") ?? "",
      day = stamp.slice(0, 8),
      scope = `${day}/auto/s3/aws4_request`;
    const message = [
      "AWS4-HMAC-SHA256",
      stamp,
      scope,
      createHash("sha256").update(canonical).digest("hex"),
    ].join("\n");
    const h = (key: string | Buffer, value: string) =>
      createHmac("sha256", key).update(value).digest();
    const key = h(
      h(h(h("AWS4" + config.R2_UPLOAD_SECRET_ACCESS_KEY, day), "auto"), "s3"),
      "aws4_request",
    );
    expect(url.searchParams.get("X-Amz-Signature")).toBe(
      createHmac("sha256", key).update(message).digest("hex"),
    );
  });
  it.each([0, -1, 1.5, MAX_UPLOAD_BYTES + 1, Number.MAX_SAFE_INTEGER])(
    "rejects invalid claimed size %s before storage",
    async (sizeBytes) => {
      expect((await run(req({ ...input, sizeBytes }))).status).toBe(400);
      expect(created).toEqual([]);
    },
  );
  it("accepts exactly decimal 5GB with bounded uniform part plan", async () => {
    const r = await run(req({ ...input, sizeBytes: MAX_UPLOAD_BYTES }));
    expect(r.status).toBe(200);
    const b = await r.json();
    expect(b.parts).toHaveLength(
      Math.ceil(MAX_UPLOAD_BYTES / UPLOAD_PART_BYTES),
    );
    expect(
      b.parts.reduce(
        (n: number, p: { sizeBytes: number }) => n + p.sizeBytes,
        0,
      ),
    ).toBe(MAX_UPLOAD_BYTES);
  });
  it.each([
    { fileName: "../bad.mp4" },
    { fileName: "bad\n.mp4" },
    { fileName: "video.mkv" },
    { contentType: "video/quicktime" },
    { userId: "b" },
    { objectKey: "users/b/file" },
    { uploadId: "foreign" },
  ])(
    "rejects malformed metadata and client identity injection %j",
    async (extra) => {
      expect((await run(req({ ...input, ...extra }))).status).toBe(400);
      expect(created).toEqual([]);
    },
  );
  it("accepts MOV metadata", async () => {
    expect(
      (
        await run(
          req({
            ...input,
            fileName: "Movie.MOV",
            contentType: "video/quicktime",
          }),
        )
      ).status,
    ).toBe(200);
  });
  it("rejects unauthenticated and cross-origin writes before storage", async () => {
    expect((await run(req(input, "a", { Cookie: "" }))).status).toBe(401);
    expect(
      (await run(req(input, "a", { Origin: "https://other.example.com" })))
        .status,
    ).toBe(403);
    expect(created).toEqual([]);
  });
  it("fails closed when disabled, signing credentials or trusted network are absent", async () => {
    expect((await run(req(), { UPLOADS_ENABLED: "false" })).status).toBe(503);
    expect((await run(req(), { R2_UPLOAD_SECRET_ACCESS_KEY: "" })).status).toBe(
      503,
    );
    const r = req();
    r.headers.delete("CF-Connecting-IP");
    expect((await run(r)).status).toBe(503);
    expect(created).toEqual([]);
  });
  it("rejects oversized JSON without buffering media", async () => {
    expect(
      (await run(req({ ...input, padding: "x".repeat(3000) }))).status,
    ).toBe(400);
    expect(created).toEqual([]);
  });
  it("reuses storage identity on replay and renews only URL expiry", async () => {
    const a = await (await run()).json();
    now += 60_000;
    const b = await (await run()).json();
    expect(b.uploadId).toBe(a.uploadId);
    expect(b.urlExpiresAt).toBe(a.urlExpiresAt + 60_000);
    expect(created).toHaveLength(1);
  });
  it("rejects changed metadata for the same request ID", async () => {
    await run();
    expect((await run(req({ ...input, sizeBytes: 1 }))).status).toBe(409);
    expect(created).toHaveLength(1);
  });
  it("scopes identical request IDs to their real owners", async () => {
    const a = await (await run()).json(),
      b = await (await run(req(input, "b"))).json();
    expect(a.uploadId).not.toBe(b.uploadId);
    expect(b.parts[0].url).toContain("/users/b/");
    expect(b.parts[0].url).not.toContain("/users/a/");
  });
  it("does not retry uncertain storage creates or expose URLs", async () => {
    createHook = async () => {
      throw Error("private storage credentials detail");
    };
    const a = await run();
    expect(a.status).toBe(503);
    expect(await a.text()).not.toContain("private storage");
    expect((await run()).status).toBe(409);
    expect(created).toHaveLength(1);
  });
  it("returns initializing during a concurrent replay rather than creating twice", async () => {
    let release = () => {};
    createHook = () =>
      new Promise<void>((resolve) => {
        release = resolve;
      });
    const pending = run();
    await vi.waitFor(() => expect(created).toHaveLength(1));
    const second = await run();
    expect(second.status).toBe(409);
    expect(second.headers.get("Retry-After")).toBe("2");
    release();
    expect((await pending).status).toBe(200);
    expect(created).toHaveLength(1);
  });
  it("limits active staging uploads atomically", async () => {
    for (let i = 0; i < 3; i++)
      expect(
        (await run(req({ ...input, requestId: crypto.randomUUID() }))).status,
      ).toBe(200);
    expect(
      (await run(req({ ...input, requestId: crypto.randomUUID() }))).status,
    ).toBe(409);
    expect(created).toHaveLength(3);
  });
  it("rate limits repeated URL refreshes", async () => {
    for (let i = 0; i < 30; i++) expect((await run()).status).toBe(200);
    const r = await run();
    expect(r.status).toBe(429);
    expect(Number(r.headers.get("Retry-After"))).toBeGreaterThan(0);
    expect(created).toHaveLength(1);
  });
  it("expires staging sessions without silently creating replacements", async () => {
    await run();
    now += 86_400_001;
    expect((await run()).status).toBe(410);
    expect(created).toHaveLength(1);
  });
  it("caps signed URL expiry at the staging expiry", async () => {
    await run();
    now += 86_400_000 - 30_000;
    const b = await (await run()).json();
    expect(new URL(b.parts[0].url).searchParams.get("X-Amz-Expires")).toBe(
      "30",
    );
    expect(b.urlExpiresAt).toBe(b.expiresAt);
  });
  it("rejects a session revoked during storage initialization and aborts the upload", async () => {
    createHook = async () => {
      db.sqlite.exec("DELETE FROM AuthSession WHERE user_id='a'");
    };
    expect((await run()).status).toBe(503);
    expect(aborted).toEqual(created);
    expect(
      db.sqlite.prepare("SELECT status FROM UploadSession").get(),
    ).toMatchObject({ status: "aborted" });
  });
  it("aborts known unfinished uploads before account deletion and preserves the other user", async () => {
    await run();
    await run(req(input, "b"));
    const service = accountDeletionService(env(), () => now);
    const first = await service.remove(sessionCookie(tokens.a));
    expect(first.cookie).toBeTruthy();
    expect((await service.remove(first.cookie)).state).toBe("complete");
    expect(aborted).toEqual([created[0]]);
    expect(
      db.sqlite.prepare("SELECT user_id FROM UploadSession").all(),
    ).toEqual([{ user_id: "b" }]);
    expect((await run()).status).toBe(401);
  });
  it("waits for initialization lease before account cleanup", async () => {
    let release = () => {};
    createHook = () =>
      new Promise<void>((resolve) => {
        release = resolve;
      });
    const pending = run();
    await vi.waitFor(() => expect(created).toHaveLength(1));
    const service = accountDeletionService(env(), () => now),
      first = await service.remove(sessionCookie(tokens.a));
    expect((await service.remove(first.cookie)).state).toBe("deleting");
    release();
    expect((await pending).status).toBe(503);
    expect(aborted).toEqual(created);
    expect((await service.remove(first.cookie)).state).toBe("complete");
  });
});

describe("scoped upload cancellation", () => {
  const cancel = (
    user: "a" | "b" = "a",
    body: unknown = { requestId: input.requestId },
    headers: Record<string, string> = {},
    overrides = {},
  ) =>
    handleUploadCancel(
      new Request(`${origin}/api/uploads`, {
        method: "DELETE",
        headers: {
          Cookie: sessionCookie(tokens[user]),
          Origin: origin,
          "Content-Type": "application/json",
          "CF-Connecting-IP": "192.0.2.1",
          ...headers,
        },
        body: JSON.stringify(body),
      }),
      { ...env(), ...overrides },
      () => now,
    );
  it("aborts only the owned multipart, blocks signing during cleanup, and replays safely", async () => {
    await run();
    vi.spyOn(media, "resumeMultipartUpload").mockImplementation((key) => ({
      async abort() {
        expect((await run()).status).toBe(409);
        aborted.push(key);
      },
    }));
    expect((await cancel()).status).toBe(204);
    expect(aborted).toHaveLength(1);
    expect(db.sqlite.prepare("SELECT status FROM UploadSession").get()).toEqual(
      { status: "aborted" },
    );
    expect((await cancel()).status).toBe(204);
    expect(aborted).toHaveLength(1);
    for (const table of ["Project", "Job", "CreditLedger"])
      expect(db.sqlite.prepare(`SELECT * FROM ${table}`).all()).toEqual([]);
  });
  it("does not reveal or abort another owner's request identity", async () => {
    await run();
    expect((await cancel("b")).status).toBe(204);
    expect(aborted).toHaveLength(0);
    expect(db.sqlite.prepare("SELECT status FROM UploadSession").get()).toEqual(
      { status: "ready" },
    );
  });
  it("rejects missing sessions, foreign origins and malformed input", async () => {
    expect((await cancel("a", undefined, { Cookie: "" })).status).toBe(401);
    expect(
      (await cancel("a", undefined, { Origin: "https://foreign.example" }))
        .status,
    ).toBe(403);
    expect((await cancel("a", { requestId: "bad" })).status).toBe(400);
    expect(aborted).toHaveLength(0);
  });
  it("can clean up even when new uploads have been disabled", async () => {
    await run();
    expect(
      (await cancel("a", undefined, {}, { UPLOADS_ENABLED: "false" })).status,
    ).toBe(204);
    expect(aborted).toHaveLength(1);
  });
  it("waits for an unexpired initializer instead of losing its cleanup identity", async () => {
    await run();
    db.sqlite
      .prepare(
        "UPDATE UploadSession SET status='initializing',upload_id=NULL,lease_until=?",
      )
      .run(now + 1000);
    const response = await cancel();
    expect(response.status).toBe(409);
    expect(response.headers.get("retry-after")).toBe("2");
    expect(aborted).toHaveLength(0);
    now += 1001;
    expect((await cancel()).status).toBe(204);
  });
  it("keeps a known cleanup handle on storage failure and permits an explicit retry", async () => {
    await run();
    vi.spyOn(media, "resumeMultipartUpload").mockReturnValueOnce({
      abort: async () => {
        throw Error("private storage error");
      },
    });
    const response = await cancel();
    expect(response.status).toBe(503);
    expect(await response.text()).not.toContain("private storage error");
    expect(
      db.sqlite.prepare("SELECT status,upload_id FROM UploadSession").get(),
    ).toEqual({ status: "uncertain", upload_id: "storage-upload-id" });
    expect((await cancel()).status).toBe(204);
  });
  it("will not report success after session revocation during storage cleanup", async () => {
    await run();
    vi.spyOn(media, "resumeMultipartUpload").mockImplementation(() => ({
      async abort() {
        db.sqlite.exec("DELETE FROM AuthSession WHERE user_id='a'");
      },
    }));
    expect((await cancel()).status).toBe(401);
    expect(db.sqlite.prepare("SELECT status FROM UploadSession").get()).toEqual(
      { status: "uncertain" },
    );
  });
  it("refuses cancellation of a completed source", async () => {
    await run();
    db.sqlite.exec("UPDATE UploadSession SET status='complete'");
    expect((await cancel()).status).toBe(409);
    expect(aborted).toHaveLength(0);
  });
  it("checks stored object namespaces before storage access", async () => {
    await run();
    db.sqlite.exec(
      "UPDATE UploadSession SET object_key='users/b/projects/foreign/source'",
    );
    expect((await cancel()).status).toBe(403);
    expect(aborted).toHaveLength(0);
  });
  it("rate limits repeated cancellation requests", async () => {
    for (let i = 0; i < 30; i++) expect((await cancel()).status).toBe(204);
    const response = await cancel();
    expect(response.status).toBe(429);
    expect(Number(response.headers.get("retry-after"))).toBeGreaterThan(0);
  });
});

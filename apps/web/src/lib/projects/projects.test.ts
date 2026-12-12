import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  probeMac,
  probeRequestSchema,
  type ProbeResult,
} from "@clipverti/shared/media-probe";
import { Database } from "../auth/test-database";
import { keyedHash } from "../auth/crypto";
import { sessionCookie } from "../auth/session";
import {
  authorizeUploadCheck,
  uploadCheckContext,
  type UploadCheckPrincipal,
} from "../auth/authorize";
import { accountDeletionService } from "../account/deletion";
import { handleUploadCancel } from "../uploads/cancel";
import { projectUploadConfig } from "../uploads/public-config";
import { noSuchMultipart } from "../uploads/r2-error";
import { safeWorkspaceReturn } from "./client";
import { handleProjectCompletion, handleProjects } from "./handler";
import { projectReplySchema, projectsReplySchema } from "./contracts";
import { sweepProjectUploads } from "./work";

const origin = "https://app.example.com",
  secret = "project-app-test-secret-at-least-thirty-two-bytes",
  probeSecret = "project-probe-test-secret-at-least-thirty-two-bytes";
const id = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
  requestId = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
  parts = [{ partNumber: 1, etag: "a".repeat(32) }];
const tokens = { a: "a".repeat(64), b: "b".repeat(64) };
interface Head {
  key: string;
  size: number;
  etag: string;
  customMetadata: Record<string, string>;
}
class Storage {
  objects = new Map<string, Head>();
  completeCalls = 0;
  abortCalls = 0;
  deleted: string[] = [];
  completeError = false;
  commitDespiteError = false;
  abortError: unknown = null;
  size = 32;
  markerOwner = "a";
  onComplete: (() => Promise<void>) | null = null;
  async head(key: string) {
    return this.objects.get(key) ?? null;
  }
  async list({ prefix, limit }: { prefix: string; limit: number }) {
    const keys = [...this.objects.keys()].filter((k) => k.startsWith(prefix));
    return {
      objects: keys.slice(0, limit).map((key) => ({ key })),
      truncated: keys.length > limit,
    };
  }
  async delete(keys: string | string[]) {
    for (const key of typeof keys === "string" ? [keys] : keys) {
      this.deleted.push(key);
      this.objects.delete(key);
    }
  }
  async createMultipartUpload(key: string) {
    return {
      key,
      uploadId: "provider",
      abort: async () => {
        this.abortCalls++;
      },
    };
  }
  resumeMultipartUpload(key: string, _provider: string) {
    return {
      complete: async (_parts: { partNumber: number; etag: string }[]) => {
        this.completeCalls++;
        await this.onComplete?.();
        const result = {
          key,
          size: this.size,
          etag: "b".repeat(32),
          customMetadata: {
            clipvertiUpload: key.split("/")[3] ?? "",
            clipvertiOwner: this.markerOwner,
          },
        };
        if (!this.completeError || this.commitDespiteError)
          this.objects.set(key, result);
        if (this.completeError) throw Error("Commit transport lost");
        return result;
      },
      abort: async () => {
        this.abortCalls++;
        if (this.abortError) throw this.abortError;
      },
    };
  }
}
let db: Database,
  media: Storage,
  now: number,
  fetchMock: ReturnType<typeof makeFetch>;
let probeOutcome: ProbeResult["outcome"], onProbe: (() => Promise<void>) | null;
const env = () => ({
  DB: db,
  AUTH_SECRET: secret,
  MEDIA: media,
  APP_ENV: "production",
  APP_URL: origin,
  PRODUCTION_APP_URL: origin,
  EMAIL_FROM: "support@example.com",
  SUPPORT_EMAIL: "support@example.com",
  LEGAL_EMAIL: "legal@example.com",
  TAKEDOWN_EMAIL: "takedown@example.com",
  PROJECTS_ENABLED: "true",
  UPLOADS_ENABLED: "true",
  ACCOUNT_DELETION_ENABLED: "true",
  R2_ACCOUNT_ID: "1".repeat(32),
  R2_UPLOAD_BUCKET: "private-media",
  R2_UPLOAD_ACCESS_KEY_ID: "fake-access-key-for-tests",
  R2_UPLOAD_SECRET_ACCESS_KEY: "fake-secret-signing-key-over-thirty-two-bytes",
  PROBE_ENABLED: "true",
  PROBE_SERVICE_URL: "https://cpu.example.com/probe",
  PROBE_AUTH_SECRET: probeSecret,
});
const request = (
  method = "GET",
  path = "/api/projects",
  user: "a" | "b" = "a",
  body?: unknown,
) =>
  new Request(origin + path, {
    method,
    headers: {
      Origin: origin,
      Cookie: sessionCookie(tokens[user]),
      "CF-Connecting-IP": "192.0.2.1",
      "Content-Type": "application/json",
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
const complete = (user: "a" | "b" = "a", manifest = parts) =>
  handleProjectCompletion(
    request("POST", "/api/uploads/complete", user, {
      requestId,
      parts: manifest,
    }),
    env(),
    () => now,
  );
const list = (path = "/api/projects", user: "a" | "b" = "a") =>
  handleProjects(request("GET", path, user), env(), undefined, () => now);
const detail = (user: "a" | "b" = "a", projectId = id) =>
  handleProjects(
    request("GET", `/api/projects/${projectId}`, user),
    env(),
    projectId,
    () => now,
  );
const sweep = () => sweepProjectUploads(env(), () => now);
const row = () =>
  db.sqlite.prepare("SELECT * FROM ProjectUpload WHERE project_id=?").get(id);
const count = (table: string) =>
  (
    db.sqlite.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get() as {
      n: number;
    }
  ).n;
async function seed(
  uploadId = id,
  reqId = requestId,
  title = "video.mp4",
  owner = "a",
) {
  await db
    .prepare(
      "INSERT INTO UploadSession VALUES(?1,?2,?3,?4,32,'video/mp4',?5,'provider','ready',?6,?7,0)",
    )
    .bind(
      uploadId,
      owner,
      reqId,
      title,
      `users/${owner}/projects/${uploadId}/source`,
      now,
      now + 86400000,
    )
    .run();
}
function makeFetch() {
  return vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
    const body = probeRequestSchema.parse(JSON.parse(String(init?.body)));
    await onProbe?.();
    const text = JSON.stringify({
      version: 1,
      identity: body.identity,
      outcome: probeOutcome,
    });
    return new Response(text, {
      headers: {
        "X-Clipverti-Probe-Signature": await probeMac(
          probeSecret,
          "response",
          text,
        ),
      },
    });
  });
}
beforeEach(async () => {
  db = new Database();
  media = new Storage();
  now = Date.now();
  onProbe = null;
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
  await seed();
  probeOutcome = {
    state: "ready",
    metadata: {
      sizeBytes: 32,
      durationMs: 200,
      width: 16,
      height: 16,
      codec: "h264",
      hasAudio: false,
      frameDecoded: true,
    },
  };
  fetchMock = makeFetch();
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => {
  vi.unstubAllGlobals();
  db.sqlite.close();
});
describe("durable saved projects", () => {
  it("atomically creates one owned pending Project and freezes its manifest on concurrent replay", async () => {
    const responses = await Promise.all([complete(), complete()]);
    expect(responses.map((r) => r.status)).toEqual([202, 202]);
    expect(await responses[0]?.json()).toEqual({ projectId: id });
    expect(count("Project")).toBe(1);
    expect(count("ProjectUpload")).toBe(1);
    expect(row()).toMatchObject({
      state: "waiting",
      commit_attempted: 0,
      probe_attempted: 0,
    });
    expect(media.completeCalls).toBe(0);
    expect(
      (await complete("a", [{ partNumber: 1, etag: "c".repeat(32) }])).status,
    ).toBe(409);
    expect(count("Project")).toBe(1);
    for (const table of ["Job", "CreditLedger", "ConsentRecord"])
      expect(count(table)).toBe(0);
  });
  it("rejects foreign uploads and hides foreign projects with the same neutral404", async () => {
    expect((await complete("b")).status).toBe(404);
    await complete();
    const foreign = await detail("b"),
      missing = await detail("b", "cccccccc-cccc-4ccc-8ccc-cccccccccccc");
    expect(foreign.status).toBe(404);
    expect(await foreign.json()).toEqual(await missing.json());
    expect(
      projectsReplySchema.parse(await (await list(undefined, "b")).json())
        .projects,
    ).toEqual([]);
  });
  it("rejects missing sessions, foreign origins, unknown fields and invalid ordered parts", async () => {
    const unauth = new Request(origin + "/api/projects");
    expect(
      (await handleProjects(unauth, env(), undefined, () => now)).status,
    ).toBe(401);
    const foreign = request("POST", "/api/uploads/complete", "a", {
      requestId,
      parts,
    });
    foreign.headers.set("Origin", "https://other.example");
    expect(
      (await handleProjectCompletion(foreign, env(), () => now)).status,
    ).toBe(403);
    for (const body of [
      { requestId, parts, userId: "b" },
      { requestId, parts: [] },
      { requestId, parts: [{ partNumber: 2, etag: "a".repeat(32) }] },
      { requestId, parts: [...parts, ...parts] },
    ])
      expect(
        (
          await handleProjectCompletion(
            request("POST", "/api/uploads/complete", "a", body),
            env(),
            () => now,
          )
        ).status,
      ).toBe(400);
    expect(count("Project")).toBe(0);
  });
  it("bounds completion payloads and requires JSON", async () => {
    const huge = request("POST", "/api/uploads/complete", "a", {
      padding: "x".repeat(33000),
    });
    expect((await handleProjectCompletion(huge, env(), () => now)).status).toBe(
      413,
    );
    const other = request("POST", "/api/uploads/complete", "a", {
      requestId,
      parts,
    });
    other.headers.set("Content-Type", "text/plain");
    expect(
      (await handleProjectCompletion(other, env(), () => now)).status,
    ).toBe(415);
  });
  it("does not create a project for expired or cancelled uploads", async () => {
    db.sqlite
      .prepare("UPDATE UploadSession SET created_at=?1,expires_at=?2")
      .run(now - 86_400_001, now - 1);
    expect((await complete()).status).toBe(409);
    expect(count("Project")).toBe(0);
    db.sqlite
      .prepare("UPDATE UploadSession SET expires_at=?,status='aborted'")
      .run(now + 86400000);
    expect((await complete()).status).toBe(409);
  });
  it("prevents cancellation of saved work and preserves its completion manifest", async () => {
    await complete();
    const response = await handleUploadCancel(
      request("DELETE", "/api/uploads", "a", { requestId }),
      env(),
      () => now,
    );
    expect(response.status).toBe(409);
    expect(media.abortCalls).toBe(0);
    expect(row()).toMatchObject({ state: "waiting" });
  });
  it("returns same authoritative state through independent sessions and omits private storage capabilities", async () => {
    await complete();
    const first = await detail();
    expect(first.headers.get("Cache-Control")).toBe("no-store");
    const view = projectReplySchema.parse(await first.json()).project;
    expect(view.state).toBe("waiting");
    const secondToken = "c".repeat(64);
    await db
      .prepare("INSERT INTO AuthSession VALUES(?1,'a',?2)")
      .bind(await keyedHash(secret, "session", secondToken), now + 86400000)
      .run();
    const other = request();
    other.headers.set("Cookie", sessionCookie(secondToken));
    const second = await handleProjects(other, env(), id, () => now);
    expect(projectReplySchema.parse(await second.json()).project).toEqual(view);
    expect(JSON.stringify(view)).not.toMatch(
      /objectKey|etag|lease|provider|readUrl|source_file_ref/,
    );
  });
  it("searches literal percent, underscore and backslash and bounds malformed cursors", async () => {
    await complete();
    for (const name of ["100% real", "under_score", String.raw`slash\title`]) {
      db.sqlite.prepare("UPDATE Project SET title=?").run(name);
      const needle = name.includes("%") ? "%" : name.includes("_") ? "_" : "\\";
      const result = projectsReplySchema.parse(
        await (
          await list(`/api/projects?q=${encodeURIComponent(needle)}`)
        ).json(),
      );
      expect(result.projects).toHaveLength(1);
      expect(result.projects[0]?.title).toBe(name);
      db.sqlite.prepare("UPDATE Project SET title='ordinary'").run();
      expect(
        projectsReplySchema.parse(
          await (
            await list(`/api/projects?q=${encodeURIComponent(needle)}`)
          ).json(),
        ).projects,
      ).toHaveLength(0);
    }
    for (const cursor of ["%%%", btoa("not-json"), "x".repeat(301)])
      expect(
        (await list(`/api/projects?before=${encodeURIComponent(cursor)}`))
          .status,
      ).toBe(400);
  });
  it("paginates same-time projects without overlap and searches beyond the first page", async () => {
    await complete();
    for (let n = 1; n <= 51; n++) {
      const next = `${n.toString(16).padStart(8, "0")}-dddd-4ddd-8ddd-dddddddddddd`,
        req = crypto.randomUUID();
      await seed(next, req);
      await handleProjectCompletion(
        request("POST", "/api/uploads/complete", "a", {
          requestId: req,
          parts,
        }),
        env(),
        () => now,
      );
    }
    const first = projectsReplySchema.parse(await (await list()).json());
    expect(first.projects).toHaveLength(50);
    expect(first.nextCursor).toBeTruthy();
    const second = projectsReplySchema.parse(
      await (
        await list(
          `/api/projects?before=${encodeURIComponent(first.nextCursor ?? "")}`,
        )
      ).json(),
    );
    expect(second.projects).toHaveLength(2);
    expect(
      new Set([...first.projects, ...second.projects].map((p) => p.id)).size,
    ).toBe(52);
    expect(second.nextCursor).toBeNull();
    db.sqlite
      .prepare("UPDATE Project SET title='needle' WHERE id=?")
      .run(second.projects[0]?.id ?? "");
    expect(
      projectsReplySchema.parse(
        await (await list("/api/projects?q=needle")).json(),
      ).projects,
    ).toHaveLength(1);
  });
  it("rate limits project reads per signed-in owner", async () => {
    await complete();
    let status = 0;
    for (let i = 0; i < 120; i++) status = (await list()).status;
    expect(status).toBe(429);
  });
  it("fails closed before querying migration tables when features or CPU configuration are absent", async () => {
    const disabled = { ...env(), PROJECTS_ENABLED: "false" };
    expect((await handleProjects(request(), disabled)).status).toBe(503);
    expect(await sweepProjectUploads(disabled)).toEqual({ examined: 0 });
    expect(projectUploadConfig(disabled)).toBeNull();
    expect(
      projectUploadConfig({ ...env(), PROBE_SERVICE_URL: undefined }),
    ).toBeNull();
    expect(projectUploadConfig(env())).toMatchObject({
      completeProjects: true,
    });
  });
  it("never redirects sign-in return paths to another origin", () => {
    for (const value of [
      "https://evil.example",
      "//evil.example",
      "/projects/../account",
      "/new?next=https://evil.example",
    ])
      expect(safeWorkspaceReturn(value)).toBe("/new");
    expect(safeWorkspaceReturn(`/projects/${id}`)).toBe(`/projects/${id}`);
  });
});
describe("fenced source completion and native-probe boundary", () => {
  it("commits once, validates a signed check and saves actual metadata after browser logout", async () => {
    await complete();
    db.sqlite.exec("DELETE FROM AuthSession WHERE user_id='a'");
    expect(await sweep()).toEqual({ examined: 1 });
    expect(row()).toMatchObject({
      state: "ready",
      commit_attempted: 1,
      probe_attempted: 1,
      measured_size: 32,
      lease_until: 0,
    });
    expect(
      db.sqlite
        .prepare("SELECT status,duration_ms,source_file_ref FROM Project")
        .get(),
    ).toMatchObject({
      status: "ready",
      duration_ms: 200,
      source_file_ref: `users/a/projects/${id}/source`,
    });
    expect(await sweep()).toEqual({ examined: 0 });
    expect(media.completeCalls).toBe(1);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(count("Job")).toBe(0);
    expect(count("CreditLedger")).toBe(0);
  });
  it("allows only one concurrent worker to claim an upload", async () => {
    await complete();
    await Promise.all([sweep(), sweep()]);
    expect(media.completeCalls).toBe(1);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(row()).toMatchObject({ state: "ready" });
  });
  it("reconciles a lost commit reply through the unique owned object marker without recommitting", async () => {
    await complete();
    media.completeError = true;
    media.commitDespiteError = true;
    await sweep();
    expect(row()).toMatchObject({ state: "ready" });
    expect(media.completeCalls).toBe(1);
  });
  it("leaves an unknown commit unconfirmed and never automatically repeats it", async () => {
    await complete();
    media.completeError = true;
    await sweep();
    expect(row()).toMatchObject({
      state: "unconfirmed",
      commit_attempted: 1,
      probe_attempted: 0,
    });
    expect(fetchMock).not.toHaveBeenCalled();
    now += 600000;
    await sweep();
    expect(media.completeCalls).toBe(1);
  });
  it("does not trust a foreign write marker or touch that object", async () => {
    await complete();
    media.markerOwner = "b";
    await sweep();
    expect(row()).toMatchObject({ state: "unconfirmed" });
    expect(media.deleted).toEqual([]);
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it.each([
    [33, "changed"],
    [5000000001, "too_large"],
    [0, "invalid_video"],
  ] as const)(
    "rejects actual size %s before requesting the CPU",
    async (size, reason) => {
      await complete();
      media.size = size;
      await sweep();
      expect(row()).toMatchObject({
        state: "rejected",
        failure_reason: reason,
      });
      expect(fetchMock).not.toHaveBeenCalled();
      expect(media.deleted).toEqual([`users/a/projects/${id}/source`]);
    },
  );
  it("deletes a signed rejected video and keeps its reason visible", async () => {
    await complete();
    probeOutcome = { state: "rejected", reason: "too_long" };
    await sweep();
    expect(row()).toMatchObject({
      state: "rejected",
      failure_reason: "too_long",
    });
    const project = projectReplySchema.parse(
      await (await detail()).json(),
    ).project;
    expect(project.state).toBe("rejected");
    expect(project.reason).toBe("too_long");
    expect(media.objects.size).toBe(0);
  });
  it("keeps unknown CPU execution unconfirmed without a second request", async () => {
    await complete();
    fetchMock.mockImplementation(async () => {
      throw Error("Response lost");
    });
    await sweep();
    expect(row()).toMatchObject({ state: "unconfirmed", probe_attempted: 1 });
    expect(Number(row()?.lease_until)).toBeGreaterThan(now);
    now += 600000;
    await sweep();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
  it("rejects an unsigned CPU reply", async () => {
    await complete();
    fetchMock.mockImplementation(async () => Response.json({ state: "ready" }));
    await sweep();
    expect(row()).toMatchObject({ state: "unconfirmed" });
  });
  it("fences a changed storage identity after the signed response", async () => {
    await complete();
    onProbe = async () => {
      const head = media.objects.get(`users/a/projects/${id}/source`);
      if (head) head.etag = "c".repeat(32);
    };
    await sweep();
    expect(row()).toMatchObject({
      state: "rejected",
      failure_reason: "changed",
    });
  });
  it("turns expired in-flight work into unconfirmed without repeating either operation", async () => {
    await complete();
    db.sqlite
      .prepare(
        "UPDATE ProjectUpload SET state='checking',lease_token=?,lease_until=?,commit_attempted=1,probe_attempted=1",
      )
      .run(crypto.randomUUID(), now - 1);
    await sweep();
    expect(row()).toMatchObject({ state: "unconfirmed" });
    expect(media.completeCalls).toBe(0);
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it("rejects fabricated, expired and wrong-owner background capabilities", async () => {
    await complete();
    const lease = crypto.randomUUID();
    db.sqlite.prepare("UPDATE UploadSession SET status='complete'").run();
    db.sqlite
      .prepare(
        "UPDATE ProjectUpload SET state='checking',lease_token=?,lease_until=?",
      )
      .run(lease, now + 60000);
    await expect(
      uploadCheckContext({} as UploadCheckPrincipal, db),
    ).rejects.toThrow();
    await expect(
      authorizeUploadCheck(
        db,
        { ownerId: "b", uploadId: id, token: lease },
        () => now,
      ),
    ).rejects.toThrow();
    const proof = await authorizeUploadCheck(
      db,
      { ownerId: "a", uploadId: id, token: lease },
      () => now,
    );
    expect(await uploadCheckContext(proof, db)).toMatchObject({
      ownerId: "a",
      uploadId: id,
    });
    now += 60001;
    await expect(uploadCheckContext(proof, db)).rejects.toThrow();
  });
  it("blocks new work after account deletion and removes saved waiting uploads", async () => {
    await complete();
    const deletion = accountDeletionService(env(), () => now);
    const started = await deletion.remove(sessionCookie(tokens.a));
    expect((await detail()).status).toBe(401);
    await sweep();
    expect(media.completeCalls).toBe(0);
    expect(started.cookie).toBeTruthy();
    const result = await deletion.remove(started.cookie ?? null);
    expect(result.state).toBe("complete");
    expect(row()).toBeUndefined();
    expect(media.abortCalls).toBe(1);
    expect(count("User")).toBe(1);
  });
  it("waits for an uncertain commit safety lease before account cleanup", async () => {
    await complete();
    media.completeError = true;
    await sweep();
    const deletion = accountDeletionService(env(), () => now),
      started = await deletion.remove(sessionCookie(tokens.a));
    expect((await deletion.remove(started.cookie ?? null)).state).toBe(
      "deleting",
    );
    expect(media.abortCalls).toBe(0);
    now += 600000;
    media.abortError = Object.assign(Error("NoSuchUpload"), { code: 10024 });
    expect((await deletion.remove(started.cookie ?? null)).state).toBe(
      "complete",
    );
    expect(media.abortCalls).toBe(1);
  });
  it("does not publish readiness if deletion begins during the probe", async () => {
    await complete();
    let cookie: string | null = null;
    onProbe = async () => {
      const result = await accountDeletionService(env(), () => now).remove(
        sessionCookie(tokens.a),
      );
      cookie = result.cookie ?? null;
    };
    await sweep();
    expect(row()?.state).not.toBe("ready");
    expect(
      db.sqlite.prepare("SELECT source_file_ref FROM Project").get(),
    ).toMatchObject({ source_file_ref: null });
    expect(
      (await accountDeletionService(env(), () => now).remove(cookie)).state,
    ).toBe("deleting");
    now += 600000;
    expect(
      (await accountDeletionService(env(), () => now).remove(cookie)).state,
    ).toBe("complete");
  });
  it("only accepts the documented no-such-multipart cleanup result", () => {
    expect(noSuchMultipart({ code: 10024 })).toBe(true);
    expect(noSuchMultipart({ code: 404 })).toBe(false);
    expect(noSuchMultipart(Error("Access denied"))).toBe(false);
  });
});

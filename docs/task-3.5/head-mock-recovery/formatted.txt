import { beforeEach, afterEach, describe, it, expect, vi } from "vitest";
import { Database } from "../auth/test-database";
import { keyedHash } from "../auth/crypto";
import { sessionCookie } from "../auth/session";
import { probeMac, type ProbeResult } from "@clipverti/shared/media-probe";
import { probeUploadedVideo, probeFailureMessage } from "./probe";

const origin = "https://app.example.com",
  id = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
  requestId = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
  token = "a".repeat(64),
  secret = "probe-app-auth-test-secret-over-thirty-two-bytes",
  probeSecret = "probe-service-test-secret-over-thirty-two-bytes";
const identity = {
  ownerId: "a",
  uploadId: id,
  objectKey: `users/a/projects/${id}/source`,
  sizeBytes: 32,
  etag: "a".repeat(32),
};
let db: Database,
  now: number,
  head: ReturnType<typeof createHeadMock>,
  fetchMock: ReturnType<typeof vi.fn>;
const env = () => ({
  DB: db,
  AUTH_SECRET: secret,
  MEDIA: { head },
  APP_ENV: "production",
  APP_URL: origin,
  PRODUCTION_APP_URL: origin,
  EMAIL_FROM: "support@example.com",
  SUPPORT_EMAIL: "support@example.com",
  LEGAL_EMAIL: "legal@example.com",
  TAKEDOWN_EMAIL: "takedown@example.com",
  UPLOADS_ENABLED: "true",
  R2_ACCOUNT_ID: "1".repeat(32),
  R2_UPLOAD_BUCKET: "private-media",
  R2_UPLOAD_ACCESS_KEY_ID: "fake-access-key-for-tests",
  R2_UPLOAD_SECRET_ACCESS_KEY: "fake-signing-secret-for-tests-only",
  PROBE_ENABLED: "true",
  PROBE_SERVICE_URL: "https://cpu.example.com/probe",
  PROBE_AUTH_SECRET: probeSecret,
});
const request = (extra: Record<string, string> = {}) =>
  new Request(`${origin}/api/uploads/probe`, {
    method: "POST",
    headers: { Origin: origin, Cookie: sessionCookie(token), ...extra },
  });
const ready = (): ProbeResult => ({
  version: 1,
  identity,
  outcome: {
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
  },
});
async function reply(value: unknown, signature = true) {
  const body = JSON.stringify(value);
  return new Response(body, {
    headers: {
      "Content-Type": "application/json",
      ...(signature
        ? {
            "X-Clipverti-Probe-Signature": await probeMac(
              probeSecret,
              "response",
              body,
            ),
          }
        : {}),
    },
  });
}
function createHeadMock() {
  return vi.fn(async (_key: string) => ({
    key: identity.objectKey,
    size: 32,
    etag: identity.etag,
  }));
}
beforeEach(async () => {
  now = Date.now();
  db = new Database();
  db.sqlite.exec(
    "INSERT INTO User VALUES('a','a@example.com',0),('b','b@example.com',0)",
  );
  await db
    .prepare("INSERT INTO AuthSession VALUES(?1,'a',?2)")
    .bind(await keyedHash(secret, "session", token), now + 86400000)
    .run();
  await db
    .prepare(
      "INSERT INTO UploadSession VALUES(?1,'a',?2,'video.mp4',32,'video/mp4',?3,'provider','complete',?4,?5,0)",
    )
    .bind(id, requestId, identity.objectKey, now, now + 86400000)
    .run();
  head = createHeadMock();
  fetchMock = vi.fn().mockImplementation(() => reply(ready()));
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => {
  vi.unstubAllGlobals();
  db.sqlite.close();
});
describe("owned completed-object media probe boundary", () => {
  it("signs a private conditional read and accepts only signed matching actual evidence", async () => {
    const result = await probeUploadedVideo(
      request(),
      env(),
      { requestId },
      () => now,
    );
    expect(result.outcome.state).toBe("ready");
    expect(head).toHaveBeenCalledTimes(2);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const call = fetchMock.mock.calls[0];
    const body = JSON.parse(call?.[1].body);
    const url = new URL(body.readUrl);
    expect(url.pathname).toBe(`/private-media/${identity.objectKey}`);
    expect(url.searchParams.get("X-Amz-Expires")).toBe("900");
    expect(url.searchParams.get("X-Amz-SignedHeaders")).toContain("if-match");
    expect(body.identity).toEqual(identity);
    expect(call?.[1].credentials).toBe("omit");
    expect(call?.[1].redirect).toBe("error");
    expect(JSON.stringify(body)).not.toContain(probeSecret);
    for (const table of ["Project", "Job", "CreditLedger"])
      expect(db.sqlite.prepare(`SELECT * FROM ${table}`).all()).toEqual([]);
  });
  it("rejects missing auth, cross-owner rows, wrong origin and unfinished uploads before service calls", async () => {
    await expect(
      probeUploadedVideo(
        request({ Cookie: "" }),
        env(),
        { requestId },
        () => now,
      ),
    ).rejects.toMatchObject({ status: 401 });
    await expect(
      probeUploadedVideo(
        request({ Origin: "https://other.example" }),
        env(),
        { requestId },
        () => now,
      ),
    ).rejects.toMatchObject({ status: 403 });
    db.sqlite.exec("UPDATE UploadSession SET user_id='b'");
    await expect(
      probeUploadedVideo(request(), env(), { requestId }, () => now),
    ).rejects.toMatchObject({ status: 404 });
    db.sqlite.exec("UPDATE UploadSession SET user_id='a',status='ready'");
    await expect(
      probeUploadedVideo(request(), env(), { requestId }, () => now),
    ).rejects.toMatchObject({ status: 404 });
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it("checks actual storage size before issuing any read capability", async () => {
    head.mockResolvedValue({
      key: identity.objectKey,
      size: 5000000001,
      etag: identity.etag,
    });
    await expect(
      probeUploadedVideo(request(), env(), { requestId }, () => now),
    ).rejects.toMatchObject({ reason: "too_large" });
    head.mockResolvedValue({
      key: identity.objectKey,
      size: 33,
      etag: identity.etag,
    });
    await expect(
      probeUploadedVideo(request(), env(), { requestId }, () => now),
    ).rejects.toMatchObject({ reason: "changed" });
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it("fails closed without service configuration or on insecure service URLs", async () => {
    await expect(
      probeUploadedVideo(
        request(),
        { ...env(), PROBE_ENABLED: "false" },
        { requestId },
        () => now,
      ),
    ).rejects.toMatchObject({ reason: "unavailable" });
    await expect(
      probeUploadedVideo(
        request(),
        { ...env(), PROBE_SERVICE_URL: "http://127.0.0.1/probe" },
        { requestId },
        () => now,
      ),
    ).rejects.toMatchObject({ reason: "unavailable" });
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it("rejects unsigned evidence, mismatched identity and oversized results", async () => {
    fetchMock.mockImplementationOnce(() => reply(ready(), false));
    await expect(
      probeUploadedVideo(request(), env(), { requestId }, () => now),
    ).rejects.toMatchObject({ reason: "unavailable" });
    fetchMock.mockImplementationOnce(() =>
      reply({ ...ready(), identity: { ...identity, etag: "b".repeat(32) } }),
    );
    await expect(
      probeUploadedVideo(request(), env(), { requestId }, () => now),
    ).rejects.toMatchObject({ reason: "changed" });
    fetchMock.mockResolvedValueOnce(new Response("x".repeat(16385)));
    await expect(
      probeUploadedVideo(request(), env(), { requestId }, () => now),
    ).rejects.toMatchObject({ reason: "unavailable" });
  });
  it("rechecks object identity and session after remote work", async () => {
    head
      .mockResolvedValueOnce({
        key: identity.objectKey,
        size: 32,
        etag: identity.etag,
      })
      .mockResolvedValueOnce({
        key: identity.objectKey,
        size: 32,
        etag: "b".repeat(32),
      });
    await expect(
      probeUploadedVideo(request(), env(), { requestId }, () => now),
    ).rejects.toMatchObject({ reason: "changed" });
    fetchMock.mockImplementationOnce(async () => {
      db.sqlite.exec("DELETE FROM AuthSession");
      return reply(ready());
    });
    await expect(
      probeUploadedVideo(request(), env(), { requestId }, () => now),
    ).rejects.toMatchObject({ status: 401 });
  });
  it("does not automatically replay uncertain service errors and exposes plain recovery text", async () => {
    fetchMock.mockRejectedValueOnce(Error("private URL failure"));
    await expect(
      probeUploadedVideo(request(), env(), { requestId }, () => now),
    ).rejects.toMatchObject({ reason: "unavailable" });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(probeFailureMessage("too_long")).toContain("90 minutes");
    expect(probeFailureMessage("invalid_video")).toContain(
      "playable MP4 or MOV",
    );
  });
});

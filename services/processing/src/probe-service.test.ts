import { execFileSync } from "node:child_process";
import { mkdtemp, readFile, rm, readdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { request as httpRequest } from "node:http";
import {
  beforeAll,
  afterAll,
  beforeEach,
  afterEach,
  describe,
  it,
  expect,
  vi,
} from "vitest";
import {
  probeMac,
  probeResultSchema,
  verifyProbeMac,
  probeJobKey,
} from "@clipverti/shared/media-probe";
import { createProbeService } from "./probe-service";
import { createProbeServer } from "./probe-server";

const secret = "cpu-probe-fixture-secret-over-thirty-two-bytes",
  origin = `https://${"1".repeat(32)}.r2.cloudflarestorage.com`,
  id = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
let root: string,
  work: string,
  bytes: Buffer,
  download: ReturnType<typeof vi.fn>;
const config = () => ({
  secret,
  storageOrigin: origin,
  bucket: "private-media",
  workDirectory: work,
});
const input = () => ({
  version: 1,
  identity: {
    ownerId: "owner-a",
    uploadId: id,
    objectKey: `users/owner-a/projects/${id}/source`,
    sizeBytes: bytes.length,
    etag: "a".repeat(32),
  },
  readUrl: `${origin}/private-media/users/owner-a/projects/${id}/source?X-Amz-Expires=900`,
  expiresAt: Date.now() + 30000,
});
async function signed(value: unknown = input(), signature = true) {
  const body = JSON.stringify(value);
  return new Request("https://cpu.example/probe", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(signature
        ? {
            "X-Clipverti-Probe-Signature": await probeMac(
              secret,
              "request",
              body,
            ),
          }
        : {}),
    },
    body,
  });
}
beforeAll(async () => {
  root = await mkdtemp(join(tmpdir(), "clipverti-probe-service-"));
  const path = join(root, "fixture.mp4");
  execFileSync(
    "ffmpeg",
    [
      "-nostdin",
      "-v",
      "error",
      "-f",
      "lavfi",
      "-i",
      "color=c=black:s=16x16:r=5",
      "-frames:v",
      "1",
      "-c:v",
      "libx264",
      "-threads",
      "1",
      path,
    ],
    { timeout: 15000, stdio: ["ignore", "ignore", "pipe"] },
  );
  bytes = await readFile(path);
}, 30000);
afterAll(async () => {
  if (root) await rm(root, { recursive: true, force: true });
});
beforeEach(async () => {
  work = await mkdtemp(join(root, "jobs-"));
  download = vi.fn().mockImplementation(
    async () =>
      new Response(new Uint8Array(bytes), {
        headers: {
          ETag: `"${"a".repeat(32)}"`,
          "Content-Length": String(bytes.length),
        },
      }),
  );
  vi.stubGlobal("fetch", download);
});
afterEach(() => vi.unstubAllGlobals());
describe("signed CPU probe service", () => {
  it("streams actual bytes to disk, decodes video, signs the result and reuses a cached receipt", async () => {
    const handle = createProbeService(config());
    const response = await handle(await signed());
    expect(response.status).toBe(200);
    const text = await response.text();
    expect(
      await verifyProbeMac(
        secret,
        "response",
        text,
        response.headers.get("X-Clipverti-Probe-Signature"),
      ),
    ).toBe(true);
    expect(JSON.parse(text).outcome).toMatchObject({
      state: "ready",
      metadata: { frameDecoded: true, width: 16, height: 16 },
    });
    const replay = await handle(await signed());
    expect(probeResultSchema.parse(await replay.json()).outcome.state).toBe(
      "ready",
    );
    expect(download).toHaveBeenCalledTimes(1);
    expect(download.mock.calls[0]?.[1]).toMatchObject({
      redirect: "error",
      credentials: "omit",
      headers: { "If-Match": `"${"a".repeat(32)}"` },
    });
    const folder = join(work, await probeJobKey(input().identity));
    const files = await readdir(folder);
    expect(files).toEqual(["result.json"]);
    expect(await readFile(join(folder, "result.json"), "utf8")).not.toContain(
      "https://",
    );
  }, 15000);
  it("rejects unauthenticated, expired or over-future requests before fetching", async () => {
    const handle = createProbeService(config());
    expect((await handle(await signed(input(), false))).status).toBe(401);
    expect(
      (await handle(await signed({ ...input(), expiresAt: Date.now() - 1 })))
        .status,
    ).toBe(401);
    expect(
      (
        await handle(
          await signed({ ...input(), expiresAt: Date.now() + 1000000 }),
        )
      ).status,
    ).toBe(401);
    expect(download).not.toHaveBeenCalled();
  });
  it("refuses foreign origins, owner paths and multipart URLs even with a valid request signature", async () => {
    const handle = createProbeService(config());
    for (const readUrl of [
      "http://127.0.0.1/private",
      "https://foreign.example/file",
      input().readUrl.replace("users/owner-a", "users/owner-b"),
      input().readUrl + "&uploadId=other",
    ])
      expect((await handle(await signed({ ...input(), readUrl }))).status).toBe(
        400,
      );
    expect(download).not.toHaveBeenCalled();
  });
  it("rejects conditional object changes", async () => {
    download.mockResolvedValueOnce(new Response(null, { status: 412 }));
    const response = await createProbeService(config())(await signed());
    expect(probeResultSchema.parse(await response.json()).outcome).toEqual({
      state: "rejected",
      reason: "changed",
    });
  });
  it("bounds bytes and never accepts a truncated or oversized response", async () => {
    download.mockResolvedValueOnce(
      new Response(new Uint8Array(bytes.length + 1), {
        headers: { ETag: `"${"a".repeat(32)}"` },
      }),
    );
    const response = await createProbeService(config())(await signed());
    expect(
      probeResultSchema.parse(await response.json()).outcome.state,
    ).not.toBe("ready");
    expect(
      (await readdir(join(work, await probeJobKey(input().identity)))).includes(
        "source",
      ),
    ).toBe(false);
  });
  it("does not follow redirects or automatically replay an uncertain download", async () => {
    download.mockResolvedValueOnce(
      new Response(null, {
        status: 302,
        headers: { Location: "http://127.0.0.1/private" },
      }),
    );
    const handle = createProbeService(config());
    const first = await handle(await signed());
    expect(probeResultSchema.parse(await first.json()).outcome.state).toBe(
      "unavailable",
    );
    expect((await handle(await signed())).status).toBe(409);
    expect(download).toHaveBeenCalledTimes(1);
  });
  it("refuses changed ETags and metadata lengths", async () => {
    download.mockResolvedValueOnce(
      new Response(new Uint8Array(bytes), {
        headers: { ETag: '"foreign"', "Content-Length": String(bytes.length) },
      }),
    );
    const response = await createProbeService(config())(await signed());
    expect(
      probeResultSchema.parse(await response.json()).outcome.state,
    ).not.toBe("ready");
  });
  it("serves real HTTP with method guards and no media download on unsupported calls", async () => {
    const server = createProbeServer(config());
    await new Promise<void>((resolve) =>
      server.listen(0, "127.0.0.1", resolve),
    );
    try {
      const address = server.address();
      if (!address || typeof address === "string")
        throw Error("missing address");
      const status = await new Promise<number>((resolve, reject) => {
        const req = httpRequest(
          {
            host: "127.0.0.1",
            port: address.port,
            path: "/probe",
            method: "GET",
          },
          (res) => {
            res.resume();
            res.on("end", () => resolve(res.statusCode ?? 0));
          },
        );
        req.on("error", reject);
        req.end();
      });
      expect(status).toBe(405);
      expect(download).not.toHaveBeenCalled();
    } finally {
      await new Promise<void>((resolve, reject) =>
        server.close((error) => (error ? reject(error) : resolve())),
      );
    }
  });
});

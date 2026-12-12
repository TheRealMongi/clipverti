import { afterEach, beforeEach, describe, it, expect, vi } from "vitest";
import { UploadController } from "./controller";
import type { ResumableOptions } from "./resumable";
import type { UploadCheckpoint, CheckpointStore } from "./resumable-state";

let records: Map<string, UploadCheckpoint>, starts: number;
const file = () =>
  new File([new Uint8Array(32)], "video.mp4", { type: "video/mp4" });
function options(): ResumableOptions {
  const store: CheckpointStore = {
    async get(owner, id) {
      return structuredClone(records.get(`${owner}:${id}`) ?? null);
    },
    async put(record) {
      records.set(record.key, structuredClone(record));
    },
    async list(owner) {
      return [...records.values()]
        .filter((r) => r.ownerId === owner)
        .map((r) => structuredClone(r));
    },
    async remove(owner, id) {
      records.delete(`${owner}:${id}`);
    },
  };
  const uploadOrigin = `https://${"1".repeat(32)}.r2.cloudflarestorage.com`;
  return {
    appOrigin: "https://app.example.com",
    uploadOrigin,
    bucket: "private-media",
    store,
    lock: async (_name, op) => op(),
    transport: {
      async currentOwner() {
        return "owner-a";
      },
      async start(input) {
        starts++;
        const uploadId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
        return {
          uploadId,
          requestId: input.requestId,
          sizeBytes: 32,
          partSizeBytes: 16777216,
          maxBytes: 5000000000,
          expiresAt: Date.now() + 86400000,
          urlExpiresAt: Date.now() + 900000,
          headers: { "Content-Type": "application/octet-stream" },
          parts: [
            {
              partNumber: 1,
              offset: 0,
              sizeBytes: 32,
              url: `${uploadOrigin}/private-media/users/owner-a/projects/${uploadId}/source?uploadId=test&partNumber=1&X-Amz-Expires=900`,
            },
          ],
        };
      },
      async put() {
        return "a".repeat(32);
      },
    },
  };
}
beforeEach(() => {
  records = new Map();
  starts = 0;
});
afterEach(() => vi.unstubAllGlobals());
describe("upload screen controller", () => {
  it("blocks invalid and multi-file selection before remote initialization", async () => {
    const controller = new UploadController(options());
    await controller.load();
    await controller.choose([file(), file()]);
    expect(controller.snapshot().error).toBeTruthy();
    expect(starts).toBe(0);
    await controller.choose([file()]);
    expect(starts).toBe(1);
    expect(controller.snapshot().records[0]?.state).toBe("parts_uploaded");
    controller.dispose();
  });
  it("keeps progress on failed remote cancellation and forgets only after confirmed abort", async () => {
    const controller = new UploadController(options());
    await controller.load();
    await controller.choose([file()]);
    const id = controller.snapshot().records[0]?.requestId;
    expect(id).toBeDefined();
    if (!id) return;
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(new Response(null, { status: 503 }))
      .mockResolvedValueOnce(new Response(null, { status: 204 }));
    vi.stubGlobal("fetch", fetch);
    await controller.remove(id);
    expect(controller.snapshot().records).toHaveLength(1);
    expect(records.size).toBe(1);
    await controller.remove(id);
    expect(controller.snapshot().records).toHaveLength(0);
    expect(records.size).toBe(0);
    expect(fetch.mock.calls[0]?.[1]).toMatchObject({
      method: "DELETE",
      body: JSON.stringify({ requestId: id }),
      credentials: "same-origin",
    });
    controller.dispose();
  });
  it("restores metadata but never retains the previous screen's local File", async () => {
    const first = new UploadController(options());
    await first.load();
    await first.choose([file()]);
    first.dispose();
    const next = new UploadController(options());
    await next.load();
    const record = next.snapshot().records[0];
    expect(record?.state).toBe("parts_uploaded");
    expect(next.canResume(record?.requestId ?? "")).toBe(false);
    next.dispose();
  });
  it("serializes rapid selections and ignores late updates after unmount", async () => {
    const config = options();
    let release!: (value: string) => void;
    let began!: () => void;
    const begun = new Promise<void>((resolve) => {
      began = resolve;
    });
    if (!config.transport) throw Error("fixture transport missing");
    config.transport.put = () => {
      began();
      return new Promise((resolve) => {
        release = resolve;
      });
    };
    const controller = new UploadController(config);
    await controller.load();
    const pending = controller.choose([file()]);
    await begun;
    await controller.choose([file()]);
    expect(starts).toBe(1);
    const changed = vi.fn();
    controller.subscribe(changed);
    controller.dispose();
    const before = controller.snapshot();
    release("a".repeat(32));
    await pending;
    expect(controller.snapshot()).toBe(before);
    expect(changed).not.toHaveBeenCalled();
  });
});

describe("upload completion handoff", () => {
  it("forgets transferred parts only after the server confirms the durable project", async () => {
    let release: (response: Response) => void = () => {};
    const fetch = vi.fn(
      async () =>
        new Promise<Response>((resolve) => {
          release = resolve;
        }),
    );
    vi.stubGlobal("fetch", fetch);
    const controller = new UploadController({
      ...options(),
      completeProjects: true,
    });
    await controller.load();
    const transfer = controller.choose([file()]);
    await vi.waitFor(() => expect(controller.snapshot().saving).toBe(true));
    expect(records.size).toBe(1);
    expect(controller.snapshot().projectId).toBeNull();
    release(
      Response.json(
        { projectId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa" },
        { status: 202 },
      ),
    );
    await transfer;
    expect(records.size).toBe(0);
    expect(controller.snapshot().projectId).toBe(
      "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
    );
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(fetch.mock.calls[0]?.length).toBeDefined();
    controller.dispose();
  });
  it("keeps acknowledged parts across a failed save and reload, then safely replays only the manifest", async () => {
    const fetch = vi.fn(async () => new Response(null, { status: 503 }));
    vi.stubGlobal("fetch", fetch);
    const first = new UploadController({
      ...options(),
      completeProjects: true,
    });
    await first.load();
    await first.choose([file()]);
    expect(first.snapshot().records[0]?.state).toBe("parts_uploaded");
    expect(records.size).toBe(1);
    expect(first.snapshot().projectId).toBeNull();
    first.dispose();
    const second = new UploadController({
      ...options(),
      completeProjects: true,
    });
    await second.load();
    const id = second.snapshot().records[0]?.requestId;
    if (!id) throw Error("Missing completed checkpoint");
    fetch.mockImplementation(async () =>
      Response.json(
        { projectId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa" },
        { status: 202 },
      ),
    );
    await second.save(id);
    expect(starts).toBe(1);
    expect(records.size).toBe(0);
    expect(second.snapshot().projectId).toBeTruthy();
    second.dispose();
  });
  it("does not discard checkpoints after a malformed success reply", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        Response.json({ projectId: "not-a-project" }, { status: 202 }),
      ),
    );
    const controller = new UploadController({
      ...options(),
      completeProjects: true,
    });
    await controller.load();
    await controller.choose([file()]);
    expect(records.size).toBe(1);
    expect(controller.snapshot().projectId).toBeNull();
    expect(controller.snapshot().error).toBeTruthy();
    controller.dispose();
  });
});

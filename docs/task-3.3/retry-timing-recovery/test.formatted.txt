import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { UPLOAD_PART_BYTES } from "./config";
import {
  type CheckpointStore,
  type UploadCheckpoint,
  UploadFailure,
} from "./resumable-state";
import {
  browserRetryWait,
  ResumableUploader,
  type UploadProgress,
} from "./resumable";
import type { UploadStartInput, UploadTransport } from "./upload-transport";
const origin = "https://app.example.com",
  uploadOrigin = `https://${"1".repeat(32)}.r2.cloudflarestorage.com`,
  bucket = "test-private-media",
  uploadId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
class Store implements CheckpointStore {
  values = new Map<string, UploadCheckpoint>();
  fail = false;
  async get(owner: string, id: string) {
    return structuredClone(this.values.get(`${owner}:${id}`) ?? null);
  }
  async put(value: UploadCheckpoint) {
    if (this.fail) throw Error("quota");
    this.values.set(value.key, structuredClone(value));
  }
  async list(owner: string) {
    return [...this.values.values()]
      .filter((v) => v.ownerId === owner)
      .map((v) => structuredClone(v));
  }
  async remove(owner: string, id: string) {
    this.values.delete(`${owner}:${id}`);
  }
}
let store: Store,
  owner: string,
  now: number,
  startCalls: UploadStartInput[],
  puts: number[],
  waits: number[],
  progress: UploadProgress[];
let startHook: ((input: UploadStartInput) => Promise<void>) | undefined,
  putHook: ((part: number, signal: AbortSignal) => Promise<void>) | undefined,
  planHook: ((plan: ReturnType<typeof makePlan>) => void) | undefined,
  online: boolean;
function file(size = UPLOAD_PART_BYTES + 32, modified = 1, changed = false) {
  const bytes = new Uint8Array(size);
  bytes.fill(65);
  if (changed) bytes[0] = 66;
  return new File([bytes], "Interview.mp4", {
    type: "video/mp4",
    lastModified: modified,
  });
}
function makePlan(input: UploadStartInput) {
  return {
    uploadId,
    requestId: input.requestId,
    sizeBytes: input.sizeBytes,
    partSizeBytes: UPLOAD_PART_BYTES,
    maxBytes: 5_000_000_000,
    expiresAt: now + 86_400_000,
    urlExpiresAt: now + 900_000,
    headers: { "Content-Type": "application/octet-stream" },
    parts: Array.from(
      { length: Math.ceil(input.sizeBytes / UPLOAD_PART_BYTES) },
      (_, i) => ({
        partNumber: i + 1,
        offset: i * UPLOAD_PART_BYTES,
        sizeBytes: Math.min(
          UPLOAD_PART_BYTES,
          input.sizeBytes - i * UPLOAD_PART_BYTES,
        ),
        url: `${uploadOrigin}/${bucket}/users/${owner}/projects/${uploadId}/source?uploadId=provider&partNumber=${i + 1}&X-Amz-Expires=900`,
      }),
    ),
  };
}
const transport: UploadTransport = {
  async currentOwner() {
    return owner;
  },
  async start(input) {
    startCalls.push(input);
    await startHook?.(input);
    const plan = makePlan(input);
    planHook?.(plan);
    return plan;
  },
  async put(url, _headers, bytes, signal, onProgress) {
    const part = Number(new URL(url).searchParams.get("partNumber"));
    puts.push(part);
    await putHook?.(part, signal);
    onProgress(bytes.byteLength);
    return String(part).repeat(32);
  },
};
const lock = async <T>(_name: string, operation: () => Promise<T>) =>
  operation();
function uploader(
  extra: Partial<ConstructorParameters<typeof ResumableUploader>[0]> = {},
) {
  return new ResumableUploader({
    appOrigin: origin,
    uploadOrigin,
    bucket,
    store,
    transport,
    clock: () => now,
    random: () => 0,
    wait: async (ms, signal) => {
      if (signal.aborted) throw new UploadFailure("aborted");
      waits.push(ms);
      now += ms;
    },
    isOnline: () => online,
    lock,
    onProgress: (e) => progress.push(e),
    ...extra,
  });
}
beforeEach(() => {
  store = new Store();
  owner = "owner-a";
  now = 1_800_000_000_000;
  startCalls = [];
  puts = [];
  waits = [];
  progress = [];
  startHook = undefined;
  putHook = undefined;
  planHook = undefined;
  online = true;
  vi.restoreAllMocks();
});
describe("resumable multipart coordinator", () => {
  it("honours Retry-After even when the browser reports offline", async () => {
    online = false;
    let failed = false;
    putHook = async () => {
      if (!failed) {
        failed = true;
        throw new UploadFailure("http", 503, 8000);
      }
    };
    await uploader().start(file(32));
    expect(waits).toEqual([8000]);
    expect(puts).toEqual([1, 1]);
  });

  it("slices exact parts, persists verified acknowledgements and returns a handoff rather than a ready video", async () => {
    const result = await uploader().start(file());
    expect(result.state).toBe("parts_uploaded");
    expect(puts).toEqual([1, 2]);
    expect(result.parts).toEqual([
      { partNumber: 1, etag: "1".repeat(32) },
      { partNumber: 2, etag: "2".repeat(32) },
    ]);
    const [saved] = await store.list(owner);
    expect(saved?.completed).toHaveLength(2);
    expect(progress.at(-1)).toMatchObject({
      phase: "parts_uploaded",
      confirmedBytes: UPLOAD_PART_BYTES + 32,
    });
    expect(JSON.stringify(saved)).not.toContain("https://");
    expect(saved?.completed[0]?.sha256).toMatch(/^[a-f0-9]{64}$/);
  });
  it("retries only the failed part with bounded exponential backoff", async () => {
    let failures = 0;
    putHook = async (part) => {
      if (part === 2 && failures++ < 2) throw new UploadFailure("http", 503);
    };
    await uploader().start(file());
    expect(puts).toEqual([1, 2, 2, 2]);
    expect(waits).toEqual([500, 1000]);
    expect(startCalls).toHaveLength(1);
  });
  it("waits through an offline interval, probes account reachability, then resumes", async () => {
    let failed = false;
    putHook = async (part) => {
      if (part === 2 && !failed) {
        failed = true;
        online = false;
        throw new UploadFailure("network");
      }
    };
    await uploader({
      wait: async (ms) => {
        waits.push(ms);
        online = true;
        now += ms;
      },
    }).start(file());
    expect(puts).toEqual([1, 2, 2]);
    expect(waits).toEqual([30000]);
    expect(progress.some((p) => p.phase === "waiting_connection")).toBe(true);
  });
  it("persists a paused checkpoint after retry exhaustion and resumes in a new instance without repeating an acknowledged chunk", async () => {
    putHook = async (part) => {
      if (part === 2) throw new UploadFailure("network");
    };
    await expect(uploader().start(file())).rejects.toMatchObject({
      kind: "network",
    });
    const [checkpoint] = await store.list(owner);
    expect(checkpoint?.state).toBe("paused");
    expect(checkpoint?.completed).toHaveLength(1);
    if (!checkpoint) throw Error("missing checkpoint");
    putHook = undefined;
    puts = [];
    const result = await uploader().resume(checkpoint.requestId, file());
    expect(puts).toEqual([2]);
    expect(result.uploadId).toBe(uploadId);
    expect(startCalls.every((c) => c.requestId === checkpoint.requestId)).toBe(
      true,
    );
  });
  it("detects changed acknowledged bytes even with identical name/size/timestamp before starting or sending anything", async () => {
    putHook = async (part) => {
      if (part === 2) throw new UploadFailure("network");
    };
    await expect(uploader().start(file())).rejects.toBeInstanceOf(
      UploadFailure,
    );
    const [checkpoint] = await store.list(owner);
    if (!checkpoint) throw Error("missing checkpoint");
    startCalls = [];
    puts = [];
    await expect(
      uploader().resume(
        checkpoint.requestId,
        file(UPLOAD_PART_BYTES + 32, 1, true),
      ),
    ).rejects.toMatchObject({ kind: "file" });
    expect(startCalls).toHaveLength(0);
    expect(puts).toHaveLength(0);
  });
  it("accepts a reselected identical file whose picker timestamp changed", async () => {
    putHook = async (part) => {
      if (part === 2) throw new UploadFailure("network");
    };
    await expect(uploader().start(file())).rejects.toBeInstanceOf(
      UploadFailure,
    );
    const [checkpoint] = await store.list(owner);
    if (!checkpoint) throw Error("missing checkpoint");
    putHook = undefined;
    puts = [];
    await uploader().resume(
      checkpoint.requestId,
      file(UPLOAD_PART_BYTES + 32, 99),
    );
    expect(puts).toEqual([2]);
  });
  it("does not expose or resume another signed-in owner's checkpoints", async () => {
    const result = await uploader().start(file(32));
    owner = "owner-b";
    expect(await uploader().pending()).toEqual([]);
    puts = [];
    await expect(
      uploader().resume(result.requestId, file(32)),
    ).rejects.toMatchObject({ kind: "file" });
    expect(puts).toEqual([]);
  });
  it("stops when the signed-in account changes before a next part", async () => {
    putHook = async (part) => {
      if (part === 1) owner = "owner-b";
    };
    await expect(uploader().start(file())).rejects.toMatchObject({
      kind: "auth",
    });
    expect(puts).toEqual([1]);
  });
  it("renews an expired signed URL with the same upload identity and keeps acknowledgements", async () => {
    putHook = async (part) => {
      if (part === 1) now += 900_000;
    };
    await uploader().start(file());
    expect(puts).toEqual([1, 2]);
    expect(startCalls).toHaveLength(2);
    expect(startCalls[0]?.requestId).toBe(startCalls[1]?.requestId);
  });
  it("refreshes signing after an R2 authorization rejection without losing completed parts", async () => {
    let first = true;
    putHook = async (part) => {
      if (part === 2 && first) {
        first = false;
        throw new UploadFailure("http", 403);
      }
    };
    await uploader().start(file());
    expect(puts).toEqual([1, 2, 2]);
    expect(startCalls).toHaveLength(2);
  });
  it("rejects foreign storage URLs before transferring file data", async () => {
    planHook = (p) => {
      if (p.parts[0]) p.parts[0].url = "https://other.example.com/file";
    };
    await expect(uploader().start(file(32))).rejects.toMatchObject({
      kind: "response",
    });
    expect(puts).toEqual([]);
  });
  it("rejects changed server upload identities on reload", async () => {
    const result = await uploader().start(file(32));
    planHook = (p) => {
      p.uploadId = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
    };
    puts = [];
    await expect(
      uploader().resume(result.requestId, file(32)),
    ).rejects.toMatchObject({ kind: "response" });
    expect(puts).toEqual([]);
  });
  it("respects Retry-After and persists long cooldown across resume attempts", async () => {
    startHook = async () => {
      throw new UploadFailure("http", 429, 120000);
    };
    await expect(uploader().start(file(32))).rejects.toMatchObject({
      status: 429,
    });
    const [checkpoint] = await store.list(owner);
    if (!checkpoint) throw Error("missing checkpoint");
    expect(checkpoint.retryAt).toBe(now + 120000);
    expect(startCalls).toHaveLength(1);
    await expect(
      uploader().resume(checkpoint.requestId, file(32)),
    ).rejects.toMatchObject({ status: 429 });
    expect(startCalls).toHaveLength(1);
  });
  it("honors a short server cooldown before one bounded replay", async () => {
    let first = true;
    startHook = async () => {
      if (first) {
        first = false;
        throw new UploadFailure("http", 429, 8000);
      }
    };
    await uploader().start(file(32));
    expect(waits).toEqual([8000]);
    expect(startCalls[0]?.requestId).toBe(startCalls[1]?.requestId);
  });
  it("pauses in-flight work and leaves only acknowledged progress", async () => {
    const client = uploader();
    putHook = async (part) => {
      if (part === 2) {
        client.pause();
        throw new UploadFailure("aborted");
      }
    };
    await expect(client.start(file())).rejects.toMatchObject({
      kind: "aborted",
    });
    const [checkpoint] = await store.list(owner);
    expect(checkpoint?.completed.map((p) => p.partNumber)).toEqual([1]);
    expect(checkpoint?.state).toBe("paused");
  });
  it("fails before initialization when progress cannot be saved", async () => {
    store.fail = true;
    await expect(uploader().start(file(32))).rejects.toMatchObject({
      kind: "storage",
    });
    expect(startCalls).toHaveLength(0);
    expect(puts).toHaveLength(0);
  });
  it("does not overwrite a running tab's checkpoint when its cross-tab lock is busy", async () => {
    const result = await uploader().start(file(32));
    const before = await store.get(owner, result.requestId);
    await expect(
      uploader({
        lock: async () => {
          throw new UploadFailure("busy");
        },
      }).resume(result.requestId, file(32)),
    ).rejects.toMatchObject({ kind: "busy" });
    expect(await store.get(owner, result.requestId)).toEqual(before);
  });
  it("rejects invalid file metadata before starting storage work", async () => {
    await expect(
      uploader().start(
        new File(["bad"], "video.mkv", { type: "video/x-matroska" }),
      ),
    ).rejects.toMatchObject({ kind: "file" });
    expect(startCalls).toHaveLength(0);
  });
});

describe("browser retry timer", () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });
  function onlineEvents() {
    const events = new EventTarget();
    vi.stubGlobal("addEventListener", events.addEventListener.bind(events));
    vi.stubGlobal(
      "removeEventListener",
      events.removeEventListener.bind(events),
    );
    return events;
  }
  it("does not let an online hint bypass a server retry delay", async () => {
    vi.useFakeTimers();
    const events = onlineEvents();
    let finished = false;
    const wait = browserRetryWait(8000, new AbortController().signal).then(
      () => {
        finished = true;
      },
    );
    events.dispatchEvent(new Event("online"));
    await vi.advanceTimersByTimeAsync(7999);
    expect(finished).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    await wait;
    expect(finished).toBe(true);
    expect(vi.getTimerCount()).toBe(0);
  });
  it("wakes offline connection probes early without leaving a timer", async () => {
    vi.useFakeTimers();
    const events = onlineEvents();
    const wait = browserRetryWait(30000, new AbortController().signal, true);
    events.dispatchEvent(new Event("online"));
    await wait;
    expect(vi.getTimerCount()).toBe(0);
  });
  it("aborts an offline wait and removes its online listener", async () => {
    vi.useFakeTimers();
    const events = onlineEvents();
    const remove = vi.spyOn(globalThis, "removeEventListener");
    const controller = new AbortController();
    const wait = browserRetryWait(30000, controller.signal, true);
    controller.abort();
    await expect(wait).rejects.toMatchObject({ kind: "aborted" });
    expect(remove).toHaveBeenCalledWith("online", expect.any(Function));
    expect(vi.getTimerCount()).toBe(0);
    events.dispatchEvent(new Event("online"));
  });
});

import { afterEach, describe, expect, it, vi } from "vitest";
import { BrowserUploadTransport } from "./upload-transport";
import { normalizeEtag } from "./resumable-state";
class Xhr {
  static last: Xhr;
  static status = 200;
  static etag: string | null = '"abcdef0123456789abcdef0123456789"';
  static pending = false;
  status = Xhr.status;
  withCredentials = true;
  upload: { onprogress: ((event: { loaded: number }) => void) | null } = {
    onprogress: null,
  };
  onload: (() => void) | null = null;
  onerror: (() => void) | null = null;
  onabort: (() => void) | null = null;
  ontimeout: (() => void) | null = null;
  headers = new Map<string, string>();
  method = "";
  url = "";
  bytes = 0;
  aborts = 0;
  constructor() {
    Xhr.last = this;
  }
  open(method: string, url: string) {
    this.method = method;
    this.url = url;
  }
  setRequestHeader(name: string, value: string) {
    this.headers.set(name, value);
  }
  getResponseHeader(name: string) {
    return name === "ETag" ? Xhr.etag : null;
  }
  send(bytes: ArrayBuffer) {
    this.bytes = bytes.byteLength;
    if (!Xhr.pending) {
      this.upload.onprogress?.({ loaded: bytes.byteLength });
      this.onload?.();
    }
  }
  abort() {
    this.aborts++;
    this.onabort?.();
  }
}
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
  Xhr.status = 200;
  Xhr.etag = '"abcdef0123456789abcdef0123456789"';
  Xhr.pending = false;
});
describe("browser upload transport", () => {
  it("uses same-origin auth metadata requests with bounded JSON and no cache", async () => {
    const fetch = vi.fn().mockResolvedValue(
      Response.json({
        user: { id: "owner-a", email: "private@example.com" },
      }),
    );
    vi.stubGlobal("fetch", fetch);
    const transport = new BrowserUploadTransport("https://app.example.com");
    expect(await transport.currentOwner(new AbortController().signal)).toBe(
      "owner-a",
    );
    expect(fetch.mock.calls[0]?.[1]).toMatchObject({
      credentials: "same-origin",
      cache: "no-store",
      method: "GET",
    });
  });
  it("sends only metadata to the initialization endpoint", async () => {
    const fetch = vi.fn().mockResolvedValue(Response.json({ ok: true }));
    vi.stubGlobal("fetch", fetch);
    const input = {
      requestId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
      fileName: "Video.mp4",
      sizeBytes: 32,
      contentType: "video/mp4" as const,
    };
    await new BrowserUploadTransport("https://app.example.com").start(
      input,
      new AbortController().signal,
    );
    expect(fetch.mock.calls[0]?.[0]).toBe(
      "https://app.example.com/api/uploads",
    );
    expect(fetch.mock.calls[0]?.[1].body).toBe(JSON.stringify(input));
  });
  it("classifies session loss and server cooldown without leaking response bodies", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValue(new Response("private response", { status: 401 })),
    );
    await expect(
      new BrowserUploadTransport("https://app.example.com").currentOwner(
        new AbortController().signal,
      ),
    ).rejects.toMatchObject({ kind: "auth" });
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response("private response", {
          status: 429,
          headers: { "Retry-After": "8" },
        }),
      ),
    );
    await expect(
      new BrowserUploadTransport("https://app.example.com").currentOwner(
        new AbortController().signal,
      ),
    ).rejects.toMatchObject({ status: 429, retryAfterMs: 8000 });
  });
  it("rejects oversized JSON streams and cancels the body", async () => {
    let cancelled = false;
    const stream = new ReadableStream({
      start(c) {
        c.enqueue(new Uint8Array(2000001));
      },
      cancel() {
        cancelled = true;
      },
    });
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(stream)));
    await expect(
      new BrowserUploadTransport("https://app.example.com").currentOwner(
        new AbortController().signal,
      ),
    ).rejects.toMatchObject({ kind: "response" });
    expect(cancelled).toBe(true);
  });
  it("uploads binary parts without cross-origin cookies and normalizes exposed ETags", async () => {
    vi.stubGlobal("XMLHttpRequest", Xhr);
    const progress: number[] = [];
    const etag = await new BrowserUploadTransport(
      "https://app.example.com",
    ).put(
      "https://upload.example.com/part",
      { "Content-Type": "application/octet-stream" },
      new ArrayBuffer(32),
      new AbortController().signal,
      (n) => progress.push(n),
    );
    expect(etag).toBe("abcdef0123456789abcdef0123456789");
    expect(Xhr.last.withCredentials).toBe(false);
    expect(Xhr.last.bytes).toBe(32);
    expect(progress).toEqual([32]);
  });
  it("requires a verifiable ETag instead of acknowledging an unreadable response", async () => {
    vi.stubGlobal("XMLHttpRequest", Xhr);
    Xhr.etag = null;
    await expect(
      new BrowserUploadTransport("https://app.example.com").put(
        "https://upload.example.com/part",
        {},
        new ArrayBuffer(32),
        new AbortController().signal,
        () => {},
      ),
    ).rejects.toMatchObject({ kind: "response" });
  });
  it("aborts an in-flight request and releases idle timers", async () => {
    vi.useFakeTimers();
    vi.stubGlobal("XMLHttpRequest", Xhr);
    Xhr.pending = true;
    const signal = new AbortController(),
      pending = new BrowserUploadTransport("https://app.example.com").put(
        "https://upload.example.com/part",
        {},
        new ArrayBuffer(32),
        signal.signal,
        () => {},
      );
    signal.abort();
    await expect(pending).rejects.toMatchObject({ kind: "aborted" });
    expect(Xhr.last.aborts).toBe(1);
    expect(vi.getTimerCount()).toBe(0);
  });
  it("bounds stalled transfers by inactivity rather than rejecting a slow progressing transfer", async () => {
    vi.useFakeTimers();
    vi.stubGlobal("XMLHttpRequest", Xhr);
    Xhr.pending = true;
    const pending = new BrowserUploadTransport("https://app.example.com").put(
      "https://upload.example.com/part",
      {},
      new ArrayBuffer(32),
      new AbortController().signal,
      () => {},
    );
    const rejected = expect(pending).rejects.toMatchObject({ kind: "network" });
    await vi.advanceTimersByTimeAsync(59000);
    Xhr.last.upload.onprogress?.({ loaded: 16 });
    await vi.advanceTimersByTimeAsync(59000);
    expect(Xhr.last.aborts).toBe(0);
    await vi.advanceTimersByTimeAsync(1000);
    await rejected;
    expect(Xhr.last.aborts).toBe(1);
  });
  it("rejects unsafe or missing acknowledgement tokens", () => {
    for (const value of [null, "", "bad\r\nheader"]) {
      expect(() => normalizeEtag(value)).toThrow();
    }
    expect(normalizeEtag('"abc-123"')).toBe("abc-123");
  });
});

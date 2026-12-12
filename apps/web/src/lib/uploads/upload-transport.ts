import { z } from "zod";
import {
  ownerSchema,
  checkAbort,
  normalizeEtag,
  UploadFailure,
} from "./resumable-state";
export interface UploadStartInput {
  requestId: string;
  fileName: string;
  sizeBytes: number;
  contentType: "video/mp4" | "video/quicktime";
}
export interface UploadTransport {
  currentOwner(signal: AbortSignal): Promise<string>;
  start(input: UploadStartInput, signal: AbortSignal): Promise<unknown>;
  put(
    url: string,
    headers: Record<string, string>,
    bytes: ArrayBuffer,
    signal: AbortSignal,
    onProgress: (loaded: number) => void,
  ): Promise<string>;
}
function retryAfter(value: string | null) {
  if (!value) return 0;
  const seconds = Number(value);
  const ms = Number.isFinite(seconds)
    ? seconds * 1000
    : Date.parse(value) - Date.now();
  return Number.isFinite(ms) ? Math.max(0, ms) : 0;
}
async function json(response: Response) {
  const reader = response.body?.getReader();
  if (!reader) throw new UploadFailure("response");
  let size = 0;
  const chunks: Uint8Array[] = [];
  while (true) {
    const part = await reader.read();
    if (part.done) break;
    size += part.value.length;
    if (size > 2_000_000) {
      await reader.cancel();
      throw new UploadFailure("response");
    }
    chunks.push(part.value);
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.length;
  }
  try {
    return JSON.parse(
      new TextDecoder("utf-8", { fatal: true }).decode(bytes),
    ) as unknown;
  } catch {
    throw new UploadFailure("response");
  }
}
export class BrowserUploadTransport implements UploadTransport {
  constructor(private readonly origin: string) {
    const u = new URL(origin);
    if (u.origin !== origin) throw new UploadFailure("response");
  }
  private async request(
    path: string,
    signal: AbortSignal,
    input?: UploadStartInput,
  ) {
    checkAbort(signal);
    const controller = new AbortController();
    const abort = () => controller.abort();
    signal.addEventListener("abort", abort, { once: true });
    const timer = setTimeout(abort, 30_000);
    try {
      const response = await fetch(this.origin + path, {
        method: input ? "POST" : "GET",
        credentials: "same-origin",
        cache: "no-store",
        signal: controller.signal,
        ...(input
          ? {
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(input),
            }
          : {}),
      });
      if (!response.ok) {
        if (response.status === 401 || response.status === 403)
          throw new UploadFailure("auth", response.status);
        if (response.status === 410) throw new UploadFailure("expired", 410);
        throw new UploadFailure(
          "http",
          response.status,
          retryAfter(response.headers.get("Retry-After")),
        );
      }
      return await json(response);
    } catch (error) {
      checkAbort(signal);
      if (error instanceof UploadFailure) throw error;
      throw new UploadFailure("network");
    } finally {
      clearTimeout(timer);
      signal.removeEventListener("abort", abort);
    }
  }
  async currentOwner(signal: AbortSignal) {
    const value = z
      .object({ user: z.object({ id: ownerSchema }) })
      .safeParse(await this.request("/api/auth/session", signal));
    if (!value.success) throw new UploadFailure("auth");
    return value.data.user.id;
  }
  start(input: UploadStartInput, signal: AbortSignal) {
    return this.request("/api/uploads", signal, input);
  }
  put(
    url: string,
    headers: Record<string, string>,
    bytes: ArrayBuffer,
    signal: AbortSignal,
    onProgress: (loaded: number) => void,
  ): Promise<string> {
    checkAbort(signal);
    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      let settled = false;
      let idle: ReturnType<typeof setTimeout> | undefined;
      const finish = (error: UploadFailure | null, etag?: string) => {
        if (settled) return;
        settled = true;
        clearTimeout(idle);
        signal.removeEventListener("abort", abort);
        if (error) reject(error);
        else resolve(etag ?? "");
      };
      const abort = () => {
        finish(new UploadFailure("aborted"));
        xhr.abort();
      };
      const reset = () => {
        clearTimeout(idle);
        idle = setTimeout(() => {
          finish(new UploadFailure("network"));
          xhr.abort();
        }, 60_000);
      };
      xhr.upload.onprogress = (e) => {
        if (settled) return;
        reset();
        onProgress(Math.min(bytes.byteLength, e.loaded));
      };
      xhr.onload = () => {
        if (xhr.status !== 200) {
          finish(
            new UploadFailure(
              "http",
              xhr.status,
              retryAfter(xhr.getResponseHeader("Retry-After")),
            ),
          );
          return;
        }
        try {
          finish(null, normalizeEtag(xhr.getResponseHeader("ETag")));
        } catch {
          finish(new UploadFailure("response"));
        }
      };
      xhr.onerror = () => finish(new UploadFailure("network"));
      xhr.onabort = () => finish(new UploadFailure("aborted"));
      xhr.ontimeout = () => finish(new UploadFailure("network"));
      signal.addEventListener("abort", abort, { once: true });
      xhr.open("PUT", url, true);
      xhr.withCredentials = false;
      for (const [name, value] of Object.entries(headers))
        xhr.setRequestHeader(name, value);
      reset();
      xhr.send(bytes);
    });
  }
}

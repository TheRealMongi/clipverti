import { z } from "zod";
import { t } from "../i18n";
import {
  MAX_UPLOAD_BYTES,
  UPLOAD_PART_BYTES,
  uploadStartSchema,
} from "./config";
import { IndexedDBCheckpointStore } from "./checkpoint-store";
import {
  checkpointSchema,
  checkAbort,
  type CheckpointStore,
  ownerSchema,
  partBytes,
  type UploadCheckpoint,
  UploadFailure,
} from "./resumable-state";
import {
  BrowserUploadTransport,
  type UploadTransport,
} from "./upload-transport";

const planSchema = z
  .object({
    uploadId: z.uuid(),
    requestId: z.uuid(),
    sizeBytes: z.number().int().positive(),
    partSizeBytes: z.literal(UPLOAD_PART_BYTES),
    maxBytes: z.literal(MAX_UPLOAD_BYTES),
    expiresAt: z.number().int().positive(),
    urlExpiresAt: z.number().int().positive(),
    headers: z
      .object({ "Content-Type": z.literal("application/octet-stream") })
      .strict(),
    parts: z
      .array(
        z
          .object({
            partNumber: z.number().int().positive(),
            offset: z.number().int().nonnegative(),
            sizeBytes: z.number().int().positive(),
            url: z.string().url().max(4096),
          })
          .strict(),
      )
      .min(1)
      .max(Math.ceil(MAX_UPLOAD_BYTES / UPLOAD_PART_BYTES)),
  })
  .strict();
type Plan = z.infer<typeof planSchema>;
export type UploadPhase =
  | "checking_file"
  | "preparing"
  | "uploading"
  | "waiting_connection"
  | "retrying"
  | "paused"
  | "parts_uploaded";
const progressCopy = {
  checking_file: "uploadCheckingSelectedFile",
  preparing: "uploadInitializing",
  uploading: "uploadSending",
  waiting_connection: "uploadWaitingConnection",
  retrying: "uploadReconnecting",
  paused: "uploadPaused",
  parts_uploaded: "uploadPartsTransferred",
} as const;
export interface UploadProgress {
  phase: UploadPhase;
  message: string;
  confirmedBytes: number;
  inFlightBytes: number;
  totalBytes: number;
  requestId: string;
}
export interface UploadedParts {
  state: "parts_uploaded";
  requestId: string;
  uploadId: string;
  sizeBytes: number;
  parts: { partNumber: number; etag: string }[];
}
export interface ResumableOptions {
  appOrigin: string;
  uploadOrigin: string;
  bucket: string;
  store?: CheckpointStore;
  transport?: UploadTransport;
  clock?: () => number;
  random?: () => number;
  wait?: (
    milliseconds: number,
    signal: AbortSignal,
    wakeOnOnline?: boolean,
  ) => Promise<void>;
  isOnline?: () => boolean;
  lock?: <T>(name: string, operation: () => Promise<T>) => Promise<T>;
  onProgress?: (event: UploadProgress) => void;
}
export function browserRetryWait(
  milliseconds: number,
  signal: AbortSignal,
  wakeOnOnline = false,
) {
  checkAbort(signal);
  return new Promise<void>((resolve, reject) => {
    const done = () => {
      clearTimeout(timer);
      globalThis.removeEventListener?.("online", done);
      signal.removeEventListener("abort", abort);
      resolve();
    };
    const abort = () => {
      clearTimeout(timer);
      globalThis.removeEventListener?.("online", done);
      signal.removeEventListener("abort", abort);
      reject(new UploadFailure("aborted"));
    };
    const timer = setTimeout(done, milliseconds);
    signal.addEventListener("abort", abort, { once: true });
    if (wakeOnOnline)
      globalThis.addEventListener?.("online", done, { once: true });
  });
}
async function browserLock<T>(
  name: string,
  operation: () => Promise<T>,
): Promise<T> {
  if (typeof navigator === "undefined" || !navigator.locks)
    throw new UploadFailure("storage");
  return navigator.locks.request(name, { ifAvailable: true }, async (lock) => {
    if (!lock) throw new UploadFailure("busy");
    return operation();
  });
}
async function digest(bytes: ArrayBuffer) {
  const hash = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(hash), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
}
/** Sequential chunks bound memory. Parts transferred is distinct from committed/validated video. */
export class ResumableUploader {
  private readonly store: CheckpointStore;
  private readonly transport: UploadTransport;
  private readonly clock: () => number;
  private readonly random: () => number;
  private readonly wait: (
    ms: number,
    signal: AbortSignal,
    wakeOnOnline?: boolean,
  ) => Promise<void>;
  private readonly lock: <T>(name: string, op: () => Promise<T>) => Promise<T>;
  private active: AbortController | undefined;
  constructor(private readonly options: ResumableOptions) {
    const origin = new URL(options.uploadOrigin);
    if (
      origin.origin !== options.uploadOrigin ||
      !/^https:\/\/[a-f0-9]{32}\.r2\.cloudflarestorage\.com$/.test(
        origin.origin,
      ) ||
      !/^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$/.test(options.bucket)
    )
      throw new UploadFailure("response");
    this.store = options.store ?? new IndexedDBCheckpointStore();
    this.transport =
      options.transport ?? new BrowserUploadTransport(options.appOrigin);
    this.clock = options.clock ?? Date.now;
    this.random = options.random ?? Math.random;
    this.wait = options.wait ?? browserRetryWait;
    this.lock = options.lock ?? browserLock;
  }
  pause() {
    this.active?.abort();
  }
  async pending() {
    const owner = ownerSchema.parse(
      await this.transport.currentOwner(new AbortController().signal),
    );
    return this.store.list(owner);
  }
  async forget(requestId: string) {
    if (this.active) throw new UploadFailure("busy");
    const owner = ownerSchema.parse(
      await this.transport.currentOwner(new AbortController().signal),
    );
    await this.store.remove(owner, z.uuid().parse(requestId));
  }
  start(file: File) {
    return this.execute(file, crypto.randomUUID(), true);
  }
  resume(requestId: string, file: File) {
    return this.execute(file, requestId, false);
  }
  private emit(
    record: UploadCheckpoint,
    phase: UploadPhase,
    inFlightBytes = 0,
  ) {
    this.options.onProgress?.({
      phase,
      message: t(progressCopy[phase]),
      confirmedBytes: record.completed.reduce(
        (sum, p) => sum + partBytes(record.file.size, p.partNumber),
        0,
      ),
      inFlightBytes,
      totalBytes: record.file.size,
      requestId: record.requestId,
    });
  }
  private async save(record: UploadCheckpoint) {
    record.updatedAt = this.clock();
    try {
      await this.store.put(checkpointSchema.parse(record));
    } catch {
      throw new UploadFailure("storage");
    }
  }
  private offline() {
    return this.options.isOnline
      ? !this.options.isOnline()
      : typeof navigator !== "undefined" && navigator.onLine === false;
  }
  private async readOwner(signal: AbortSignal): Promise<string> {
    for (let attempt = 0; attempt < 4; attempt++) {
      checkAbort(signal);
      try {
        return ownerSchema.parse(await this.transport.currentOwner(signal));
      } catch (error) {
        checkAbort(signal);
        if (
          !(error instanceof UploadFailure) ||
          !error.retryable ||
          attempt === 3 ||
          error.retryAfterMs > 60_000
        )
          throw error;
        if (this.offline() && error.retryAfterMs === 0) {
          while (true) {
            await this.wait(30_000, signal, true);
            checkAbort(signal);
            try {
              return ownerSchema.parse(
                await this.transport.currentOwner(signal),
              );
            } catch (probe) {
              if (!(probe instanceof UploadFailure) || probe.kind !== "network")
                throw probe;
            }
          }
        }
        await this.wait(
          Math.max(500 * 2 ** attempt, error.retryAfterMs),
          signal,
        );
      }
    }
    throw new UploadFailure("network");
  }
  private async ensureOwner(owner: string, signal: AbortSignal) {
    checkAbort(signal);
    if ((await this.transport.currentOwner(signal)) !== owner)
      throw new UploadFailure("auth");
    checkAbort(signal);
  }
  private async retry<T>(
    record: UploadCheckpoint,
    signal: AbortSignal,
    operation: () => Promise<T>,
  ): Promise<T> {
    for (let attempt = 0; attempt < 4; attempt++) {
      checkAbort(signal);
      try {
        return await operation();
      } catch (error) {
        checkAbort(signal);
        if (
          !(error instanceof UploadFailure) ||
          !error.retryable ||
          attempt === 3
        )
          throw error;
        if (error.retryAfterMs > 60_000) {
          record.retryAt = this.clock() + error.retryAfterMs;
          throw error;
        }
        const jitter = 1 + Math.max(0, Math.min(1, this.random())) * 0.25;
        const delay = Math.max(
          Math.round(500 * 2 ** attempt * jitter),
          error.retryAfterMs,
        );
        if (this.offline() && error.retryAfterMs === 0) {
          // Wait without sending more chunks; periodically probe actual account reachability.
          while (true) {
            this.emit(record, "waiting_connection");
            await this.wait(30_000, signal, true);
            checkAbort(signal);
            try {
              await this.ensureOwner(record.ownerId, signal);
              break;
            } catch (probe) {
              if (!(probe instanceof UploadFailure) || probe.kind !== "network")
                throw probe;
            }
          }
        } else {
          this.emit(record, "retrying");
          await this.wait(delay, signal);
        }
      }
    }
    throw new UploadFailure("network");
  }
  private validatePlan(value: unknown, record: UploadCheckpoint): Plan {
    const parsed = planSchema.safeParse(value);
    if (!parsed.success) throw new UploadFailure("response");
    const plan = parsed.data;
    if (
      plan.requestId !== record.requestId ||
      plan.sizeBytes !== record.file.size ||
      (record.uploadId && record.uploadId !== plan.uploadId) ||
      plan.parts.length !== Math.ceil(record.file.size / UPLOAD_PART_BYTES) ||
      plan.urlExpiresAt > plan.expiresAt
    )
      throw new UploadFailure("response");
    for (let i = 0; i < plan.parts.length; i++) {
      const part = plan.parts[i];
      if (
        !part ||
        part.partNumber !== i + 1 ||
        part.offset !== i * UPLOAD_PART_BYTES ||
        part.sizeBytes !== partBytes(record.file.size, i + 1)
      )
        throw new UploadFailure("response");
      const url = new URL(part.url),
        ttl = Number(url.searchParams.get("X-Amz-Expires"));
      if (
        url.origin !== this.options.uploadOrigin ||
        url.username ||
        url.password ||
        url.hash ||
        url.pathname !==
          `/${this.options.bucket}/users/${record.ownerId}/projects/${plan.uploadId}/source` ||
        url.searchParams.get("partNumber") !== String(part.partNumber) ||
        !url.searchParams.get("uploadId") ||
        !Number.isInteger(ttl) ||
        ttl < 1 ||
        ttl > 900
      )
        throw new UploadFailure("response");
    }
    if (plan.expiresAt <= this.clock() || plan.urlExpiresAt <= this.clock())
      throw new UploadFailure("expired");
    return plan;
  }
  private async execute(
    file: File,
    requestId: string,
    fresh: boolean,
  ): Promise<UploadedParts> {
    if (this.active) throw new UploadFailure("busy");
    const controller = new AbortController();
    this.active = controller;
    const signal = controller.signal;
    let record: UploadCheckpoint | undefined;
    try {
      const input = uploadStartSchema.safeParse({
        requestId,
        fileName: file.name,
        sizeBytes: file.size,
        contentType:
          file.type ||
          (/\.mov$/i.test(file.name) ? "video/quicktime" : "video/mp4"),
      });
      if (
        !input.success ||
        !Number.isSafeInteger(file.lastModified) ||
        file.lastModified < 0
      )
        throw new UploadFailure("file");
      const owner = await this.readOwner(signal);
      checkAbort(signal);
      if (fresh) {
        record = {
          version: 1,
          key: `${owner}:${requestId}`,
          ownerId: owner,
          requestId,
          file: {
            name: input.data.fileName,
            size: file.size,
            type: input.data.contentType,
            lastModified: file.lastModified,
          },
          uploadId: null,
          expiresAt: null,
          updatedAt: this.clock(),
          retryAt: null,
          state: "queued",
          completed: [],
        };
        await this.save(record);
      } else {
        const stored = await this.store.get(owner, z.uuid().parse(requestId));
        if (!stored) throw new UploadFailure("file");
        record = checkpointSchema.parse(stored);
      }
      const state = record;
      return await this.lock(`clipverti-upload:${state.key}`, async () => {
        try {
          checkAbort(signal);
          if (
            state.file.name !== input.data.fileName ||
            state.file.size !== file.size ||
            state.file.type !== input.data.contentType
          )
            throw new UploadFailure("file");
          if (state.retryAt && state.retryAt > this.clock())
            throw new UploadFailure("http", 429, state.retryAt - this.clock());
          this.emit(state, "checking_file");
          for (const completed of state.completed) {
            checkAbort(signal);
            const bytes = await file
              .slice(
                (completed.partNumber - 1) * UPLOAD_PART_BYTES,
                Math.min(completed.partNumber * UPLOAD_PART_BYTES, file.size),
              )
              .arrayBuffer();
            if ((await digest(bytes)) !== completed.sha256)
              throw new UploadFailure("file");
          }
          const loadPlan = () =>
            this.retry(state, signal, async () => {
              await this.ensureOwner(owner, signal);
              return this.validatePlan(
                await this.transport.start(input.data, signal),
                state,
              );
            });
          this.emit(state, "preparing");
          let plan = await loadPlan();
          state.uploadId = plan.uploadId;
          state.expiresAt = plan.expiresAt;
          state.retryAt = null;
          state.state = "uploading";
          await this.save(state);
          for (let i = 0; i < plan.parts.length; i++) {
            if (state.completed.some((p) => p.partNumber === i + 1)) continue;
            checkAbort(signal);
            let bytes: ArrayBuffer;
            try {
              bytes = await file
                .slice(
                  i * UPLOAD_PART_BYTES,
                  Math.min((i + 1) * UPLOAD_PART_BYTES, file.size),
                )
                .arrayBuffer();
            } catch {
              throw new UploadFailure("file");
            }
            if (bytes.byteLength !== partBytes(file.size, i + 1))
              throw new UploadFailure("file");
            const sha256 = await digest(bytes);
            let refresh = false;
            const etag = await this.retry(state, signal, async () => {
              await this.ensureOwner(owner, signal);
              if (refresh || plan.urlExpiresAt - this.clock() < 30_000) {
                plan = await loadPlan();
                refresh = false;
              }
              const part = plan.parts[i];
              if (!part) throw new UploadFailure("response");
              this.emit(state, "uploading");
              try {
                return await this.transport.put(
                  part.url,
                  plan.headers,
                  bytes,
                  signal,
                  (loaded) => this.emit(state, "uploading", loaded),
                );
              } catch (error) {
                if (
                  error instanceof UploadFailure &&
                  [401, 403].includes(error.status)
                ) {
                  refresh = true;
                  throw new UploadFailure("http", 503);
                }
                throw error;
              }
            });
            checkAbort(signal);
            state.completed.push({ partNumber: i + 1, etag, sha256 });
            state.completed.sort((a, b) => a.partNumber - b.partNumber);
            await this.save(state);
            this.emit(state, "uploading");
          }
          await this.ensureOwner(owner, signal);
          state.state = "parts_uploaded";
          await this.save(state);
          this.emit(state, "parts_uploaded");
          return {
            state: "parts_uploaded" as const,
            requestId: state.requestId,
            uploadId: plan.uploadId,
            sizeBytes: file.size,
            parts: state.completed.map(({ partNumber, etag }) => ({
              partNumber,
              etag,
            })),
          };
        } catch (error) {
          if (error instanceof UploadFailure && error.retryAfterMs > 60_000)
            state.retryAt = this.clock() + error.retryAfterMs;
          state.state = "paused";
          await this.save(state);
          this.emit(state, "paused");
          throw error;
        }
      });
    } catch (error) {
      if (signal.aborted) throw new UploadFailure("aborted");
      if (error instanceof UploadFailure) throw error;
      throw new UploadFailure("response");
    } finally {
      this.active = undefined;
    }
  }
}

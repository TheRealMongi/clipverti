import { z } from "zod";
import { t } from "../i18n";
import { MAX_UPLOAD_BYTES, UPLOAD_PART_BYTES } from "./config";

export const ownerSchema = z
  .string()
  .min(1)
  .max(128)
  .regex(/^[A-Za-z0-9_-]+$/);
const etagSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[A-Za-z0-9_+/=.-]+$/);
export const checkpointSchema = z
  .object({
    version: z.literal(1),
    key: z.string().max(200),
    ownerId: ownerSchema,
    requestId: z.uuid(),
    file: z
      .object({
        name: z.string().min(1).max(200),
        size: z.number().int().positive().max(MAX_UPLOAD_BYTES),
        type: z.enum(["video/mp4", "video/quicktime"]),
        lastModified: z.number().int().nonnegative(),
      })
      .strict(),
    uploadId: z.uuid().nullable(),
    expiresAt: z.number().int().positive().nullable(),
    updatedAt: z.number().int().nonnegative(),
    retryAt: z.number().int().nonnegative().nullable(),
    state: z.enum(["queued", "uploading", "paused", "parts_uploaded"]),
    completed: z
      .array(
        z
          .object({
            partNumber: z.number().int().positive(),
            etag: etagSchema,
            sha256: z.string().regex(/^[a-f0-9]{64}$/),
          })
          .strict(),
      )
      .max(Math.ceil(MAX_UPLOAD_BYTES / UPLOAD_PART_BYTES)),
  })
  .strict()
  .superRefine((value, ctx) => {
    if (
      value.key !== `${value.ownerId}:${value.requestId}` ||
      new Set(value.completed.map((p) => p.partNumber)).size !==
        value.completed.length ||
      value.completed.some(
        (p) => p.partNumber > Math.ceil(value.file.size / UPLOAD_PART_BYTES),
      ) ||
      (value.completed.length > 0 && !value.uploadId)
    )
      ctx.addIssue({ code: "custom", message: "Invalid upload checkpoint" });
  });
export type UploadCheckpoint = z.infer<typeof checkpointSchema>;
export interface CheckpointStore {
  get(ownerId: string, requestId: string): Promise<UploadCheckpoint | null>;
  put(checkpoint: UploadCheckpoint): Promise<void>;
  list(ownerId: string): Promise<UploadCheckpoint[]>;
  remove(ownerId: string, requestId: string): Promise<void>;
}
export type UploadFailureKind =
  | "network"
  | "http"
  | "auth"
  | "file"
  | "storage"
  | "busy"
  | "aborted"
  | "expired"
  | "response";
const copy = {
  network: "uploadConnection",
  http: "uploadUnavailable",
  auth: "uploadAccountChanged",
  file: "uploadFileMismatch",
  storage: "uploadProgressStorage",
  busy: "uploadAlreadyOpen",
  aborted: "uploadPaused",
  expired: "uploadExpired",
  response: "uploadReplyInvalid",
} as const;
export class UploadFailure extends Error {
  constructor(
    readonly kind: UploadFailureKind,
    readonly status = 0,
    readonly retryAfterMs = 0,
  ) {
    super(t(copy[kind]));
    this.name = "UploadFailure";
  }
  get retryable() {
    return (
      this.kind === "network" ||
      (this.kind === "http" &&
        [408, 425, 429, 500, 502, 503, 504].includes(this.status))
    );
  }
}
export function normalizeEtag(value: string | null) {
  if (!value) throw new UploadFailure("response");
  const parsed = etagSchema.safeParse(value.trim().replace(/^"(.*)"$/, "$1"));
  if (!parsed.success) throw new UploadFailure("response");
  return parsed.data;
}
export function checkAbort(signal: AbortSignal) {
  if (signal.aborted) throw new UploadFailure("aborted");
}
export const partBytes = (size: number, number: number) =>
  Math.min(UPLOAD_PART_BYTES, size - (number - 1) * UPLOAD_PART_BYTES);

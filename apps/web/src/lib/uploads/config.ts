import { z } from "zod";

export const MAX_UPLOAD_BYTES = 5_000_000_000;
export const UPLOAD_PART_BYTES = 16 * 1024 * 1024;
export const PART_URL_SECONDS = 15 * 60;
export const UPLOAD_SESSION_MS = 24 * 60 * 60 * 1000;
export const INITIALIZATION_LEASE_MS = 2 * 60 * 1000;
export const uploadStartSchema = z
  .object({
    requestId: z.uuid(),
    fileName: z
      .string()
      .trim()
      .min(1)
      .max(200)
      .regex(/\.(mp4|mov)$/i)
      .refine((name) =>
        [...name].every(
          (char) =>
            char.charCodeAt(0) >= 32 &&
            char.charCodeAt(0) !== 127 &&
            char !== "/" &&
            char !== "\\",
        ),
      ),
    sizeBytes: z.number().int().positive().max(MAX_UPLOAD_BYTES),
    contentType: z.enum(["video/mp4", "video/quicktime"]),
  })
  .strict()
  .refine((file) =>
    file.fileName.toLowerCase().endsWith(".mp4")
      ? file.contentType === "video/mp4"
      : file.contentType === "video/quicktime",
  );
export const signingConfigSchema = z.object({
  UPLOADS_ENABLED: z.literal("true"),
  R2_ACCOUNT_ID: z.string().regex(/^[a-f0-9]{32}$/),
  R2_UPLOAD_BUCKET: z.string().regex(/^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$/),
  R2_UPLOAD_ACCESS_KEY_ID: z.string().min(16).max(128),
  R2_UPLOAD_SECRET_ACCESS_KEY: z.string().min(32).max(128),
});
export type SigningConfig = z.infer<typeof signingConfigSchema>;

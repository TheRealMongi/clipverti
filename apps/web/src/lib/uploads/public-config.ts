import { z } from "zod";
import { projectsEnabled } from "../projects/contracts";
import { probeConfigured } from "./probe";

const schema = z.object({
  UPLOADS_ENABLED: z.literal("true"),
  R2_ACCOUNT_ID: z.string().regex(/^[a-f0-9]{32}$/),
  R2_UPLOAD_BUCKET: z.string().regex(/^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$/),
});
export interface PublicUploadConfig {
  uploadOrigin: string;
  bucket: string;
  completeProjects?: boolean;
}
/** The customer workspace must not accept live uploads without its entire check path configured. */
export function projectUploadConfig(env: unknown): PublicUploadConfig | null {
  const config = publicUploadConfig(env);
  return config && projectsEnabled(env) && probeConfigured(env)
    ? { ...config, completeProjects: true }
    : null;
}
/** Explicit public allowlist: never serialize signing credentials or the environment. */
export function publicUploadConfig(env: unknown): PublicUploadConfig | null {
  const parsed = schema.safeParse(env);
  return parsed.success
    ? {
        uploadOrigin: `https://${parsed.data.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
        bucket: parsed.data.R2_UPLOAD_BUCKET,
      }
    : null;
}

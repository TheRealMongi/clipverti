import { z } from "zod";
import { probeFailureSchema } from "@clipverti/shared/media-probe";
import { MAX_UPLOAD_BYTES, UPLOAD_PART_BYTES } from "../uploads/config";

export const completionSchema = z
  .object({
    requestId: z.uuid(),
    parts: z
      .array(
        z
          .object({
            partNumber: z.number().int().positive(),
            etag: z
              .string()
              .regex(/^[a-f0-9]{32}$/i)
              .transform((v) => v.toLowerCase()),
          })
          .strict(),
      )
      .min(1)
      .max(Math.ceil(MAX_UPLOAD_BYTES / UPLOAD_PART_BYTES)),
  })
  .strict();
export const projectSchema = z
  .object({
    id: z.uuid(),
    title: z.string().min(1).max(200),
    createdAt: z.number().int().nonnegative(),
    updatedAt: z.number().int().nonnegative(),
    state: z.enum([
      "waiting",
      "checking",
      "checked",
      "rejected",
      "unconfirmed",
    ]),
    fileName: z.string().max(200),
    sizeBytes: z.number().int().positive().nullable(),
    durationMs: z.number().int().positive().nullable(),
    reason: probeFailureSchema.nullable(),
  })
  .strict();
export type ProjectView = z.infer<typeof projectSchema>;
export const projectsReplySchema = z
  .object({
    projects: z.array(projectSchema).max(100),
    nextCursor: z.string().max(300).nullable(),
  })
  .strict();
export const projectReplySchema = z.object({ project: projectSchema }).strict();
export function projectsEnabled(env: unknown): boolean {
  return (
    typeof env === "object" &&
    env !== null &&
    "PROJECTS_ENABLED" in env &&
    env.PROJECTS_ENABLED === "true"
  );
}

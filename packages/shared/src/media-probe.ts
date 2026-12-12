import { z } from "zod";

export const VIDEO_MAX_BYTES = 5_000_000_000;
export const VIDEO_MAX_DURATION_MS = 90 * 60_000;
export const PROBE_VERSION = 1;
const opaque = z
  .string()
  .min(1)
  .max(128)
  .regex(/^[A-Za-z0-9_-]+$/);
export const probeIdentitySchema = z
  .object({
    ownerId: opaque,
    uploadId: z.uuid(),
    objectKey: z.string().max(1024),
    sizeBytes: z.number().int().positive().max(VIDEO_MAX_BYTES),
    etag: z
      .string()
      .min(1)
      .max(256)
      .regex(/^[A-Za-z0-9_+/=.-]+$/),
  })
  .strict()
  .refine(
    (v) => v.objectKey === `users/${v.ownerId}/projects/${v.uploadId}/source`,
  );
export type ProbeIdentity = z.infer<typeof probeIdentitySchema>;
export const probeRequestSchema = z
  .object({
    version: z.literal(PROBE_VERSION),
    identity: probeIdentitySchema,
    readUrl: z.url().max(4096),
    expiresAt: z.number().int().positive(),
  })
  .strict();
export type ProbeRequest = z.infer<typeof probeRequestSchema>;
export const probeMetadataSchema = z
  .object({
    sizeBytes: z.number().int().positive().max(VIDEO_MAX_BYTES),
    durationMs: z.number().int().positive().max(VIDEO_MAX_DURATION_MS),
    width: z.number().int().positive(),
    height: z.number().int().positive(),
    codec: z
      .string()
      .min(1)
      .max(64)
      .regex(/^[A-Za-z0-9_]+$/),
    hasAudio: z.boolean(),
    frameDecoded: z.literal(true),
  })
  .strict();
export const probeFailureSchema = z.enum([
  "invalid_video",
  "too_large",
  "too_long",
  "changed",
  "unavailable",
]);
export type ProbeFailure = z.infer<typeof probeFailureSchema>;
export const probeResultSchema = z
  .object({
    version: z.literal(PROBE_VERSION),
    identity: probeIdentitySchema,
    outcome: z.discriminatedUnion("state", [
      z
        .object({ state: z.literal("ready"), metadata: probeMetadataSchema })
        .strict(),
      z
        .object({
          state: z.literal("rejected"),
          reason: probeFailureSchema.exclude(["unavailable"]),
        })
        .strict(),
      z
        .object({
          state: z.literal("unavailable"),
          reason: z.literal("unavailable"),
        })
        .strict(),
    ]),
  })
  .strict()
  .refine(
    (v) =>
      v.outcome.state !== "ready" ||
      v.outcome.metadata.sizeBytes === v.identity.sizeBytes,
  );
export type ProbeResult = z.infer<typeof probeResultSchema>;
export function probeIdentityText(identity: ProbeIdentity) {
  return JSON.stringify(probeIdentitySchema.parse(identity));
}
export async function probeJobKey(identity: ProbeIdentity) {
  const hash = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(
      `clipverti-probe-v${PROBE_VERSION}:${probeIdentityText(identity)}`,
    ),
  );
  return Array.from(new Uint8Array(hash), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
}
export async function probeMac(
  secret: string,
  kind: "request" | "response",
  body: string,
) {
  if (secret.length < 32) throw Error("Probe authentication unavailable");
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const bytes = await crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode(`clipverti-probe-${kind}-v1\n${body}`),
  );
  return Array.from(new Uint8Array(bytes), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
}
export async function verifyProbeMac(
  secret: string,
  kind: "request" | "response",
  body: string,
  signature: string | null,
) {
  if (!signature || !/^[a-f0-9]{64}$/.test(signature) || secret.length < 32)
    return false;
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["verify"],
  );
  const bytes = new Uint8Array(
    signature.match(/../g)?.map((v) => Number.parseInt(v, 16)) ?? [],
  );
  return crypto.subtle.verify(
    "HMAC",
    key,
    bytes,
    new TextEncoder().encode(`clipverti-probe-${kind}-v1\n${body}`),
  );
}

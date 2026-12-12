import { AwsClient } from "aws4fetch";
import { z } from "zod";
import {
  probeIdentitySchema,
  probeIdentityText,
  probeRequestSchema,
  probeResultSchema,
  probeMac,
  verifyProbeMac,
  PROBE_VERSION,
  VIDEO_MAX_BYTES,
  type ProbeFailure,
  type ProbeResult,
} from "@clipverti/shared/media-probe";
import {
  authorize,
  authorizationContext,
  AuthorizationError,
  validateProjectObjectKey,
} from "../auth/authorize";
import type { AuthDatabase } from "../auth/database";
import { loadAppConfig } from "../config";
import { t } from "../i18n";
import { signingConfigSchema } from "./config";

export interface ProbeEnvironment {
  DB: AuthDatabase;
  AUTH_SECRET: string;
  PROBE_ENABLED?: string;
  PROBE_SERVICE_URL?: string;
  PROBE_AUTH_SECRET?: string;
  MEDIA: {
    head(
      key: string,
    ): Promise<{ key: string; size: number; etag: string } | null>;
  };
}
export class VideoProbeError extends Error {
  constructor(readonly reason: ProbeFailure) {
    super(probeFailureMessage(reason));
  }
}
const errorCopy = {
  invalid_video: "probeInvalid",
  too_large: "uploadTooLarge",
  too_long: "probeTooLong",
  changed: "probeChanged",
  unavailable: "probeUnavailable",
} as const;
const inputSchema = z.object({ requestId: z.uuid() }).strict();
const serviceSchema = z.object({
  PROBE_ENABLED: z.literal("true"),
  PROBE_SERVICE_URL: z.url(),
  PROBE_AUTH_SECRET: z.string().min(32).max(256),
});
const active =
  "EXISTS(SELECT 1 FROM AuthSession WHERE user_id=?1 AND token_hash=?2 AND expires_at>?3) AND NOT EXISTS(SELECT 1 FROM AccountDeletion WHERE user_id=?1)";
export function probeFailureMessage(reason: ProbeFailure) {
  return t(errorCopy[reason]);
}
async function readReply(response: Response) {
  const reader = response.body?.getReader();
  if (!reader) throw Error("missing reply");
  let size = 0;
  const chunks: Uint8Array[] = [];
  while (true) {
    const part = await reader.read();
    if (part.done) break;
    size += part.value.length;
    if (size > 16384) {
      await reader.cancel();
      throw Error("reply too large");
    }
    chunks.push(part.value);
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const part of chunks) {
    bytes.set(part, offset);
    offset += part.length;
  }
  return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
}

/** Only completed, owned storage objects can become probe evidence. No processing/job/credit side effects. */
export async function probeUploadedVideo(
  request: Request,
  env: ProbeEnvironment,
  input: unknown,
  clock: () => number = Date.now,
): Promise<ProbeResult> {
  try {
    const app = loadAppConfig(env);
    if (request.headers.get("origin") !== app.appUrl)
      throw new AuthorizationError(403);
    const principal = await authorize(request, env, clock),
      parsed = inputSchema.parse(input);
    const scope = () => {
      const c = authorizationContext(principal, true, env.DB);
      return [c.userId, c.sessionHash, c.now] as const;
    };
    const lookup = () =>
      env.DB.prepare(
        `SELECT id,object_key,size_bytes FROM UploadSession WHERE user_id=?1 AND request_id=?4 AND status='complete' AND ${active}`,
      )
        .bind(...scope(), parsed.requestId)
        .first<{ id: string; object_key: string; size_bytes: number }>();
    const row = await lookup();
    if (!row) throw new AuthorizationError(404);
    const key = validateProjectObjectKey(
      principal,
      row.id,
      row.object_key,
      false,
    );
    const head = await env.MEDIA.head(key);
    if (!head || head.key !== key) throw new VideoProbeError("changed");
    if (!Number.isSafeInteger(head.size) || head.size <= 0)
      throw new VideoProbeError("invalid_video");
    if (head.size > VIDEO_MAX_BYTES) throw new VideoProbeError("too_large");
    if (head.size !== row.size_bytes) throw new VideoProbeError("changed");
    const identity = probeIdentitySchema.parse({
      ownerId: principal.id,
      uploadId: row.id,
      objectKey: key,
      sizeBytes: head.size,
      etag: head.etag,
    });
    const service = serviceSchema.safeParse(env);
    // Probe/cleanup can remain available when new upload starts are disabled.
    const signing = signingConfigSchema.safeParse({
      ...env,
      UPLOADS_ENABLED: "true",
    });
    if (!service.success || !signing.success)
      throw new VideoProbeError("unavailable");
    const endpoint = new URL(service.data.PROBE_SERVICE_URL);
    if (
      endpoint.protocol !== "https:" ||
      endpoint.username ||
      endpoint.password ||
      endpoint.pathname !== "/probe" ||
      endpoint.search ||
      endpoint.hash
    )
      throw new VideoProbeError("unavailable");
    if (!(await lookup())) throw new AuthorizationError(401);
    const url = new URL(
      `https://${signing.data.R2_ACCOUNT_ID}.r2.cloudflarestorage.com/${signing.data.R2_UPLOAD_BUCKET}/${key.split("/").map(encodeURIComponent).join("/")}`,
    );
    url.searchParams.set("X-Amz-Expires", "900");
    const signer = new AwsClient({
      accessKeyId: signing.data.R2_UPLOAD_ACCESS_KEY_ID,
      secretAccessKey: signing.data.R2_UPLOAD_SECRET_ACCESS_KEY,
      service: "s3",
      region: "auto",
      retries: 0,
    });
    const signed = await signer.sign(url, {
      method: "GET",
      headers: { "If-Match": `"${identity.etag}"` },
      aws: {
        signQuery: true,
        allHeaders: true,
        datetime: new Date(clock()).toISOString().replace(/[:-]|\.\d{3}/g, ""),
      },
    });
    const body = JSON.stringify(
      probeRequestSchema.parse({
        version: PROBE_VERSION,
        identity,
        readUrl: signed.url,
        expiresAt: clock() + 900_000,
      }),
    );
    const response = await fetch(endpoint, {
      method: "POST",
      redirect: "error",
      credentials: "omit",
      headers: {
        "Content-Type": "application/json",
        "X-Clipverti-Probe-Signature": await probeMac(
          service.data.PROBE_AUTH_SECRET,
          "request",
          body,
        ),
      },
      body,
      signal: AbortSignal.any([request.signal, AbortSignal.timeout(400_000)]),
    });
    if (!response.ok) throw new VideoProbeError("unavailable");
    const text = await readReply(response);
    if (
      !(await verifyProbeMac(
        service.data.PROBE_AUTH_SECRET,
        "response",
        text,
        response.headers.get("X-Clipverti-Probe-Signature"),
      ))
    )
      throw new VideoProbeError("unavailable");
    const result = probeResultSchema.parse(JSON.parse(text));
    if (probeIdentityText(result.identity) !== probeIdentityText(identity))
      throw new VideoProbeError("changed");
    if (!(await lookup())) throw new AuthorizationError(401);
    const fresh = await env.MEDIA.head(key);
    if (
      !fresh ||
      fresh.etag !== identity.etag ||
      fresh.size !== identity.sizeBytes ||
      fresh.key !== key
    )
      throw new VideoProbeError("changed");
    if (result.outcome.state !== "ready")
      throw new VideoProbeError(result.outcome.reason);
    return result;
  } catch (error) {
    if (error instanceof AuthorizationError || error instanceof VideoProbeError)
      throw error;
    throw new VideoProbeError("unavailable");
  }
}

import { z } from "zod";
import {
  AuthorizationError,
  authorizationContext,
  authorize,
  validateProjectObjectKey,
} from "../auth/authorize";
import { readAuthBody } from "../auth/handler";
import { takeRateLimit } from "../auth/rate-limit";
import { loadAppConfig } from "../config";
import { t } from "../i18n";
import type { UploadEnvironment } from "./handler";
import { projectsEnabled } from "../projects/contracts";

const inputSchema = z.object({ requestId: z.uuid() }).strict();
const active =
  "EXISTS(SELECT 1 FROM AuthSession WHERE user_id=?1 AND token_hash=?2 AND expires_at>?3) AND NOT EXISTS(SELECT 1 FROM AccountDeletion WHERE user_id=?1)";
const reply = (
  status: number,
  message?: string,
  headers: Record<string, string> = {},
) =>
  new Response(message ? JSON.stringify({ error: message }) : null, {
    status,
    headers: {
      "Cache-Control": "no-store",
      "Content-Type": "application/json",
      ...headers,
    },
  });

/** Revokes the remote capability before a replacement may discard its checkpoint. */
export async function handleUploadCancel(
  request: Request,
  env: UploadEnvironment,
  clock: () => number = Date.now,
) {
  try {
    if (request.method !== "DELETE")
      return reply(405, undefined, { Allow: "DELETE" });
    const config = loadAppConfig(env);
    if (request.headers.get("origin") !== config.appUrl)
      return reply(403, t("authOrigin"));
    const principal = await authorize(request, env, clock);
    const scope = () => {
      const c = authorizationContext(principal, true, env.DB);
      return [c.userId, c.sessionHash, c.now] as const;
    };
    const input = inputSchema.parse(await readAuthBody(request));
    const network =
      request.headers.get("CF-Connecting-IP") ??
      (config.environment === "development" ? "local" : null);
    if (!network) return reply(503, t("uploadCancelFailed"));
    for (const [name, subject, limit] of [
      ["upload-cancel-user", principal.id, 30],
      ["upload-cancel-network", network, 120],
    ] as const) {
      const wait = await takeRateLimit(
        env.DB,
        env.AUTH_SECRET,
        name,
        subject,
        limit,
        60_000,
        clock(),
      );
      if (wait)
        return reply(429, t("uploadRate"), { "Retry-After": String(wait) });
    }
    const row = await env.DB.prepare(
      `SELECT id,object_key,upload_id,status,lease_until FROM UploadSession WHERE user_id=?1 AND request_id=?4 AND ${active}`,
    )
      .bind(...scope(), input.requestId)
      .first<{
        id: string;
        object_key: string;
        upload_id: string | null;
        status: string;
        lease_until: number;
      }>();
    if (!row) {
      await authorize(request, env, clock);
      return reply(204);
    }
    if (row.status === "complete") return reply(409, t("uploadCancelFailed"));
    if (projectsEnabled(env)) {
      const saved = await env.DB.prepare(
        "SELECT project_id FROM ProjectUpload WHERE user_id=?1 AND upload_id=?2",
      )
        .bind(principal.id, row.id)
        .first<{ project_id: string }>();
      if (saved) return reply(409, t("projectSaving"));
    }
    if (row.status === "aborted") return reply(204);
    if (row.lease_until > clock())
      return reply(409, t("uploadInitializing"), { "Retry-After": "2" });
    const key = validateProjectObjectKey(
      principal,
      row.id,
      row.object_key,
      true,
    );
    // Reuse the fail-closed uncertain state: no new signed URLs while abort runs.
    const claimed = await env.DB.prepare(
      `UPDATE UploadSession SET status='uncertain' WHERE user_id=?1 AND id=?4 AND status IN ('initializing','ready','uncertain') AND lease_until<=?3 AND ${active} ${projectsEnabled(env) ? "AND NOT EXISTS(SELECT 1 FROM ProjectUpload WHERE user_id=?1 AND upload_id=?4)" : ""} RETURNING id`,
    )
      .bind(...scope(), row.id)
      .first<{ id: string }>();
    if (!claimed) throw new AuthorizationError(401);
    if (row.upload_id)
      await env.MEDIA.resumeMultipartUpload(key, row.upload_id).abort();
    const saved = await env.DB.prepare(
      `UPDATE UploadSession SET status='aborted',lease_until=0 WHERE user_id=?1 AND id=?4 AND status='uncertain' AND ${active} RETURNING id`,
    )
      .bind(...scope(), row.id)
      .first<{ id: string }>();
    if (!saved) throw new AuthorizationError(401);
    return reply(204);
  } catch (error) {
    if (error instanceof AuthorizationError)
      return reply(error.status, error.message);
    if (error instanceof z.ZodError || error instanceof SyntaxError)
      return reply(400, t("uploadInput"));
    return reply(503, t("uploadCancelFailed"));
  }
}

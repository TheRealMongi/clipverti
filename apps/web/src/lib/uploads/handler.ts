import { z } from "zod";
import {
  AuthorizationError,
  authorizationContext,
  authorize,
  validateProjectObjectKey,
} from "../auth/authorize";
import type { AuthDatabase } from "../auth/database";
import { readAuthBody } from "../auth/handler";
import { takeRateLimit } from "../auth/rate-limit";
import { loadAppConfig } from "../config";
import { t } from "../i18n";
import {
  INITIALIZATION_LEASE_MS,
  MAX_UPLOAD_BYTES,
  signingConfigSchema,
  UPLOAD_PART_BYTES,
  UPLOAD_SESSION_MS,
  uploadStartSchema,
} from "./config";
import { partSigner, type UploadStorage } from "./storage";

export interface UploadEnvironment {
  DB: AuthDatabase;
  MEDIA: UploadStorage;
  AUTH_SECRET: string;
}
interface UploadRow {
  id: string;
  user_id: string;
  request_id: string;
  file_name: string;
  size_bytes: number;
  content_type: string;
  object_key: string;
  upload_id: string | null;
  status: "initializing" | "ready" | "uncertain" | "aborted" | "complete";
  created_at: number;
  expires_at: number;
  lease_until: number;
}
const active =
  "EXISTS(SELECT 1 FROM AuthSession WHERE user_id=?1 AND token_hash=?2 AND expires_at>?3) AND NOT EXISTS(SELECT 1 FROM AccountDeletion WHERE user_id=?1)";
function json(
  body: unknown,
  status = 200,
  headers: Record<string, string> = {},
) {
  return Response.json(body, {
    status,
    headers: {
      "Cache-Control": "no-store",
      "Referrer-Policy": "no-referrer",
      ...headers,
    },
  });
}
export async function handleUploadStart(
  request: Request,
  env: UploadEnvironment,
  clock: () => number = Date.now,
) {
  try {
    if (request.method !== "POST") return json({}, 405, { Allow: "POST" });
    const config = loadAppConfig(env),
      signing = signingConfigSchema.safeParse(env);
    if (
      !signing.success ||
      !env.DB ||
      !env.MEDIA ||
      !env.AUTH_SECRET ||
      env.AUTH_SECRET.length < 32
    )
      return json({ error: t("uploadUnavailable") }, 503);
    if (request.headers.get("origin") !== config.appUrl)
      return json({ error: t("authOrigin") }, 403);
    const principal = await authorize(request, env, clock);
    const scope = () => {
      const c = authorizationContext(principal, true, env.DB);
      return [c.userId, c.sessionHash, c.now] as const;
    };
    const input = uploadStartSchema.parse(await readAuthBody(request));
    const network =
      request.headers.get("CF-Connecting-IP") ??
      (config.environment === "development" ? "local" : null);
    if (!network) return json({ error: t("uploadUnavailable") }, 503);
    for (const [name, subject, limit] of [
      ["upload-request-user", principal.id, 30],
      ["upload-request-network", network, 120],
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
        return json({ error: t("uploadRate") }, 429, {
          "Retry-After": String(wait),
        });
    }
    const lookup = () =>
      env.DB.prepare(
        `SELECT * FROM UploadSession WHERE user_id=?1 AND request_id=?4 AND ${active}`,
      )
        .bind(...scope(), input.requestId)
        .first<UploadRow>();
    let row = await lookup();
    if (!row) {
      for (const [name, subject, limit] of [
        ["upload-start-user", principal.id, 10],
        ["upload-start-network", network, 60],
      ] as const) {
        const wait = await takeRateLimit(
          env.DB,
          env.AUTH_SECRET,
          name,
          subject,
          limit,
          3_600_000,
          clock(),
        );
        if (wait)
          return json({ error: t("uploadRate") }, 429, {
            "Retry-After": String(wait),
          });
      }
      const id = crypto.randomUUID(),
        key = validateProjectObjectKey(
          principal,
          id,
          `users/${principal.id}/projects/${id}/source`,
          true,
        ),
        now = clock();
      const created =
        await env.DB.prepare(`INSERT INTO UploadSession(id,user_id,request_id,file_name,size_bytes,content_type,object_key,status,created_at,expires_at,lease_until)
        SELECT ?4,?1,?5,?6,?7,?8,?9,'initializing',?3,?10,?11 WHERE ${active}
        AND (SELECT COUNT(*) FROM UploadSession WHERE user_id=?1 AND status IN ('initializing','ready','uncertain') AND expires_at>?3)<3
        ON CONFLICT(user_id,request_id) DO NOTHING RETURNING *`)
          .bind(
            ...scope(),
            id,
            input.requestId,
            input.fileName,
            input.sizeBytes,
            input.contentType,
            key,
            now + UPLOAD_SESSION_MS,
            now + INITIALIZATION_LEASE_MS,
          )
          .first<UploadRow>();
      if (created) {
        let upload: Awaited<ReturnType<UploadStorage["createMultipartUpload"]>>;
        try {
          upload = await env.MEDIA.createMultipartUpload(key, {
            httpMetadata: { contentType: input.contentType },
            customMetadata: {
              clipvertiUpload: id,
              clipvertiOwner: principal.id,
            },
          });
        } catch {
          // No URLs were issued. Never replay an uncertain upstream create.
          await env.DB.prepare(
            "UPDATE UploadSession SET status='uncertain',lease_until=0 WHERE id=?1 AND user_id=?2 AND status='initializing'",
          )
            .bind(id, principal.id)
            .run();
          return json({ error: t("uploadUncertain") }, 503);
        }
        try {
          if (
            upload.key !== key ||
            !upload.uploadId ||
            upload.uploadId.length > 2048
          )
            throw Error("Invalid storage response");
          // Persist cleanup identity before exposing any capability to the browser.
          const saved = await env.DB.prepare(
            `UPDATE UploadSession SET upload_id=?5,status='ready',lease_until=0 WHERE user_id=?1 AND id=?4 AND status='initializing' AND lease_until>?3 AND ${active} RETURNING *`,
          )
            .bind(...scope(), id, upload.uploadId)
            .first<UploadRow>();
          if (!saved) throw new AuthorizationError(401);
          row = saved;
        } catch {
          try {
            await upload.abort();
            await env.DB.prepare(
              "UPDATE UploadSession SET status='aborted',lease_until=0 WHERE id=?1 AND user_id=?2",
            )
              .bind(id, principal.id)
              .run();
          } catch {
            // Keep a known cleanup handle even if account deletion has begun.
            await env.DB.prepare(
              "UPDATE UploadSession SET upload_id=?3,lease_until=0 WHERE id=?1 AND user_id=?2",
            )
              .bind(id, principal.id, upload.uploadId)
              .run();
          }
          return json({ error: t("uploadUnavailable") }, 503);
        }
      } else row = await lookup();
    }
    if (!row) return json({ error: t("uploadActiveLimit") }, 409);
    if (
      row.file_name !== input.fileName ||
      row.size_bytes !== input.sizeBytes ||
      row.content_type !== input.contentType
    )
      return json({ error: t("uploadConflict") }, 409);
    if (row.expires_at <= clock())
      return json({ error: t("uploadExpired") }, 410);
    if (row.status !== "ready" || !row.upload_id)
      return json(
        {
          error: t(
            row.status === "initializing"
              ? "uploadInitializing"
              : "uploadUncertain",
          ),
        },
        409,
        row.status === "initializing" ? { "Retry-After": "2" } : {},
      );
    const key = validateProjectObjectKey(
      principal,
      row.id,
      row.object_key,
      true,
    );
    const signed = await partSigner(signing.data)(
      key,
      row.upload_id,
      row.size_bytes,
      row.expires_at,
      clock(),
    );
    // A logout/deletion during signing must not issue new URLs.
    const fresh = await lookup();
    if (
      fresh?.status !== "ready" ||
      fresh.upload_id !== row.upload_id ||
      fresh.expires_at <= clock() ||
      signed.urlExpiresAt <= clock()
    )
      throw new AuthorizationError(401);
    return json({
      uploadId: row.id,
      requestId: input.requestId,
      sizeBytes: row.size_bytes,
      partSizeBytes: UPLOAD_PART_BYTES,
      expiresAt: row.expires_at,
      maxBytes: MAX_UPLOAD_BYTES,
      ...signed,
    });
  } catch (error) {
    if (error instanceof AuthorizationError)
      return json({ error: error.message }, error.status);
    if (error instanceof z.ZodError || error instanceof SyntaxError)
      return json({ error: t("uploadInput") }, 400);
    return json({ error: t("uploadUnavailable") }, 503);
  }
}

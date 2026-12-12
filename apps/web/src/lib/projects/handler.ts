import { z } from "zod";
import {
  authorize,
  authorizationContext,
  AuthorizationError,
  validateProjectObjectKey,
} from "../auth/authorize";
import type { AuthDatabase } from "../auth/database";
import { takeRateLimit } from "../auth/rate-limit";
import { loadAppConfig } from "../config";
import { t } from "../i18n";
import { UPLOAD_PART_BYTES } from "../uploads/config";
import {
  completionSchema,
  projectSchema,
  projectsEnabled,
  type ProjectView,
} from "./contracts";
import {
  completionBody,
  projectJson,
  projectError,
  ProjectRequestError,
} from "./http";

export interface ProjectsEnvironment {
  DB: AuthDatabase;
  AUTH_SECRET: string;
}
const active =
  "EXISTS(SELECT 1 FROM AuthSession WHERE user_id=?1 AND token_hash=?2 AND expires_at>?3) AND NOT EXISTS(SELECT 1 FROM AccountDeletion WHERE user_id=?1)";
const projection = `SELECT p.id,p.title,p.created_at,w.updated_at,w.state,w.measured_size,w.metadata_json,w.failure_reason,u.file_name FROM Project p JOIN ProjectUpload w ON w.project_id=p.id AND w.user_id=p.user_id JOIN UploadSession u ON u.id=w.upload_id AND u.user_id=w.user_id`;
interface ViewRow {
  id: string;
  title: string;
  created_at: number;
  updated_at: number;
  state: string;
  measured_size: number | null;
  metadata_json: string | null;
  failure_reason: string | null;
  file_name: string;
}
function view(row: ViewRow): ProjectView {
  const meta = row.metadata_json
    ? z
        .object({ durationMs: z.number().int().positive() })
        .safeParse(JSON.parse(row.metadata_json))
    : null;
  return projectSchema.parse({
    id: row.id,
    title: row.title,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    state:
      row.state === "ready"
        ? "checked"
        : row.state === "committing"
          ? "checking"
          : row.state,
    fileName: row.file_name,
    sizeBytes: row.measured_size,
    durationMs: meta?.success ? meta.data.durationMs : null,
    reason: row.failure_reason,
  });
}
async function rate(
  request: Request,
  env: ProjectsEnvironment,
  owner: string,
  clock: () => number,
) {
  const config = loadAppConfig(env);
  const network =
    request.headers.get("CF-Connecting-IP") ??
    (config.environment === "development" ? "local" : null);
  if (!network) throw new ProjectRequestError(503);
  for (const [scope, subject, limit] of [
    ["projects-user", owner, 120],
    ["projects-network", network, 300],
  ] as const) {
    const wait = await takeRateLimit(
      env.DB,
      env.AUTH_SECRET,
      scope,
      subject,
      limit,
      60000,
      clock(),
    );
    if (wait)
      return projectJson({ error: t("projectRate") }, 429, {
        "Retry-After": String(wait),
      });
  }
  return null;
}
function decodeCursor(value: string) {
  try {
    return atob(value);
  } catch {
    throw new ProjectRequestError(400);
  }
}
export async function handleProjects(
  request: Request,
  env: ProjectsEnvironment,
  projectId?: string,
  clock: () => number = Date.now,
) {
  try {
    if (!projectsEnabled(env)) throw new ProjectRequestError(503);
    if (request.method !== "GET") return projectJson({}, 405, { Allow: "GET" });
    const principal = await authorize(request, env, clock);
    const limited = await rate(request, env, principal.id, clock);
    if (limited) return limited;
    const scope = () => {
      const c = authorizationContext(principal, false, env.DB);
      return [c.userId, c.sessionHash, c.now] as const;
    };
    if (projectId) {
      const id = z.uuid().parse(projectId);
      const row = await env.DB.prepare(
        `${projection} WHERE p.user_id=?1 AND p.id=?4 AND ${active}`,
      )
        .bind(...scope(), id)
        .first<ViewRow>();
      if (!row) throw new AuthorizationError(404);
      return projectJson({ project: view(row) });
    }
    const url = new URL(request.url);
    const query = z
      .string()
      .max(200)
      .parse(url.searchParams.get("q") ?? "")
      .trim();
    const search = `%${query.replace(/[\\%_]/g, "\\$&")}%`;
    const cursor = url.searchParams.get("before");
    let beforeTime = Number.MAX_SAFE_INTEGER,
      beforeId = "ffffffff-ffff-ffff-ffff-ffffffffffff";
    if (cursor) {
      z.string().max(300).parse(cursor);
      const parsed = z
        .object({ time: z.number().int().nonnegative(), id: z.uuid() })
        .strict()
        .parse(JSON.parse(decodeCursor(cursor)));
      beforeTime = parsed.time;
      beforeId = parsed.id;
    }
    const rows = await env.DB.prepare(
      `${projection} WHERE p.user_id=?1 AND (p.created_at<?4 OR (p.created_at=?4 AND p.id<?5)) AND p.title LIKE ?6 ESCAPE '\\' AND ${active} ORDER BY p.created_at DESC,p.id DESC LIMIT 51`,
    )
      .bind(...scope(), beforeTime, beforeId, search)
      .all<ViewRow>();
    const items = rows.results.slice(0, 50),
      last = items.at(-1);
    return projectJson({
      projects: items.map(view),
      nextCursor:
        rows.results.length > 50 && last
          ? btoa(JSON.stringify({ time: last.created_at, id: last.id }))
          : null,
    });
  } catch (error) {
    return projectError(error);
  }
}
export async function handleProjectCompletion(
  request: Request,
  env: ProjectsEnvironment,
  clock: () => number = Date.now,
) {
  try {
    if (!projectsEnabled(env)) throw new ProjectRequestError(503);
    if (request.method !== "POST")
      return projectJson({}, 405, { Allow: "POST" });
    const app = loadAppConfig(env);
    if (request.headers.get("origin") !== app.appUrl)
      throw new AuthorizationError(403);
    const principal = await authorize(request, env, clock),
      limited = await rate(request, env, principal.id, clock);
    if (limited) return limited;
    const input = completionSchema.parse(await completionBody(request));
    const scope = () => {
      const c = authorizationContext(principal, true, env.DB);
      return [c.userId, c.sessionHash, c.now] as const;
    };
    const upload = await env.DB.prepare(
      `SELECT id,object_key,file_name,size_bytes,status,upload_id,expires_at FROM UploadSession WHERE user_id=?1 AND request_id=?4 AND ${active}`,
    )
      .bind(...scope(), input.requestId)
      .first<{
        id: string;
        object_key: string;
        file_name: string;
        size_bytes: number;
        status: string;
        upload_id: string | null;
        expires_at: number;
      }>();
    if (!upload) throw new AuthorizationError(404);
    validateProjectObjectKey(principal, upload.id, upload.object_key, true);
    if (
      input.parts.length !== Math.ceil(upload.size_bytes / UPLOAD_PART_BYTES) ||
      input.parts.some((p, i) => p.partNumber !== i + 1)
    )
      throw new ProjectRequestError(400, "uploadConflict");
    const parts = JSON.stringify(input.parts),
      digest = await crypto.subtle.digest(
        "SHA-256",
        new TextEncoder().encode(parts),
      ),
      hash = Array.from(new Uint8Array(digest), (v) =>
        v.toString(16).padStart(2, "0"),
      ).join("");
    const existing = () =>
      env.DB.prepare(
        `SELECT project_id,parts_hash FROM ProjectUpload WHERE user_id=?1 AND upload_id=?4 AND ${active}`,
      )
        .bind(...scope(), upload.id)
        .first<{ project_id: string; parts_hash: string }>();
    let saved = await existing();
    if (!saved) {
      if (
        upload.status !== "ready" ||
        !upload.upload_id ||
        upload.expires_at <= clock()
      )
        throw new ProjectRequestError(409, "projectSaving");
      const title =
        upload.file_name.replace(/\.(mp4|mov)$/i, "").trim() ||
        t("projectUntitled");
      await env.DB.batch([
        env.DB.prepare(
          `INSERT INTO Project(id,user_id,title,created_at) SELECT ?4,?1,?5,?3 WHERE ${active} AND EXISTS(SELECT 1 FROM UploadSession WHERE user_id=?1 AND id=?4 AND status='ready' AND expires_at>?3) ON CONFLICT(id) DO NOTHING`,
        ).bind(...scope(), upload.id, title),
        env.DB.prepare(
          `INSERT INTO ProjectUpload(project_id,user_id,upload_id,parts_json,parts_hash,state,updated_at) SELECT ?4,?1,?4,?5,?6,'waiting',?3 WHERE ${active} AND EXISTS(SELECT 1 FROM UploadSession WHERE user_id=?1 AND id=?4 AND status='ready' AND expires_at>?3) AND EXISTS(SELECT 1 FROM Project WHERE id=?4 AND user_id=?1) ON CONFLICT(upload_id) DO NOTHING`,
        ).bind(...scope(), upload.id, parts, hash),
        env.DB.prepare(
          `UPDATE UploadSession SET status='uncertain',lease_until=0 WHERE user_id=?1 AND id=?4 AND status='ready' AND ${active} AND EXISTS(SELECT 1 FROM ProjectUpload WHERE user_id=?1 AND upload_id=?4 AND parts_hash=?5)`,
        ).bind(...scope(), upload.id, hash),
      ]);
      saved = await existing();
    }
    if (!saved) throw new AuthorizationError(401);
    if (saved.parts_hash !== hash)
      throw new ProjectRequestError(409, "uploadConflict");
    return projectJson({ projectId: saved.project_id }, 202);
  } catch (error) {
    return projectError(error);
  }
}

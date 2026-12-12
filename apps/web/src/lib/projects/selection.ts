import { z } from "zod";
import { PLATFORM_PRESET_VERSION } from "@clipverti/shared/presets/platforms";
import {
  EMPTY_PROJECT_SELECTION,
  projectSelectionSchema,
  selectionReplySchema,
  selectionWriteSchema,
} from "@clipverti/shared/presets/selection";
import {
  authorize,
  authorizationContext,
  AuthorizationError,
} from "../auth/authorize";
import { takeRateLimit } from "../auth/rate-limit";
import { loadAppConfig } from "../config";
import { t } from "../i18n";
import { projectsEnabled } from "./contracts";
import type { ProjectsEnvironment } from "./handler";
import { completionBody, projectJson, ProjectRequestError } from "./http";
const active =
  "EXISTS(SELECT 1 FROM AuthSession WHERE user_id=?1 AND token_hash=?2 AND expires_at>?3) AND NOT EXISTS(SELECT 1 FROM AccountDeletion WHERE user_id=?1)";
const ready =
  "EXISTS(SELECT 1 FROM Project p JOIN ProjectUpload w ON w.project_id=p.id AND w.user_id=p.user_id WHERE p.id=?4 AND p.user_id=?1 AND p.status='ready' AND w.state='ready')";
interface SelectionRow {
  selection_json: string;
  preset_version: string;
  revision: number;
}
const reply = (row: SelectionRow | null) =>
  selectionReplySchema.parse(
    row
      ? {
          selection: projectSelectionSchema.parse(
            JSON.parse(row.selection_json),
          ),
          presetVersion: row.preset_version,
          revision: row.revision,
        }
      : {
          selection: EMPTY_PROJECT_SELECTION,
          presetVersion: PLATFORM_PRESET_VERSION,
          revision: 0,
        },
  );
export async function handleProjectSelection(
  request: Request,
  env: ProjectsEnvironment,
  id: unknown,
  clock: () => number = Date.now,
) {
  try {
    if (!projectsEnabled(env))
      return projectJson({ error: t("platformSettingsUnavailable") }, 503);
    if (request.method !== "GET" && request.method !== "PUT")
      return projectJson({}, 405, { Allow: "GET, PUT" });
    const write = request.method === "PUT",
      app = loadAppConfig(env);
    if (write && request.headers.get("origin") !== app.appUrl)
      throw new AuthorizationError(403);
    const principal = await authorize(request, env, clock),
      projectId = z.uuid().parse(id);
    const scope = () => {
      const c = authorizationContext(principal, write, env.DB);
      return [c.userId, c.sessionHash, c.now, projectId] as const;
    };
    const network =
      request.headers.get("CF-Connecting-IP") ??
      (app.environment === "development" ? "local" : null);
    if (!network)
      return projectJson({ error: t("platformSettingsUnavailable") }, 503);
    for (const [name, subject, limit] of [
      ["project-settings-user", principal.id, 120],
      ["project-settings-network", network, 300],
    ] as const) {
      const wait = await takeRateLimit(
        env.DB,
        env.AUTH_SECRET,
        name,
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
    const project = await env.DB.prepare(
      `SELECT p.status,w.state FROM Project p JOIN ProjectUpload w ON w.project_id=p.id AND w.user_id=p.user_id WHERE p.user_id=?1 AND p.id=?4 AND ${active}`,
    )
      .bind(...scope())
      .first<{ status: string; state: string }>();
    if (!project) throw new AuthorizationError(404);
    if (project.status !== "ready" || project.state !== "ready")
      return projectJson({ error: t("platformVideoNotReady") }, 409);
    if (!write) {
      const row = await env.DB.prepare(
        `SELECT selection_json,preset_version,revision FROM ProjectSelection WHERE user_id=?1 AND project_id=?4 AND ${active} AND ${ready}`,
      )
        .bind(...scope())
        .first<SelectionRow>();
      await authorize(request, env, clock);
      return projectJson(reply(row));
    }
    const input = selectionWriteSchema.parse(await completionBody(request));
    const row = await env.DB.prepare(
      `INSERT INTO ProjectSelection(project_id,user_id,selection_json,preset_version,revision,updated_at) SELECT ?4,?1,?5,?6,1,?3 WHERE ${active} AND ${ready} AND (?7=0 OR EXISTS(SELECT 1 FROM ProjectSelection WHERE user_id=?1 AND project_id=?4 AND revision=?7)) ON CONFLICT(project_id) DO UPDATE SET selection_json=excluded.selection_json,preset_version=excluded.preset_version,revision=ProjectSelection.revision+1,updated_at=excluded.updated_at WHERE ProjectSelection.user_id=?1 AND ProjectSelection.revision=?7 AND ${active} AND ${ready} RETURNING selection_json,preset_version,revision`,
    )
      .bind(
        ...scope(),
        JSON.stringify(input.selection),
        input.presetVersion,
        input.revision,
      )
      .first<SelectionRow>();
    if (!row) {
      await authorize(request, env, clock);
      return projectJson({ error: t("platformSettingsConflict") }, 409);
    }
    await authorize(request, env, clock);
    return projectJson(reply(row));
  } catch (error) {
    if (error instanceof AuthorizationError)
      return projectJson({ error: error.message }, error.status);
    if (error instanceof ProjectRequestError)
      return projectJson({ error: t("platformSettingsInvalid") }, error.status);
    if (error instanceof z.ZodError || error instanceof SyntaxError)
      return projectJson({ error: t("platformSettingsInvalid") }, 400);
    return projectJson({ error: t("platformSettingsUnavailable") }, 503);
  }
}

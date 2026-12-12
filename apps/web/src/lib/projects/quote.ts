import { z } from "zod";
import { probeMetadataSchema } from "@clipverti/shared/media-probe";
import {
  CREDIT_POLICY,
  creditComparison,
  creditQuoteSchema,
  sourceDurationSchema,
} from "@clipverti/shared/credits";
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
import { projectJson } from "./http";
const active =
  "EXISTS(SELECT 1 FROM AuthSession WHERE user_id=?1 AND token_hash=?2 AND expires_at>?3) AND NOT EXISTS(SELECT 1 FROM AccountDeletion WHERE user_id=?1)";
interface Row {
  status: string;
  state: string;
  upload_status: string;
  duration_ms: number | null;
  metadata_json: string | null;
  balance: number;
}
/** Read-only snapshot. It reserves nothing and is never authority to start a job. */
export async function handleProjectQuote(
  request: Request,
  env: ProjectsEnvironment,
  projectId: unknown,
  clock: () => number = Date.now,
) {
  try {
    if (!projectsEnabled(env))
      return projectJson({ error: t("quoteUnavailable") }, 503);
    if (request.method !== "GET") return projectJson({}, 405, { Allow: "GET" });
    const principal = await authorize(request, env, clock),
      id = z.uuid().parse(projectId),
      app = loadAppConfig(env);
    const network =
      request.headers.get("CF-Connecting-IP") ??
      (app.environment === "development" ? "local" : null);
    if (!network) return projectJson({ error: t("quoteUnavailable") }, 503);
    for (const [name, subject, limit] of [
      ["project-quote-user", principal.id, 120],
      ["project-quote-network", network, 300],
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
        return projectJson({ error: t("quoteRate") }, 429, {
          "Retry-After": String(wait),
        });
    }
    const c = authorizationContext(principal, false, env.DB);
    const row = await env.DB.prepare(
      `SELECT p.status,p.duration_ms,w.state,w.metadata_json,u.status AS upload_status,COALESCE((SELECT SUM(l.amount) FROM CreditLedger l WHERE l.user_id=p.user_id),0) AS balance FROM Project p JOIN ProjectUpload w ON w.project_id=p.id AND w.user_id=p.user_id JOIN UploadSession u ON u.id=w.upload_id AND u.user_id=w.user_id WHERE p.user_id=?1 AND p.id=?4 AND ${active}`,
    )
      .bind(c.userId, c.sessionHash, c.now, id)
      .first<Row>();
    if (!row) throw new AuthorizationError(404);
    if (
      row.status !== "ready" ||
      row.state !== "ready" ||
      row.upload_status !== "complete"
    )
      return projectJson({ error: t("platformVideoNotReady") }, 409);
    const duration = sourceDurationSchema.parse(row.duration_ms),
      metadata = probeMetadataSchema.parse(
        JSON.parse(row.metadata_json ?? "null"),
      );
    if (metadata.durationMs !== duration)
      throw Error("Source evidence mismatch");
    const result = creditQuoteSchema.parse({
      ownerId: principal.id,
      projectId: id,
      sourceDurationMs: duration,
      ...creditComparison(duration, row.balance),
      quotedAt: clock(),
      policyVersion: CREDIT_POLICY.version,
    });
    await authorize(request, env, clock);
    return projectJson(result);
  } catch (error) {
    if (error instanceof AuthorizationError)
      return projectJson({ error: error.message }, error.status);
    if (error instanceof z.ZodError && !z.uuid().safeParse(projectId).success)
      return projectJson({ error: t("quoteUnavailable") }, 400);
    return projectJson({ error: t("quoteUnavailable") }, 503);
  }
}

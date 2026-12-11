import { z } from "zod";
import { loadAppConfig } from "../config";
import { t } from "../i18n/en";
import type { AuthDatabase } from "./database";
import {
  clearGoogleCookie,
  GoogleFlowError,
  googleConfig,
  googleService,
} from "./google";
import { googleDiagnosticStore } from "./google-diagnostic";
import { readAuthBody } from "./handler";
import { RateLimitError } from "./otp";
import { findSession, sessionCookie } from "./session";

export interface GoogleEnvironment {
  DB: AuthDatabase;
  AUTH_SECRET: string;
}
export type GoogleAction = "start" | "callback" | "status";
const startSchema = z.object({ intent: z.enum(["signin", "link"]) });
function json(body: unknown, status = 200, extra: Record<string, string> = {}) {
  return Response.json(body, {
    status,
    headers: { "Cache-Control": "no-store", ...extra },
  });
}
export async function handleGoogle(
  action: GoogleAction,
  request: Request,
  env: GoogleEnvironment,
): Promise<Response> {
  let appUrl: string | undefined;
  const diagnostics = googleDiagnosticStore(env, env.DB);
  try {
    const config = loadAppConfig(env);
    appUrl = config.appUrl;
    const credentials = googleConfig(env);
    if (!env.DB || !env.AUTH_SECRET || env.AUTH_SECRET.length < 32)
      throw Error("Auth configuration required");
    const method = action === "start" ? "POST" : "GET";
    if (request.method !== method) return json({}, 405, { Allow: method });
    if (action === "status") {
      const user = await findSession(
        env.DB,
        env.AUTH_SECRET,
        request.headers.get("cookie"),
      );
      if (!user) return json({ linked: false }, 401);
      const row = await env.DB.prepare(
        "SELECT 1 AS linked FROM GoogleIdentity WHERE user_id=?1",
      )
        .bind(user.id)
        .first<{ linked: number }>();
      return json({ linked: !!row });
    }
    const service = googleService({
      db: env.DB,
      secret: env.AUTH_SECRET,
      ...credentials,
      diagnostic: diagnostics.diagnostic,
      appUrl,
    });
    if (action === "start") {
      if (request.headers.get("origin") !== appUrl)
        return json({ error: t("authOrigin") }, 403);
      const network =
        request.headers.get("CF-Connecting-IP") ??
        (config.environment === "development" ? "local" : null);
      if (!network) throw Error("Network identity unavailable");
      const input = startSchema.parse(await readAuthBody(request));
      const result = await service.start(
        input.intent,
        network,
        request.headers.get("cookie"),
      );
      return json({ authorizationUrl: result.authorizationUrl }, 200, {
        "Set-Cookie": result.cookie,
      });
    }
    const result = await service.callback(
      new URL(request.url).searchParams,
      request.headers.get("cookie"),
    );
    const headers = new Headers({
      Location: appUrl + "/login" + (result.linked ? "?google=connected" : ""),
      "Cache-Control": "no-store",
    });
    headers.append("Set-Cookie", clearGoogleCookie());
    headers.append("Set-Cookie", sessionCookie(result.token));
    return new Response(null, { status: 303, headers });
  } catch (error) {
    if (action === "callback" && appUrl) {
      diagnostics.diagnostic({ stage: "callback", category: "failed" });
      const reason = error instanceof GoogleFlowError ? error.reason : "failed";
      return new Response(null, {
        status: 303,
        headers: {
          Location: appUrl + "/login?google=" + reason,
          "Cache-Control": "no-store",
          "Set-Cookie": clearGoogleCookie(),
        },
      });
    }
    if (error instanceof RateLimitError)
      return json({ error: t("authRate") }, 429, {
        "Retry-After": String(error.retryAfter),
      });
    if (error instanceof z.ZodError || error instanceof SyntaxError)
      return json({ error: t("authInput") }, 400);
    return json({ error: t("googleUnavailable") }, 503);
  } finally {
    await diagnostics.flush();
  }
}

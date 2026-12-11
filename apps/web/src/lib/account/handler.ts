import { z } from "zod";
import { readAuthBody } from "../auth/handler";
import { takeRateLimit } from "../auth/rate-limit";
import { clearSessionCookie } from "../auth/session";
import { loadAppConfig } from "../config";
import { t } from "../i18n/en";
import {
  AccountAccessError,
  type AccountEnvironment,
  accountDeletionService,
} from "./deletion";

const confirmation = z.object({ confirmation: z.literal("DELETE") }).strict();
const enabled = z.object({ ACCOUNT_DELETION_ENABLED: z.literal("true") });
export function deletionEnabled(env: unknown) {
  return enabled.safeParse(env).success;
}
function json(body: unknown, status = 200, extra: Record<string, string> = {}) {
  return Response.json(body, {
    status,
    headers: { "Cache-Control": "no-store", ...extra },
  });
}
export async function handleAccount(
  request: Request,
  env: AccountEnvironment,
): Promise<Response> {
  try {
    const config = loadAppConfig(env);
    if (
      !deletionEnabled(env) ||
      !env.DB ||
      !env.MEDIA ||
      env.AUTH_SECRET.length < 32
    )
      return json({ error: t("accountUnavailable") }, 503);
    if (request.method !== "GET" && request.method !== "DELETE")
      return json({}, 405, { Allow: "GET, DELETE" });
    if (request.method === "DELETE") {
      if (request.headers.get("origin") !== config.appUrl)
        return json({ error: t("authOrigin") }, 403);
      confirmation.parse(await readAuthBody(request));
      const network =
        request.headers.get("CF-Connecting-IP") ??
        (config.environment === "development" ? "local" : null);
      if (!network) return json({ error: t("accountUnavailable") }, 503);
      const wait = await takeRateLimit(
        env.DB,
        env.AUTH_SECRET,
        "account-delete-network",
        network,
        90,
        60_000,
        Date.now(),
      );
      if (wait)
        return json({ error: t("authRate") }, 429, {
          "Retry-After": String(wait),
        });
    }
    const service = accountDeletionService(env);
    const result =
      request.method === "GET"
        ? await service.status(request.headers.get("cookie"))
        : await service.remove(request.headers.get("cookie"));
    const { cookie, ...body } = result;
    const response = json(
      body,
      request.method === "DELETE" && body.state === "deleting" ? 202 : 200,
    );
    if (cookie) response.headers.append("Set-Cookie", cookie);
    if (body.state === "complete")
      response.headers.append("Set-Cookie", clearSessionCookie());
    return response;
  } catch (error) {
    if (error instanceof AccountAccessError)
      return json(
        {
          error: t(error.status === 401 ? "authRequired" : "accountInProgress"),
        },
        error.status,
      );
    if (error instanceof z.ZodError || error instanceof SyntaxError)
      return json({ error: t("accountConfirmInvalid") }, 400);
    return json({ error: t("accountUnavailable") }, 503);
  }
}

import { z } from "zod";
import { loadAppConfig } from "../config";
import { t } from "../i18n/en";
import type { AuthDatabase } from "./database";
import { resendSender } from "./email";
import {
  createOtpService,
  emailSchema,
  RateLimitError,
  verifySchema,
} from "./otp";
import {
  clearSessionCookie,
  findSession,
  revokeSession,
  sessionCookie,
} from "./session";

export interface AuthEnvironment {
  DB: AuthDatabase;
  AUTH_SECRET: string;
  RESEND_API_KEY: string;
  APP_ENV: string;
}
export type AuthAction = "request" | "verify" | "session" | "logout";
const requestSchema = z.object({ email: emailSchema });
function response(
  body: unknown,
  status = 200,
  extra: Record<string, string> = {},
) {
  return Response.json(body, {
    status,
    headers: { "Cache-Control": "no-store", ...extra },
  });
}
export async function readAuthBody(request: Request): Promise<unknown> {
  if (
    request.headers.get("content-type")?.split(";")[0] !== "application/json"
  ) {
    throw new z.ZodError([]);
  }
  const reader = request.body?.getReader();
  if (!reader) throw new z.ZodError([]);
  let size = 0;
  const chunks: Uint8Array[] = [];
  while (true) {
    const next = await reader.read();
    if (next.done) break;
    size += next.value.length;
    if (size > 2048) {
      await reader.cancel();
      throw new z.ZodError([]);
    }
    chunks.push(next.value);
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.length;
  }
  return JSON.parse(new TextDecoder().decode(bytes)) as unknown;
}
export async function handleAuth(
  action: AuthAction,
  request: Request,
  env: AuthEnvironment,
): Promise<Response> {
  try {
    const config = loadAppConfig(env);
    if (!env.DB || !env.AUTH_SECRET || env.AUTH_SECRET.length < 32)
      throw new Error("Auth configuration required");
    const expectedMethod = action === "session" ? "GET" : "POST";
    if (request.method !== expectedMethod)
      return response({}, 405, { Allow: expectedMethod });
    if (
      action !== "session" &&
      request.headers.get("origin") !== config.appUrl
    ) {
      return response({ error: t("authOrigin") }, 403);
    }
    if (action === "session") {
      const user = await findSession(
        env.DB,
        env.AUTH_SECRET,
        request.headers.get("cookie"),
      );
      return response({ user }, user ? 200 : 401);
    }
    if (action === "logout") {
      await revokeSession(
        env.DB,
        env.AUTH_SECRET,
        request.headers.get("cookie"),
      );
      return response({ ok: true }, 200, {
        "Set-Cookie": clearSessionCookie(),
      });
    }
    // Cloudflare overwrites this header on hosted requests. Never trust X-Forwarded-For.
    const network =
      request.headers.get("CF-Connecting-IP") ??
      (config.environment === "development" ? "local" : null);
    if (!network) throw new Error("Network identity unavailable");
    const service = createOtpService({
      db: env.DB,
      secret: env.AUTH_SECRET,
      sendCode: resendSender(env.RESEND_API_KEY, config.emailFrom),
    });
    if (action === "request") {
      const input = requestSchema.parse(await readAuthBody(request));
      const challenge = await service.request(input.email, network);
      return response({ message: t("authSent"), challenge });
    }
    const input = verifySchema.parse(await readAuthBody(request));
    const result = await service.verify(input.challenge, input.code, network);
    if (!result) return response({ error: t("authInvalid") }, 400);
    // No caller-supplied redirect or session token is accepted.
    return response({ ok: true }, 200, {
      "Set-Cookie": sessionCookie(result.token),
    });
  } catch (error) {
    if (error instanceof RateLimitError)
      return response({ error: t("authRate") }, 429, {
        "Retry-After": String(error.retryAfter),
      });
    if (error instanceof z.ZodError || error instanceof SyntaxError)
      return response({ error: t("authInput") }, 400);
    return response({ error: t("authUnavailable") }, 503);
  }
}

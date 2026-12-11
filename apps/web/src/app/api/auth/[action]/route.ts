import { getCloudflareContext } from "@opennextjs/cloudflare";
import {
  type AuthAction,
  type AuthEnvironment,
  handleAuth,
} from "../../../../lib/auth/handler";
import { t } from "../../../../lib/i18n/en";
export const dynamic = "force-dynamic";
async function dispatch(
  request: Request,
  context: { params: Promise<{ action: string }> },
) {
  const { action } = await context.params;
  if (!["request", "verify", "session", "logout"].includes(action)) {
    return new Response(null, {
      status: 404,
      headers: { "Cache-Control": "no-store" },
    });
  }
  try {
    const { env } = await getCloudflareContext({ async: true });
    // Runtime bindings are validated by the handler; framework types precede typegen.
    return await handleAuth(
      action as AuthAction,
      request,
      env as unknown as AuthEnvironment,
    );
  } catch {
    return Response.json(
      { error: t("authUnavailable") },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}
export const GET = dispatch;
export const POST = dispatch;

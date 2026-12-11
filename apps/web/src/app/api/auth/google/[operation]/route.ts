import { getCloudflareContext } from "@opennextjs/cloudflare";
import {
  type GoogleAction,
  type GoogleEnvironment,
  handleGoogle,
} from "../../../../../lib/auth/google-handler";
import { t } from "../../../../../lib/i18n/en";
export const dynamic = "force-dynamic";
async function dispatch(
  request: Request,
  context: { params: Promise<{ operation: string }> },
) {
  const { operation } = await context.params;
  if (!["start", "callback", "status"].includes(operation))
    return new Response(null, {
      status: 404,
      headers: { "Cache-Control": "no-store" },
    });
  try {
    const { env } = await getCloudflareContext({ async: true });
    return await handleGoogle(
      operation as GoogleAction,
      request,
      env as unknown as GoogleEnvironment,
    );
  } catch {
    return Response.json(
      { error: t("googleUnavailable") },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}
export const GET = dispatch;
export const POST = dispatch;

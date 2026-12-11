import { getCloudflareContext } from "@opennextjs/cloudflare";
import type { AccountEnvironment } from "../../../lib/account/deletion";
import { handleAccount } from "../../../lib/account/handler";
import { t } from "../../../lib/i18n/en";
export const dynamic = "force-dynamic";
async function dispatch(request: Request) {
  try {
    const { env } = await getCloudflareContext({ async: true });
    return await handleAccount(request, env as unknown as AccountEnvironment);
  } catch {
    return Response.json(
      { error: t("accountUnavailable") },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}
export const GET = dispatch;
export const DELETE = dispatch;

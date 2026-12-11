import { getCloudflareContext } from "@opennextjs/cloudflare";
import { loadAppConfig } from "../../../lib/config";
import { t } from "../../../lib/i18n";

export const dynamic = "force-dynamic";

/** Checks this runtime's configuration, not database or processing availability. */
export async function GET(): Promise<Response> {
  try {
    const { env } = await getCloudflareContext({ async: true });
    loadAppConfig(env);
    return Response.json(
      { service: "clipverti-web", configuration: "valid" },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return Response.json(
      { error: t("serviceUnavailable") },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}

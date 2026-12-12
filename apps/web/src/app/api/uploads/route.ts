import { getCloudflareContext } from "@opennextjs/cloudflare";
import { t } from "../../../lib/i18n";
import {
  handleUploadStart,
  type UploadEnvironment,
} from "../../../lib/uploads/handler";
export const dynamic = "force-dynamic";
export async function POST(request: Request) {
  try {
    const { env } = await getCloudflareContext({ async: true });
    return await handleUploadStart(
      request,
      env as unknown as UploadEnvironment,
    );
  } catch {
    return Response.json(
      { error: t("uploadUnavailable") },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}

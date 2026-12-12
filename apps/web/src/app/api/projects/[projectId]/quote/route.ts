import { getCloudflareContext } from "@opennextjs/cloudflare";
import { handleProjectQuote } from "../../../../../lib/projects/quote";
import type { ProjectsEnvironment } from "../../../../../lib/projects/handler";
import { projectJson } from "../../../../../lib/projects/http";
import { t } from "../../../../../lib/i18n";
export const dynamic = "force-dynamic";
export async function GET(
  request: Request,
  context: { params: Promise<{ projectId: string }> },
) {
  try {
    const { env } = await getCloudflareContext({ async: true });
    return await handleProjectQuote(
      request,
      env as unknown as ProjectsEnvironment,
      (await context.params).projectId,
    );
  } catch {
    return projectJson({ error: t("quoteUnavailable") }, 503);
  }
}

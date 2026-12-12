import { getCloudflareContext } from "@opennextjs/cloudflare";
import { handleProjectSelection } from "../../../../../lib/projects/selection";
import type { ProjectsEnvironment } from "../../../../../lib/projects/handler";
import { projectJson } from "../../../../../lib/projects/http";
import { t } from "../../../../../lib/i18n";
export const dynamic = "force-dynamic";
async function handle(
  request: Request,
  context: { params: Promise<{ projectId: string }> },
) {
  try {
    const { env } = await getCloudflareContext({ async: true });
    return await handleProjectSelection(
      request,
      env as unknown as ProjectsEnvironment,
      (await context.params).projectId,
    );
  } catch {
    return projectJson({ error: t("platformSettingsUnavailable") }, 503);
  }
}
export const GET = handle;
export const PUT = handle;

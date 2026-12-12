import { getCloudflareContext } from "@opennextjs/cloudflare";
import {
  handleProjects,
  type ProjectsEnvironment,
} from "../../../../lib/projects/handler";
import { projectError } from "../../../../lib/projects/http";
export const dynamic = "force-dynamic";
export async function GET(
  request: Request,
  context: { params: Promise<{ projectId: string }> },
) {
  try {
    const { env } = await getCloudflareContext({ async: true });
    return await handleProjects(
      request,
      env as unknown as ProjectsEnvironment,
      (await context.params).projectId,
    );
  } catch (error) {
    return projectError(error);
  }
}

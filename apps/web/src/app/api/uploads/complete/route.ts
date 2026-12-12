import { getCloudflareContext } from "@opennextjs/cloudflare";
import {
  handleProjectCompletion,
  type ProjectsEnvironment,
} from "../../../../lib/projects/handler";
import { projectError } from "../../../../lib/projects/http";
export const dynamic = "force-dynamic";
export async function POST(request: Request) {
  try {
    const { env } = await getCloudflareContext({ async: true });
    return await handleProjectCompletion(
      request,
      env as unknown as ProjectsEnvironment,
    );
  } catch (error) {
    return projectError(error);
  }
}

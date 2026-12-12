import { getCloudflareContext } from "@opennextjs/cloudflare";
import {
  handleProjects,
  type ProjectsEnvironment,
} from "../../../lib/projects/handler";
import { projectError } from "../../../lib/projects/http";
export const dynamic = "force-dynamic";
export async function GET(request: Request) {
  try {
    const { env } = await getCloudflareContext({ async: true });
    return await handleProjects(request, env as unknown as ProjectsEnvironment);
  } catch (error) {
    return projectError(error);
  }
}

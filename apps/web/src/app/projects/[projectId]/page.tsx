import { getCloudflareContext } from "@opennextjs/cloudflare";
import { WorkspaceFrame } from "../../../components/projects/WorkspaceFrame";
import { ProjectDetail } from "../../../components/projects/ProjectDetail";
import { loadAppConfig } from "../../../lib/config";
export const dynamic = "force-dynamic";
export default async function ProjectPage({
  params,
}: {
  params: Promise<{ projectId: string }>;
}) {
  const { env } = await getCloudflareContext({ async: true });
  const config = loadAppConfig(env),
    { projectId } = await params;
  return (
    <WorkspaceFrame active="projects">
      <ProjectDetail projectId={projectId} supportEmail={config.supportEmail} />
    </WorkspaceFrame>
  );
}

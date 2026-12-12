import { WorkspaceFrame } from "../../../../components/projects/WorkspaceFrame";
import { ProjectPlatforms } from "../../../../components/projects/ProjectPlatforms";
export const dynamic = "force-dynamic";
export default async function PlatformsPage({
  params,
}: {
  params: Promise<{ projectId: string }>;
}) {
  const { projectId } = await params;
  return (
    <WorkspaceFrame active="new" creditProjectId={projectId}>
      <ProjectPlatforms projectId={projectId} />
    </WorkspaceFrame>
  );
}

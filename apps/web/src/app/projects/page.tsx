import { WorkspaceFrame } from "../../components/projects/WorkspaceFrame";
import { ProjectsList } from "../../components/projects/ProjectsList";
export const dynamic = "force-dynamic";
export default function ProjectsPage() {
  return (
    <WorkspaceFrame active="projects">
      <ProjectsList />
    </WorkspaceFrame>
  );
}

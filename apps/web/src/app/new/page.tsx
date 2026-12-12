import { getCloudflareContext } from "@opennextjs/cloudflare";
import { WorkspaceFrame } from "../../components/projects/WorkspaceFrame";
import { VideoUpload } from "../../components/uploads/VideoUpload";
import { StepIndicator } from "../../components/shared/StepIndicator";
import { projectUploadConfig } from "../../lib/uploads/public-config";
import { t } from "../../lib/i18n";
export const dynamic = "force-dynamic";
export default async function NewPage() {
  const { env } = await getCloudflareContext({ async: true });
  return (
    <WorkspaceFrame active="new">
      <StepIndicator current={1} />
      <div className="project-heading">
        <h1>{t("projectUploadTitle")}</h1>
        <p>{t("projectUploadSubtitle")}</p>
      </div>
      <VideoUpload config={projectUploadConfig(env)} />
    </WorkspaceFrame>
  );
}

"use client";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { FileVideo, Pause, Trash2 } from "lucide-react";
import { t } from "../../lib/i18n";
import { UploadController } from "../../lib/uploads/controller";
import type { PublicUploadConfig } from "../../lib/uploads/public-config";
import { holdUploadScreen } from "../../lib/uploads/wake-lock";
import { Alert, AlertDescription } from "../ui/alert";
import { Button } from "../ui/button";
import { Card, CardContent } from "../ui/card";
import { Progress } from "../ui/progress";
import { UploadDropzone } from "./UploadDropzone";
import { UploadPicker } from "./UploadPicker";

function ConnectedUpload({
  controller,
  completeProjects = false,
}: {
  controller: UploadController;
  completeProjects?: boolean;
}) {
  const view = useSyncExternalStore(
    controller.subscribe,
    controller.snapshot,
    controller.snapshot,
  );
  const error = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (view.projectId) location.assign(`/projects/${view.projectId}`);
  }, [view.projectId]);
  useEffect(() => {
    if (view.error) error.current?.focus();
  }, [view.error]);
  useEffect(() => {
    if (!view.active && !view.saving) return;
    return holdUploadScreen(
      navigator.wakeLock
        ? () => navigator.wakeLock.request("screen")
        : undefined,
    );
  }, [view.active, view.saving]);
  useEffect(() => {
    if (!view.active && !view.saving) return;
    const exit = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", exit);
    return () => window.removeEventListener("beforeunload", exit);
  }, [view.active, view.saving]);
  const progress = view.progress;
  return (
    <div className="upload-source-stack">
      {view.error && (
        <Alert ref={error} tabIndex={-1} role="alert">
          <AlertDescription>{view.error}</AlertDescription>
        </Alert>
      )}
      {view.loading ? (
        <p role="status">{t("uploadRestoring")}</p>
      ) : view.records.length === 0 && !view.active && !view.saving ? (
        <UploadDropzone
          disabled={view.removing}
          onFiles={(files) => void controller.choose(files)}
        />
      ) : null}
      {view.active && (
        <Card>
          <CardContent className="upload-source-content">
            <FileVideo aria-hidden="true" />
            <h2>{view.fileName}</h2>
            <p role="status" aria-live="polite">
              {progress?.message ?? t("uploadInitializing")}
            </p>
            <Progress
              value={
                progress
                  ? Math.min(
                      100,
                      (100 *
                        (progress.confirmedBytes + progress.inFlightBytes)) /
                        progress.totalBytes,
                    )
                  : null
              }
              aria-label={t("uploadProgressLabel")}
              getValueLabel={() => t("uploadProgressLabel")}
            />
            <Alert>
              <AlertDescription>{t("uploadKeepOpen")}</AlertDescription>
            </Alert>
            <Button variant="outline" onClick={() => controller.pause()}>
              <Pause aria-hidden="true" />
              {t("uploadPauseAction")}
            </Button>
          </CardContent>
        </Card>
      )}
      {view.saving && (
        <Card>
          <CardContent className="upload-source-content">
            <p role="status">{t("projectSaving")}</p>
          </CardContent>
        </Card>
      )}
      {!view.active &&
        !view.saving &&
        view.records.map((record) => (
          <Card key={record.requestId}>
            <CardContent className="upload-source-content">
              <FileVideo aria-hidden="true" />
              <h2>{record.file.name}</h2>
              <p role="status">
                {record.state === "parts_uploaded"
                  ? t("uploadPartsTransferred")
                  : t("uploadResumeHint")}
              </p>
              <div className="upload-source-actions">
                {record.state === "parts_uploaded" && completeProjects && (
                  <Button
                    disabled={view.removing}
                    onClick={() => void controller.save(record.requestId)}
                  >
                    {t("projectSaveAction")}
                  </Button>
                )}
                {record.state !== "parts_uploaded" &&
                  (controller.canResume(record.requestId) ? (
                    <Button
                      disabled={view.removing}
                      onClick={() => void controller.resume(record.requestId)}
                    >
                      {t("uploadResumeAction")}
                    </Button>
                  ) : (
                    <UploadPicker
                      resuming
                      disabled={view.removing}
                      onFiles={(files) =>
                        void controller.choose(files, record.requestId)
                      }
                    />
                  ))}
                <Button
                  variant="outline"
                  disabled={view.removing}
                  onClick={() => void controller.remove(record.requestId)}
                >
                  <Trash2 aria-hidden="true" />
                  {view.removing
                    ? t("uploadRemoving")
                    : t("uploadRemoveAction")}
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
      {!view.loading && view.error && (
        <Button
          variant="outline"
          disabled={view.active || view.saving || view.removing}
          onClick={() => void controller.load()}
        >
          {t("shellRetry")}
        </Button>
      )}
    </div>
  );
}

export function VideoUpload({ config }: { config: PublicUploadConfig | null }) {
  const [controller, setController] = useState<UploadController | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!config) return;
    let instance: UploadController;
    try {
      instance = new UploadController({
        ...config,
        appOrigin: location.origin,
      });
    } catch {
      setFailed(true);
      return;
    }
    setController(instance);
    void instance.load();
    const prevent = (event: DragEvent) => {
      if (event.dataTransfer?.types.includes("Files")) event.preventDefault();
    };
    const exit = () => instance.pause();
    window.addEventListener("dragover", prevent);
    window.addEventListener("drop", prevent);
    window.addEventListener("pagehide", exit);
    return () => {
      instance.dispose();
      window.removeEventListener("dragover", prevent);
      window.removeEventListener("drop", prevent);
      window.removeEventListener("pagehide", exit);
    };
  }, [config]);
  if (!config || failed)
    return (
      <Alert role="alert">
        <AlertDescription>{t("uploadUnavailable")}</AlertDescription>
      </Alert>
    );
  return controller ? (
    <ConnectedUpload
      controller={controller}
      completeProjects={config.completeProjects ?? false}
    />
  ) : (
    <p role="status">{t("uploadRestoring")}</p>
  );
}

"use client";
import { useEffect, useState } from "react";
import { ArrowLeft, FileVideo, Check, Clock3, CircleAlert } from "lucide-react";
import { t, EN_LOCALE } from "../../lib/i18n";
import {
  projectReplySchema,
  type ProjectView,
} from "../../lib/projects/contracts";
import { readProjectJson, returnToSignIn } from "../../lib/projects/client";
import {
  projectStateLabel,
  projectFailureText,
  projectDuration,
  projectSize,
} from "../../lib/projects/presentation";
import { Button } from "../ui/button";
import { Card, CardContent } from "../ui/card";
import { Badge } from "../ui/badge";
import { Alert, AlertTitle, AlertDescription } from "../ui/alert";
import { Progress } from "../ui/progress";

export function ProjectDetail({
  projectId,
  supportEmail,
}: {
  projectId: string;
  supportEmail: string;
}) {
  const [data, setData] = useState<ProjectView | null>(null),
    [status, setStatus] = useState<"loading" | "ready" | "missing" | "failed">(
      "loading",
    ),
    [retry, setRetry] = useState(0);
  // biome-ignore lint/correctness/useExhaustiveDependencies: retry intentionally reruns this request after the user chooses Try again.
  useEffect(() => {
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    setStatus("loading");
    setData(null);
    const load = async () => {
      try {
        const response = await fetch(
          `/api/projects/${encodeURIComponent(projectId)}`,
          {
            credentials: "same-origin",
            cache: "no-store",
            signal: AbortSignal.any([
              controller.signal,
              AbortSignal.timeout(20000),
            ]),
          },
        );
        if (response.status === 401) {
          returnToSignIn();
          return;
        }
        if (response.status === 404 || response.status === 400) {
          if (!controller.signal.aborted) {
            setData(null);
            setStatus("missing");
          }
          return;
        }
        if (!response.ok) throw Error("unavailable");
        const value = projectReplySchema.parse(
          await readProjectJson(response),
        ).project;
        if (controller.signal.aborted) return;
        setData(value);
        setStatus("ready");
        if (value.state === "waiting" || value.state === "checking")
          timer = setTimeout(() => void load(), 5000);
      } catch {
        if (!controller.signal.aborted) {
          setData(null);
          setStatus("failed");
        }
      }
    };
    void load();
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [projectId, retry]);
  const back = (
    <Button asChild variant="outline">
      <a href="/projects">
        <ArrowLeft aria-hidden="true" />
        {t("projectBack")}
      </a>
    </Button>
  );
  if (status !== "ready" || !data)
    return (
      <div className="project-state-panel">
        <Card>
          <CardContent>
            <h1>
              {status === "loading"
                ? t("projectLoading")
                : status === "missing"
                  ? t("projectMissing")
                  : t("projectLoadFailed")}
            </h1>
            <p role="status">
              {status === "missing"
                ? t("projectMissingHint")
                : status === "failed"
                  ? t("projectLoadFailedHint")
                  : t("projectLoadingHint")}
            </p>
            {status === "failed" && (
              <Button onClick={() => setRetry((v) => v + 1)}>
                {t("shellRetry")}
              </Button>
            )}
            {back}
          </CardContent>
        </Card>
      </div>
    );
  const pending = data.state === "waiting" || data.state === "checking",
    checked = data.state === "checked",
    rejected = data.state === "rejected";
  const Icon = pending ? Clock3 : checked ? Check : CircleAlert;
  return (
    <>
      <div className="project-back">{back}</div>
      <div className="project-heading">
        <h1>{data.title}</h1>
        <p>{t("projectSavedSubtitle")}</p>
      </div>
      <div className="project-detail-grid">
        <Card>
          <CardContent className="project-detail-main">
            <div className="project-status-row">
              <span className="project-file-icon">
                <Icon aria-hidden="true" />
              </span>
              <Badge variant="secondary">{projectStateLabel(data.state)}</Badge>
            </div>
            <h2>{projectStateLabel(data.state)}</h2>
            {pending ? (
              <>
                <p role="status" aria-live="polite">
                  {data.state === "waiting"
                    ? t("projectWaitingHint")
                    : t("projectCheckingHint")}
                </p>
                {data.state === "checking" && (
                  <Progress
                    value={null}
                    aria-label={t("projectCheckingLabel")}
                  />
                )}
              </>
            ) : checked ? (
              <p>{t("projectCheckedHint")}</p>
            ) : (
              <Alert role="alert">
                <AlertTitle>
                  {rejected ? t("projectRejected") : t("projectContactSupport")}
                </AlertTitle>
                <AlertDescription>
                  {rejected
                    ? projectFailureText(data.reason)
                    : t("projectUnconfirmedHint")}
                </AlertDescription>
              </Alert>
            )}
            <div className="project-source-summary">
              <span className="project-file-icon">
                <FileVideo aria-hidden="true" />
              </span>
              <div className="project-source-text">
                <strong>{data.fileName}</strong>
                <p>{t("projectOriginal")}</p>
              </div>
            </div>
            <div className="project-detail-actions">
              {checked ? (
                <Button asChild>
                  <a href={`/projects/${data.id}/platforms`}>
                    {t("platformChooseAction")}
                  </a>
                </Button>
              ) : rejected ? (
                <Button asChild>
                  <a href="/new">{t("projectAnotherUpload")}</a>
                </Button>
              ) : data.state === "unconfirmed" ? (
                <Button asChild>
                  <a href={`mailto:${supportEmail}`}>
                    {t("projectContactSupport")}
                  </a>
                </Button>
              ) : (
                <Button asChild>
                  <a href="/projects">{t("projectBack")}</a>
                </Button>
              )}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="project-detail-meta">
            <h2>{t("projectDetails")}</h2>
            <dl>
              <dt>{t("projectSavedDate")}</dt>
              <dd>
                {new Intl.DateTimeFormat(EN_LOCALE, {
                  day: "numeric",
                  month: "short",
                  year: "numeric",
                }).format(data.createdAt)}
              </dd>
              {data.sizeBytes !== null && (
                <>
                  <dt>{t("projectSourceSize")}</dt>
                  <dd>{projectSize(data.sizeBytes)}</dd>
                </>
              )}
              {data.durationMs !== null && (
                <>
                  <dt>{t("projectDurationLabel")}</dt>
                  <dd>{projectDuration(data.durationMs)}</dd>
                </>
              )}
            </dl>
            <p>{t("projectOtherDevice")}</p>
          </CardContent>
        </Card>
      </div>
    </>
  );
}

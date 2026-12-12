"use client";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, FileVideo } from "lucide-react";
import { PLATFORM_PRESET_VERSION } from "@clipverti/shared/presets/platforms";
import {
  selectionReplySchema,
  type ProjectSelection,
  type SelectionReply,
} from "@clipverti/shared/presets/selection";
import { t } from "../../lib/i18n";
import { readProjectJson, returnToSignIn } from "../../lib/projects/client";
import {
  projectReplySchema,
  type ProjectView,
} from "../../lib/projects/contracts";
import { projectDuration } from "../../lib/projects/presentation";
import { PlatformPicker } from "../uploads/PlatformPicker";
import { StepIndicator } from "../shared/StepIndicator";
import { Button } from "../ui/button";
import { Alert, AlertDescription } from "../ui/alert";
import { Card, CardContent } from "../ui/card";

export function ProjectPlatforms({ projectId }: { projectId: string }) {
  const [project, setProject] = useState<ProjectView | null>(null),
    [saved, setSaved] = useState<SelectionReply | null>(null),
    [value, setValue] = useState<ProjectSelection | null>(null),
    [state, setState] = useState<
      "loading" | "ready" | "missing" | "not-ready" | "failed"
    >("loading"),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [retry, setRetry] = useState(0);
  const requestRef = useRef<AbortController | null>(null),
    saving = useRef(false),
    errorRef = useRef<HTMLDivElement>(null);
  // biome-ignore lint/correctness/useExhaustiveDependencies: retry deliberately reloads authoritative project choices after a failed or conflicting save.
  useEffect(() => {
    const controller = new AbortController();
    requestRef.current = controller;
    setState("loading");
    setError("");
    setSaved(null);
    setValue(null);
    setProject(null);
    saving.current = false;
    setBusy(false);
    void (async () => {
      try {
        const responses = await Promise.all([
          fetch(`/api/projects/${encodeURIComponent(projectId)}`, {
            cache: "no-store",
            credentials: "same-origin",
            signal: AbortSignal.any([
              controller.signal,
              AbortSignal.timeout(20000),
            ]),
          }),
          fetch(`/api/projects/${encodeURIComponent(projectId)}/settings`, {
            cache: "no-store",
            credentials: "same-origin",
            signal: AbortSignal.any([
              controller.signal,
              AbortSignal.timeout(20000),
            ]),
          }),
        ]);
        const [source, choices] = responses;
        if (source.status === 401 || choices.status === 401) {
          returnToSignIn();
          return;
        }
        if (controller.signal.aborted) return;
        if (
          source.status === 404 ||
          source.status === 400 ||
          choices.status === 404
        ) {
          setState("missing");
          return;
        }
        if (!source.ok) throw Error("unavailable");
        const p = projectReplySchema.parse(
          await readProjectJson(source),
        ).project;
        if (p.state !== "checked" || choices.status === 409) {
          setState("not-ready");
          return;
        }
        if (!choices.ok) throw Error("unavailable");
        const record = selectionReplySchema.parse(
          await readProjectJson(choices),
        );
        if (controller.signal.aborted) return;
        setProject(p);
        setSaved(record);
        setValue(record.selection);
        setState("ready");
      } catch {
        if (!controller.signal.aborted) setState("failed");
      }
    })();
    return () => {
      controller.abort();
      if (requestRef.current === controller) requestRef.current = null;
    };
  }, [projectId, retry]);
  useEffect(() => {
    if (error) errorRef.current?.focus();
  }, [error]);
  const change = async (next: ProjectSelection): Promise<boolean> => {
    const lifecycle = requestRef.current;
    if (
      !saved ||
      !lifecycle ||
      lifecycle.signal.aborted ||
      saving.current ||
      error
    )
      return false;
    if (
      saved.presetVersion === PLATFORM_PRESET_VERSION &&
      JSON.stringify(next) === JSON.stringify(saved.selection)
    )
      return true;
    saving.current = true;
    setBusy(true);
    setValue(next);
    try {
      const response = await fetch(
        `/api/projects/${encodeURIComponent(projectId)}/settings`,
        {
          method: "PUT",
          credentials: "same-origin",
          cache: "no-store",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            revision: saved.revision,
            presetVersion: PLATFORM_PRESET_VERSION,
            selection: next,
          }),
          signal: AbortSignal.any([
            lifecycle.signal,
            AbortSignal.timeout(20000),
          ]),
        },
      );
      if (response.status === 401) {
        returnToSignIn();
        return false;
      }
      if (response.status === 409) {
        if (!lifecycle.signal.aborted) {
          setValue(saved.selection);
          setError(t("platformSettingsConflict"));
        }
        return false;
      }
      if (!response.ok) throw Error("save unavailable");
      const updated = selectionReplySchema.parse(
        await readProjectJson(response),
      );
      if (lifecycle.signal.aborted) return false;
      setSaved(updated);
      setValue(updated.selection);
      return true;
    } catch {
      if (!lifecycle.signal.aborted) {
        setValue(saved.selection);
        setError(t("platformSettingsSaveFailed"));
      }
      return false;
    } finally {
      if (!lifecycle.signal.aborted) {
        saving.current = false;
        setBusy(false);
      }
    }
  };
  const back = (
    <Button asChild variant="outline">
      <a href={`/projects/${encodeURIComponent(projectId)}`}>
        <ArrowLeft aria-hidden="true" />
        {t("platformBackToVideo")}
      </a>
    </Button>
  );
  if (state !== "ready" || !project || !value || !saved)
    return (
      <div className="project-state-panel">
        <h1>
          {state === "loading"
            ? t("platformChoicesLoading")
            : state === "missing"
              ? t("projectMissing")
              : state === "not-ready"
                ? t("platformVideoNotReady")
                : t("platformSettingsUnavailable")}
        </h1>
        {state === "failed" && (
          <Button onClick={() => setRetry((v) => v + 1)}>
            {t("shellRetry")}
          </Button>
        )}
        {back}
      </div>
    );
  return (
    <>
      <div className="project-heading">
        <h1>{t("platformPickerTitle")}</h1>
        <p>{t("platformPickerSubtitle")}</p>
      </div>
      <StepIndicator current={2} />
      <div className="platform-back">{back}</div>
      {error && (
        <Alert ref={errorRef} tabIndex={-1} role="alert">
          <AlertDescription>
            {error}
            <Button variant="outline" onClick={() => setRetry((v) => v + 1)}>
              {t("platformReloadChoices")}
            </Button>
          </AlertDescription>
        </Alert>
      )}
      {saved.presetVersion !== PLATFORM_PRESET_VERSION && (
        <Alert>
          <AlertDescription>{t("platformPresetChanged")}</AlertDescription>
        </Alert>
      )}
      <div className="platform-workspace-grid">
        <Card className="platform-source-desktop">
          <CardContent className="project-detail-meta">
            <div className="project-source-summary">
              <span className="project-file-icon">
                <FileVideo aria-hidden="true" />
              </span>
              <div className="project-source-text">
                <strong>{project.fileName}</strong>
                <p>
                  {project.durationMs !== null
                    ? projectDuration(project.durationMs)
                    : t("projectOriginal")}
                </p>
              </div>
            </div>
            <p>{t("projectCheckedHint")}</p>
          </CardContent>
        </Card>
        <PlatformPicker
          value={value}
          disabled={busy || !!error}
          saving={busy}
          onChange={change}
        />
      </div>
      <p className="credit-policy-note">{t("quotePolicy")}</p>
    </>
  );
}

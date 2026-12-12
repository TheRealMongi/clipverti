"use client";
import { useEffect, useRef, useState } from "react";
import { ArrowRight, FileVideo, Plus, Search } from "lucide-react";
import { t, EN_LOCALE } from "../../lib/i18n";
import {
  projectsReplySchema,
  type ProjectView,
} from "../../lib/projects/contracts";
import { readProjectJson, returnToSignIn } from "../../lib/projects/client";
import {
  projectStateLabel,
  projectDuration,
} from "../../lib/projects/presentation";
import { Button } from "../ui/button";
import { Card, CardContent } from "../ui/card";
import { Badge } from "../ui/badge";
import { Input } from "../ui/input";
import { Label } from "../ui/label";
export function ProjectsList() {
  const [query, setQuery] = useState(""),
    [items, setItems] = useState<ProjectView[]>([]),
    [cursor, setCursor] = useState<string | null>(null),
    [status, setStatus] = useState<"loading" | "ready" | "failed">("loading"),
    [retry, setRetry] = useState(0),
    [more, setMore] = useState(false),
    [moreFailed, setMoreFailed] = useState(false);
  const generation = useRef(0),
    moreRequest = useRef<AbortController | null>(null);
  // biome-ignore lint/correctness/useExhaustiveDependencies: retry intentionally reruns this request after the user chooses Try again.
  useEffect(() => {
    const version = ++generation.current,
      controller = new AbortController();
    moreRequest.current?.abort();
    moreRequest.current = null;
    setStatus("loading");
    setItems([]);
    setMore(false);
    setMoreFailed(false);
    setCursor(null);
    const timer = setTimeout(() => {
      void (async () => {
        try {
          const response = await fetch(
            `/api/projects?q=${encodeURIComponent(query)}`,
            {
              cache: "no-store",
              credentials: "same-origin",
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
          if (!response.ok) throw Error("unavailable");
          const data = projectsReplySchema.parse(
            await readProjectJson(response),
          );
          if (!controller.signal.aborted && version === generation.current) {
            setItems(data.projects);
            setCursor(data.nextCursor);
            setStatus("ready");
          }
        } catch {
          if (!controller.signal.aborted && version === generation.current)
            setStatus("failed");
        }
      })();
    }, 250);
    return () => {
      controller.abort();
      clearTimeout(timer);
      moreRequest.current?.abort();
    };
  }, [query, retry]);
  const loadMore = async () => {
    if (!cursor || moreRequest.current) return;
    const controller = new AbortController(),
      version = generation.current;
    moreRequest.current = controller;
    setMore(true);
    setMoreFailed(false);
    try {
      const response = await fetch(
        `/api/projects?q=${encodeURIComponent(query)}&before=${encodeURIComponent(cursor)}`,
        {
          cache: "no-store",
          credentials: "same-origin",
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
      if (!response.ok) throw Error("unavailable");
      const data = projectsReplySchema.parse(await readProjectJson(response));
      if (!controller.signal.aborted && version === generation.current) {
        setItems((current) => [
          ...current,
          ...data.projects.filter(
            (p) => !current.some((old) => old.id === p.id),
          ),
        ]);
        setCursor(data.nextCursor);
      }
    } catch {
      if (!controller.signal.aborted && version === generation.current)
        setMoreFailed(true);
    } finally {
      if (version === generation.current) {
        moreRequest.current = null;
        setMore(false);
      }
    }
  };
  return (
    <>
      <header className="project-list-heading">
        <div>
          <h1>{t("projectListTitle")}</h1>
          <p>{t("projectListSubtitle")}</p>
        </div>
        <Button asChild>
          <a href="/new">
            <Plus aria-hidden="true" />
            {t("projectNew")}
          </a>
        </Button>
      </header>
      <div className="project-search">
        <Label htmlFor="project-search">{t("projectSearch")}</Label>
        <div className="project-search-field">
          <Search aria-hidden="true" />
          <Input
            id="project-search"
            type="search"
            value={query}
            maxLength={200}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
      </div>
      {status === "loading" ? (
        <p role="status">{t("projectListLoading")}</p>
      ) : status === "failed" ? (
        <Card>
          <CardContent className="project-state-panel">
            <p role="alert">{t("projectListFailed")}</p>
            <Button onClick={() => setRetry((v) => v + 1)}>
              {t("shellRetry")}
            </Button>
          </CardContent>
        </Card>
      ) : items.length === 0 ? (
        <Card>
          <CardContent className="project-empty">
            <FileVideo aria-hidden="true" />
            <h2>
              {query.trim() ? t("projectNoMatches") : t("projectListEmpty")}
            </h2>
            <p>
              {query.trim()
                ? t("projectNoMatchesHint")
                : t("projectListEmptyHint")}
            </p>
            {!query.trim() && (
              <Button asChild>
                <a href="/new">{t("projectNew")}</a>
              </Button>
            )}
          </CardContent>
        </Card>
      ) : (
        <>
          <ul className="project-list">
            {items.map((p) => (
              <li key={p.id}>
                <Card>
                  <CardContent className="project-row">
                    <span className="project-file-icon">
                      <FileVideo aria-hidden="true" />
                    </span>
                    <div className="project-row-body">
                      <h2>{p.title}</h2>
                      <p>
                        {new Intl.DateTimeFormat(EN_LOCALE, {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                        }).format(p.createdAt)}
                        {p.durationMs !== null && (
                          <> · {projectDuration(p.durationMs)}</>
                        )}
                      </p>
                      <Badge variant="secondary">
                        {projectStateLabel(p.state)}
                      </Badge>
                    </div>
                    <Button asChild variant="outline">
                      <a
                        href={`/projects/${p.id}`}
                        aria-label={`${t("projectOpen")}: ${p.title}`}
                      >
                        {t("projectOpen")}
                        <ArrowRight aria-hidden="true" />
                      </a>
                    </Button>
                  </CardContent>
                </Card>
              </li>
            ))}
          </ul>
          {moreFailed && <p role="alert">{t("projectMoreFailed")}</p>}
          {cursor && (
            <Button
              disabled={more}
              variant="outline"
              onClick={() => void loadMore()}
            >
              {more ? t("projectListLoading") : t("projectLoadMore")}
            </Button>
          )}
        </>
      )}
    </>
  );
}

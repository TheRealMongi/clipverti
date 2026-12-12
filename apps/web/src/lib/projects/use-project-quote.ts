"use client";
import { useCallback, useEffect, useState } from "react";
import { z } from "zod";
import { creditQuoteSchema, type CreditQuote } from "@clipverti/shared/credits";
import { readProjectJson, returnToSignIn } from "./client";
export type QuoteView =
  | { status: "none" }
  | { status: "loading" | "unavailable" }
  | { status: "ready"; quote: CreditQuote };
export function useProjectQuote(
  projectId: string | undefined,
  ownerId: string | null,
) {
  const key =
    ownerId && z.uuid().safeParse(projectId).success
      ? `${ownerId}:${projectId}`
      : null;
  const [current, setCurrent] = useState<{
      key: string | null;
      view: QuoteView;
    }>({ key: null, view: { status: "none" } }),
    [retry, setRetry] = useState(0);
  const refresh = useCallback(() => setRetry((value) => value + 1), []);
  // biome-ignore lint/correctness/useExhaustiveDependencies: retry intentionally refreshes the authoritative read-only quote after the user chooses Refresh/Try again.
  useEffect(() => {
    if (!key || !ownerId || !projectId) return;
    const controller = new AbortController();
    let running = false;
    const load = async () => {
      if (running || controller.signal.aborted) return;
      running = true;
      setCurrent({ key, view: { status: "loading" } });
      try {
        const response = await fetch(
          `/api/projects/${encodeURIComponent(projectId)}/quote`,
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
        if (controller.signal.aborted) return;
        if (response.status === 404 || response.status === 409) {
          setCurrent({ key, view: { status: "none" } });
          return;
        }
        if (!response.ok) throw Error("quote unavailable");
        const quote = creditQuoteSchema.parse(await readProjectJson(response));
        if (quote.ownerId !== ownerId || quote.projectId !== projectId)
          throw Error("quote identity mismatch");
        if (!controller.signal.aborted)
          setCurrent({ key, view: { status: "ready", quote } });
      } catch {
        if (!controller.signal.aborted)
          setCurrent({ key, view: { status: "unavailable" } });
      } finally {
        running = false;
      }
    };
    void load();
    const visible = () => {
      if (document.visibilityState === "visible") void load();
    };
    document.addEventListener("visibilitychange", visible);
    return () => {
      controller.abort();
      document.removeEventListener("visibilitychange", visible);
    };
  }, [key, ownerId, projectId, retry]);
  return {
    view: key
      ? current.key === key
        ? current.view
        : ({ status: "loading" } as QuoteView)
      : ({ status: "none" } as QuoteView),
    refresh,
  };
}

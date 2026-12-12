"use client";
import { useEffect, useState, type ReactNode } from "react";
import { z } from "zod";
import { t } from "../../lib/i18n";
import { readProjectJson, returnToSignIn } from "../../lib/projects/client";
import { useProjectQuote } from "../../lib/projects/use-project-quote";
import { CreditSummary } from "../credits/CreditSummary";
import type { ShellPage } from "../../lib/shell";
import { ResponsiveShell } from "../shell/ResponsiveShell";
import { Button } from "../ui/button";
import { Card, CardContent } from "../ui/card";

const userSchema = z.object({
  user: z.object({ id: z.string().min(1).max(128), email: z.email() }),
});
type Session =
  | { state: "loading" | "failed" }
  | { state: "active"; id: string; email: string };
export function WorkspaceFrame({
  active,
  children,
  creditProjectId,
}: {
  active: ShellPage;
  children: ReactNode;
  creditProjectId?: string;
}) {
  const [session, setSession] = useState<Session>({ state: "loading" }),
    [retry, setRetry] = useState(0);
  // biome-ignore lint/correctness/useExhaustiveDependencies: retry intentionally reruns this request after the user chooses Try again.
  useEffect(() => {
    const controller = new AbortController();
    let running = false;
    const load = async () => {
      if (running || controller.signal.aborted) return;
      running = true;
      try {
        const response = await fetch("/api/auth/session", {
          credentials: "same-origin",
          cache: "no-store",
          signal: AbortSignal.any([
            controller.signal,
            AbortSignal.timeout(20000),
          ]),
        });
        if (response.status === 401) {
          returnToSignIn();
          return;
        }
        if (!response.ok) throw Error("session unavailable");
        const data = userSchema.parse(await readProjectJson(response));
        if (!controller.signal.aborted)
          setSession({ state: "active", ...data.user });
      } catch {
        if (!controller.signal.aborted) setSession({ state: "failed" });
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
  }, [retry]);
  const ownerId = session.state === "active" ? session.id : null;
  const quote = useProjectQuote(creditProjectId, ownerId);
  if (session.state !== "active")
    return (
      <main className="workspace-session">
        <Card>
          <CardContent>
            <p role="status">
              {session.state === "loading"
                ? t("projectSessionLoading")
                : t("projectSessionFailed")}
            </p>
            {session.state === "failed" && (
              <Button onClick={() => setRetry((v) => v + 1)}>
                {t("shellRetry")}
              </Button>
            )}
          </CardContent>
        </Card>
      </main>
    );
  return (
    <ResponsiveShell
      active={active}
      destinations={{
        new: "/new",
        projects: "/projects",
        credits: "/credits",
        account: "/account",
      }}
      email={session.email}
      balance={
        quote.view.status === "ready"
          ? { status: "ready", creditSeconds: quote.view.quote.balanceSeconds }
          : {
              status:
                quote.view.status === "loading" ? "loading" : "unavailable",
            }
      }
      actions={
        quote.view.status === "none" ? undefined : (
          <CreditSummary view={quote.view} onRefresh={quote.refresh} />
        )
      }
      onSignOut={async () => {
        const response = await fetch("/api/auth/logout", {
          method: "POST",
          credentials: "same-origin",
          cache: "no-store",
          signal: AbortSignal.timeout(20000),
        });
        if (!response.ok) throw Error(t("shellSignOutFailed"));
        location.assign("/login");
      }}
    >
      <div className="project-workspace" key={session.id}>
        {children}
      </div>
    </ResponsiveShell>
  );
}

"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { z } from "zod";
import { InstallPrompt } from "../../components/pwa/InstallPrompt";
import { ThemeToggle } from "../../components/theme/ThemeToggle";
import { Alert, AlertDescription } from "../../components/ui/alert";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "../../components/ui/alert-dialog";
import { Button } from "../../components/ui/button";
import { Card, CardContent, CardHeader } from "../../components/ui/card";
import { Input } from "../../components/ui/input";
import { Label } from "../../components/ui/label";
import { t } from "../../lib/i18n/en";

const responseSchema = z.discriminatedUnion("state", [
  z.object({ state: z.literal("active"), email: z.email() }),
  z.object({ state: z.literal("deleting"), retryable: z.boolean() }),
  z.object({ state: z.literal("complete"), retryable: z.boolean() }),
]);
type View =
  | z.infer<typeof responseSchema>
  | { state: "loading" | "unauthorized" | "failed" };
export function Account({ supportEmail }: { supportEmail: string }) {
  const [view, setView] = useState<View>({ state: "loading" });
  const [busy, setBusy] = useState(false),
    [open, setOpen] = useState(false),
    [confirmation, setConfirmation] = useState(""),
    [message, setMessage] = useState("");
  const operation = useRef(0),
    cancel = useRef<HTMLButtonElement>(null),
    heading = useRef<HTMLHeadingElement>(null);
  const request = useCallback(async (method: "GET" | "DELETE") => {
    const current = ++operation.current;
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch("/api/account", {
        method,
        cache: "no-store",
        ...(method === "DELETE"
          ? {
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ confirmation: "DELETE" }),
            }
          : {}),
        signal: AbortSignal.timeout(20_000),
      });
      if (current !== operation.current) return;
      if (response.status === 401) {
        setView({ state: "unauthorized" });
        setOpen(false);
        return;
      }
      if (!response.ok) throw Error("Account request unavailable");
      const parsed = responseSchema.parse(await response.json());
      setView(parsed);
      if (parsed.state !== "active") {
        setOpen(false);
        setConfirmation("");
      }
    } catch {
      if (current === operation.current) {
        setMessage(t("accountUnavailable"));
        setView((previous) =>
          previous.state === "deleting"
            ? { state: "deleting", retryable: true }
            : previous.state === "loading"
              ? { state: "failed" }
              : previous,
        );
      }
    } finally {
      if (current === operation.current) setBusy(false);
    }
  }, []);
  useEffect(() => {
    void request("GET");
    return () => {
      operation.current++;
    };
  }, [request]);
  useEffect(() => {
    if (view.state !== "deleting" || view.retryable || busy) return;
    const timer = setTimeout(() => void request("DELETE"), 1200);
    return () => clearTimeout(timer);
  }, [view, busy, request]);
  useEffect(() => {
    if (view.state === "complete") heading.current?.focus();
  }, [view.state]);
  const title =
    view.state === "complete"
      ? t("accountDeleted")
      : view.state === "deleting"
        ? t("accountDeleting")
        : t("accountSettings");
  return (
    <div className="login-page">
      <header className="login-header">
        <span className="login-brand">{t("productName")}</span>
        <div className="account-header-actions">
          <ThemeToggle />
          <Button
            asChild
            variant="ghost"
            className="login-secondary account-back"
          >
            <Link href="/login">{t("accountBack")}</Link>
          </Button>
        </div>
      </header>
      <main className="login-main">
        <section className="login-intro" aria-hidden="true">
          <h1>{t("accountTitle")}</h1>
          <p className="login-body">{t("accountSubtitle")}</p>
        </section>
        <div className="account-panel-stack">
          <Card className="login-card">
            <CardHeader>
              <h1 ref={heading} tabIndex={-1} className="login-title">
                {title}
              </h1>
            </CardHeader>
            <CardContent className="login-stack" aria-busy={busy}>
              {view.state === "loading" && (
                <p className="login-body">{t("accountLoading")}</p>
              )}
              {view.state === "active" && (
                <>
                  <p className="login-body login-address">{view.email}</p>
                  <p className="login-body">{t("accountDeleteDescription")}</p>
                  <p className="login-note">{t("accountRetention")}</p>
                  <AlertDialog
                    open={open}
                    onOpenChange={(value) => {
                      if (!busy) {
                        setOpen(value);
                        setConfirmation("");
                        setMessage("");
                      }
                    }}
                  >
                    <AlertDialogTrigger asChild>
                      <Button variant="destructive" className="login-action">
                        {t("accountDelete")}
                      </Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent
                      className="account-dialog"
                      onOpenAutoFocus={(event) => {
                        event.preventDefault();
                        cancel.current?.focus();
                      }}
                      onEscapeKeyDown={(event) => {
                        if (busy) event.preventDefault();
                      }}
                    >
                      <AlertDialogHeader className="account-dialog-header">
                        <AlertDialogTitle className="login-title">
                          {t("accountDeleteTitle")}
                        </AlertDialogTitle>
                        <AlertDialogDescription asChild>
                          <div className="login-stack">
                            <p className="login-body">
                              {t("accountDeleteDescription")}
                            </p>
                            <p className="login-note">
                              {t("accountRetention")}
                            </p>
                          </div>
                        </AlertDialogDescription>
                      </AlertDialogHeader>
                      <div className="login-stack">
                        <Label htmlFor="delete-confirmation">
                          {t("accountTypeConfirm")}
                        </Label>
                        <Input
                          id="delete-confirmation"
                          className="login-input"
                          value={confirmation}
                          onChange={(event) =>
                            setConfirmation(event.target.value)
                          }
                          disabled={busy}
                          autoComplete="off"
                          autoCapitalize="characters"
                          spellCheck={false}
                          maxLength={6}
                          placeholder={t("accountConfirmPlaceholder")}
                        />
                      </div>
                      {message && (
                        <Alert variant="destructive">
                          <AlertDescription role="status">
                            {message}
                          </AlertDescription>
                        </Alert>
                      )}
                      <AlertDialogFooter className="account-dialog-footer">
                        <AlertDialogCancel
                          ref={cancel}
                          className="login-action"
                          disabled={busy}
                        >
                          {t("accountCancel")}
                        </AlertDialogCancel>
                        <AlertDialogAction
                          className="login-action account-danger"
                          variant="destructive"
                          disabled={
                            busy ||
                            confirmation !== t("accountConfirmPlaceholder")
                          }
                          onClick={(event) => {
                            event.preventDefault();
                            if (
                              !busy &&
                              confirmation === t("accountConfirmPlaceholder")
                            )
                              void request("DELETE");
                          }}
                        >
                          {busy ? t("accountDeleting") : t("accountDelete")}
                        </AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                </>
              )}
              {view.state === "deleting" && (
                <div className="login-stack" role="status" aria-live="polite">
                  <p className="login-body">
                    {t(
                      view.retryable
                        ? "accountRetryDetail"
                        : "accountDeletingDetail",
                    )}
                  </p>
                  {view.retryable && (
                    <Button
                      className="login-action"
                      disabled={busy}
                      onClick={() => void request("DELETE")}
                    >
                      {t("accountRetry")}
                    </Button>
                  )}
                </div>
              )}
              {view.state === "complete" && (
                <>
                  <p className="login-body">{t("accountDeletedDetail")}</p>
                  <Button asChild className="login-action">
                    <Link href="/login">{t("accountSignIn")}</Link>
                  </Button>
                </>
              )}
              {view.state === "unauthorized" && (
                <>
                  <p className="login-body">{t("accountSignInRequired")}</p>
                  <Button asChild className="login-action">
                    <Link href="/login">{t("accountSignIn")}</Link>
                  </Button>
                </>
              )}
              {view.state === "failed" && (
                <Button
                  className="login-action"
                  disabled={busy}
                  onClick={() => void request("GET")}
                >
                  {t("accountRetryRequest")}
                </Button>
              )}
              {!open && message && (
                <Alert variant="destructive">
                  <AlertDescription role="status">{message}</AlertDescription>
                </Alert>
              )}
              <a
                className="login-note login-help"
                href={`mailto:${supportEmail}`}
              >
                {t("loginHelp")}
              </a>
            </CardContent>
          </Card>
          {view.state === "active" && <InstallPrompt />}
        </div>
      </main>
    </div>
  );
}

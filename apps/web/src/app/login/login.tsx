"use client";
import { safeWorkspaceReturn } from "../../lib/projects/client";
import Link from "next/link";
import { type FormEvent, useEffect, useRef, useState } from "react";
import { z } from "zod";
import { ThemeToggle } from "../../components/theme/ThemeToggle";
import { Alert, AlertDescription } from "../../components/ui/alert";
import { Button } from "../../components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
} from "../../components/ui/card";
import { Input } from "../../components/ui/input";
import {
  InputOTP,
  InputOTPGroup,
  InputOTPSlot,
} from "../../components/ui/input-otp";
import { Label } from "../../components/ui/label";
import { t } from "../../lib/i18n";

const userSchema = z.object({
  user: z.object({ id: z.string(), email: z.email() }),
});
const challengeSchema = z.object({
  challenge: z.string().regex(/^[a-f0-9]{64}$/),
});
export function Login({
  supportEmail,
  googleEnabled,
  accountDeletionEnabled,
}: {
  supportEmail: string;
  googleEnabled: boolean;
  accountDeletionEnabled: boolean;
}) {
  const [googleBusy, setGoogleBusy] = useState(false);
  const [googleLinked, setGoogleLinked] = useState<boolean | null>(null);
  const [email, setEmail] = useState("");
  const [challenge, setChallenge] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [isError, setIsError] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [user, setUser] = useState<string | null>(null);
  const codeRef = useRef<HTMLInputElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const operation = useRef(0);
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/auth/session", { cache: "no-store", signal: controller.signal })
      .then(async (response) => {
        if (response.ok) {
          const parsed = userSchema.safeParse(await response.json());
          if (parsed.success) setUser(parsed.data.user.email);
        }
      })
      .catch(() => {});
    return () => {
      controller.abort();
      operation.current++;
    };
  }, []);
  useEffect(() => {
    const outcome = new URLSearchParams(window.location.search).get("google");
    const copy =
      outcome === "cancelled"
        ? t("googleCancelled")
        : outcome === "link-required"
          ? t("googleLinkRequired")
          : outcome === "failed"
            ? t("googleFailed")
            : "";
    if (copy) {
      setMessage(copy);
      setIsError(true);
    }
    if (outcome)
      window.history.replaceState(null, "", window.location.pathname);
  }, []);
  useEffect(() => {
    setGoogleLinked(null);
    if (!googleEnabled || !user) return;
    const controller = new AbortController();
    fetch("/api/auth/google/status", {
      cache: "no-store",
      signal: controller.signal,
    })
      .then(async (response) => {
        if (!response.ok) return;
        const result = z
          .object({ linked: z.boolean() })
          .safeParse(await response.json());
        if (result.success) setGoogleLinked(result.data.linked);
      })
      .catch(() => {});
    return () => controller.abort();
  }, [googleEnabled, user]);
  async function openGoogle(intent: "signin" | "link") {
    if (busy || googleBusy || cooldown > 0) return;
    setGoogleBusy(true);
    setMessage("");
    setIsError(false);
    try {
      const response = await fetch("/api/auth/google/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ intent }),
        signal: AbortSignal.timeout(15_000),
      });
      if (response.status === 429) {
        const seconds = Math.min(
          3600,
          Math.max(1, Number(response.headers.get("Retry-After")) || 60),
        );
        setCooldown(seconds);
        setMessage(t("loginRateWait")(seconds));
        setIsError(true);
        setGoogleBusy(false);
        return;
      }
      if (!response.ok) throw Error("Google unavailable");
      const result = z
        .object({ authorizationUrl: z.url() })
        .parse(await response.json());
      const url = new URL(result.authorizationUrl);
      if (
        url.origin !== "https://accounts.google.com" ||
        url.pathname !== "/o/oauth2/v2/auth" ||
        url.username ||
        url.password
      )
        throw Error("Invalid Google redirect");
      window.location.assign(url.toString());
    } catch {
      setMessage(t("googleUnavailable"));
      setIsError(true);
      setGoogleBusy(false);
    }
  }
  function googleButton(intent: "signin" | "link") {
    return (
      <Button
        type="button"
        variant="outline"
        className="login-action login-google"
        disabled={busy || googleBusy || cooldown > 0}
        onClick={() => void openGoogle(intent)}
      >
        {/* Official provider asset; decorative alongside the accessible label. */}
        {/* biome-ignore lint/performance/noImgElement: fixed local provider logo, no image optimization needed. */}
        <img
          src="/brand/google-g.png"
          width="20"
          height="20"
          alt=""
          aria-hidden="true"
        />
        {googleBusy
          ? t("googleOpening")
          : intent === "link"
            ? t("googleConnect")
            : t("googleContinue")}
      </Button>
    );
  }
  useEffect(() => {
    if (cooldown <= 0) return;
    const id = setTimeout(() => setCooldown((v) => Math.max(0, v - 1)), 1000);
    return () => clearTimeout(id);
  }, [cooldown]);
  useEffect(() => {
    if (challenge) codeRef.current?.focus();
  }, [challenge]);
  async function send(action: "request" | "verify" | "logout") {
    const current = ++operation.current;
    setBusy(true);
    setMessage("");
    setIsError(false);
    try {
      const response = await fetch(`/api/auth/${action}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          action === "request"
            ? { email }
            : action === "verify"
              ? { challenge, code }
              : {},
        ),
        signal: AbortSignal.timeout(15_000),
      });
      if (current !== operation.current) return;
      if (response.status === 429) {
        const seconds = Math.min(
          3600,
          Math.max(1, Number(response.headers.get("Retry-After")) || 60),
        );
        setCooldown(seconds);
        setIsError(true);
        setMessage(t("loginRateWait")(seconds));
        return;
      }
      if (!response.ok) {
        setIsError(true);
        setMessage(
          response.status === 400 ? t("authInvalid") : t("authUnavailable"),
        );
        return;
      }
      if (action === "request") {
        const parsed = challengeSchema.safeParse(await response.json());
        if (!parsed.success) throw Error("Invalid response");
        setChallenge(parsed.data.challenge);
        setCode("");
        setCooldown(60);
        setMessage(t("authSent"));
      } else if (action === "verify") {
        const sessionResponse = await fetch("/api/auth/session", {
          cache: "no-store",
          signal: AbortSignal.timeout(10_000),
        });
        const parsed = userSchema.safeParse(await sessionResponse.json());
        if (!sessionResponse.ok || !parsed.success)
          throw Error("Session unavailable");
        if (current === operation.current) {
          setUser(parsed.data.user.email);
          setCode("");
          setChallenge(null);
          setMessage("");
        }
      } else {
        setUser(null);
        setChallenge(null);
        setCode("");
        setEmail("");
        setMessage("");
      }
    } catch {
      if (current === operation.current) {
        setIsError(true);
        setMessage(t("authUnavailable"));
      }
    } finally {
      if (current === operation.current) setBusy(false);
    }
  }
  function submit(event: FormEvent) {
    event.preventDefault();
    if (busy || googleBusy) return;
    if (challenge) {
      if (/^\d{6}$/.test(code)) void send("verify");
    } else {
      if (!z.email().max(254).safeParse(email.trim()).success) {
        setIsError(true);
        setMessage(t("authInput"));
        emailRef.current?.focus();
        return;
      }
      setEmail(email.trim());
      void send("request");
    }
  }
  function changeEmail() {
    operation.current++;
    setChallenge(null);
    setCode("");
    setMessage("");
    setIsError(false);
    setBusy(false);
    queueMicrotask(() => emailRef.current?.focus());
  }
  return (
    <div className="login-page">
      <header className="login-header">
        <span className="login-brand">{t("productName")}</span>
        <ThemeToggle />
      </header>
      <main className="login-main">
        <section className="login-intro" aria-hidden="true">
          <h1>{t("loginIntro")}</h1>
          <p className="login-body">{t("loginWorkspace")}</p>
        </section>
        <Card className="login-card">
          <CardHeader>
            <h1 className="login-title">
              {user
                ? t("loginSuccess")
                : challenge
                  ? t("loginCheck")
                  : t("loginTitle")}
            </h1>
            <CardDescription className="login-body login-address">
              {user ? user : challenge ? email : t("loginSubtitle")}
            </CardDescription>
          </CardHeader>
          <CardContent className="login-stack">
            {user ? (
              <>
                <p className="login-body">{t("loginSessionDetail")}</p>
                {googleEnabled &&
                  (googleLinked === true ? (
                    <p className="login-note">{t("googleConnected")}</p>
                  ) : googleLinked === false ? (
                    googleButton("link")
                  ) : null)}
                <Button
                  className="login-action"
                  onClick={() =>
                    location.assign(
                      safeWorkspaceReturn(
                        new URLSearchParams(location.search).get("returnTo"),
                      ),
                    )
                  }
                >
                  {t("projectContinue")}
                </Button>
                {accountDeletionEnabled && (
                  <Button asChild variant="outline" className="login-action">
                    <Link href="/account">{t("accountSettings")}</Link>
                  </Button>
                )}
                <Button
                  className="login-action"
                  disabled={busy || googleBusy}
                  onClick={() => void send("logout")}
                >
                  {busy ? t("loginSigningOut") : t("loginSignOut")}
                </Button>
              </>
            ) : (
              <form
                className="login-stack"
                onSubmit={submit}
                aria-busy={busy || googleBusy}
              >
                {googleEnabled && !challenge && (
                  <>
                    {googleButton("signin")}
                    <p className="login-note login-divider">
                      {t("googleOrEmail")}
                    </p>
                  </>
                )}
                {challenge ? (
                  <div className="login-stack">
                    <p id="code-help" className="login-note">
                      {t("loginCodePrompt")}
                    </p>
                    <Label htmlFor="login-code">{t("loginCodeLabel")}</Label>
                    <InputOTP
                      ref={codeRef}
                      id="login-code"
                      maxLength={6}
                      pattern="^[0-9]*$"
                      value={code}
                      onChange={setCode}
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      disabled={busy || googleBusy}
                      aria-invalid={isError}
                      aria-describedby={
                        isError ? "login-status code-help" : "code-help"
                      }
                      containerClassName="login-otp"
                    >
                      <InputOTPGroup className="login-otp">
                        {[0, 1, 2, 3, 4, 5].map((index) => (
                          <InputOTPSlot
                            key={index}
                            index={index}
                            className="login-otp-slot"
                          />
                        ))}
                      </InputOTPGroup>
                    </InputOTP>
                  </div>
                ) : (
                  <div className="login-stack">
                    <Label htmlFor="login-email">{t("loginEmail")}</Label>
                    <Input
                      ref={emailRef}
                      id="login-email"
                      type="email"
                      inputMode="email"
                      autoComplete="email"
                      required
                      maxLength={254}
                      value={email}
                      onChange={(event) => setEmail(event.target.value)}
                      disabled={busy || googleBusy}
                      placeholder={t("loginEmailPlaceholder")}
                      className="login-input"
                      aria-invalid={isError}
                      aria-describedby={isError ? "login-status" : undefined}
                    />
                  </div>
                )}
                <Button
                  className="login-action"
                  type="submit"
                  disabled={
                    busy ||
                    googleBusy ||
                    (challenge ? code.length !== 6 : cooldown > 0)
                  }
                >
                  {busy
                    ? challenge
                      ? t("loginVerifying")
                      : t("loginSending")
                    : challenge
                      ? t("loginContinue")
                      : t("loginSend")}
                </Button>
                {challenge ? (
                  <>
                    <Button
                      type="button"
                      variant="ghost"
                      className="login-secondary"
                      disabled={busy || googleBusy || cooldown > 0}
                      onClick={() => void send("request")}
                    >
                      {cooldown > 0
                        ? t("loginResendWait")(cooldown)
                        : t("loginResend")}
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      className="login-secondary"
                      disabled={busy || googleBusy}
                      onClick={changeEmail}
                    >
                      {t("loginChangeEmail")}
                    </Button>
                  </>
                ) : (
                  <p className="login-note">{t("loginNoPassword")}</p>
                )}
              </form>
            )}
            <div
              id="login-status"
              role="status"
              aria-live="polite"
              aria-atomic="true"
            >
              {message && (
                <Alert variant={isError ? "destructive" : "default"}>
                  <AlertDescription>{message}</AlertDescription>
                </Alert>
              )}
            </div>
            <a
              className="login-note login-help"
              href={`mailto:${supportEmail}`}
            >
              {t("loginHelp")}
            </a>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}

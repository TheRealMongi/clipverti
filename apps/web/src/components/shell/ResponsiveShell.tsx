"use client";
import {
  type CSSProperties,
  type ReactNode,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { t } from "../../lib/i18n";
import {
  centeredFocusScrollDelta,
  type CreditBalance,
  focusScrollDelta,
  type ShellDestinations,
  type ShellPage,
  softwareKeyboardVisible,
} from "../../lib/shell";
import { Alert, AlertDescription } from "../ui/alert";
import { Button } from "../ui/button";
import { DesktopShell } from "./DesktopShell";
import { MobileShell } from "./MobileShell";
import { ShellContext } from "./ShellContext";

export function ResponsiveShell({
  active,
  destinations,
  email,
  balance,
  onSignOut,
  actions,
  children,
}: {
  active: ShellPage;
  destinations: ShellDestinations;
  email: string;
  balance: CreditBalance;
  onSignOut: () => Promise<void>;
  actions?: ReactNode;
  children: ReactNode;
}) {
  const [logout, setLogout] = useState<"idle" | "busy" | "failed">("idle");
  const inFlight = useRef(false),
    alive = useRef(true);
  const [keyboard, setKeyboard] = useState(false),
    [actionHeight, setActionHeight] = useState(64);
  const actionRef = useRef<HTMLElement>(null);
  const contentRef = useRef<HTMLElement>(null);
  const hasActions =
    actions !== undefined && actions !== null && actions !== false;
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  const signOut = useCallback(async () => {
    if (inFlight.current) return;
    inFlight.current = true;
    setLogout("busy");
    try {
      await onSignOut();
      if (alive.current) setLogout("idle");
    } catch {
      if (alive.current) setLogout("failed");
    } finally {
      inFlight.current = false;
    }
  }, [onSignOut]);
  useEffect(() => {
    if (!hasActions) return;
    const element = actionRef.current;
    if (!element) return;
    const observer = new ResizeObserver(() =>
      setActionHeight(element.getBoundingClientRect().height),
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [hasActions]);
  // biome-ignore lint/correctness/useExhaustiveDependencies: actionHeight changes shell layout CSS; recheck focus after that measured layout update.
  useEffect(() => {
    const main = contentRef.current;
    if (!main) return;
    let frame = 0;
    const ensureFocusVisible = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const target = document.activeElement;
        if (
          !(target instanceof HTMLElement) ||
          target === main ||
          !target.isConnected ||
          !main.contains(target) ||
          !target.matches(":focus-visible")
        )
          return;
        const header = main
          .closest(".responsive-shell")
          ?.querySelector<HTMLElement>(".shell-desktop-header");
        const headerRect = header?.getBoundingClientRect();
        // Scope this fallback to visible desktop chrome; mobile keeps its own keyboard handling.
        if (!headerRect || headerRect.height <= 0) return;
        const margin = Number.parseFloat(
          getComputedStyle(target).scrollMarginTop,
        );
        // Reuse the existing token-based focus margin, including its safe-area allowance.
        const clearance = Number.isFinite(margin)
          ? Math.max(0, margin - headerRect.height)
          : 0;
        const actions = actionRef.current;
        const actionRect = actions?.getBoundingClientRect();
        const actionVisible =
          actions &&
          actionRect &&
          actionRect.height > 0 &&
          getComputedStyle(actions).visibility === "visible";
        const rect = target.getBoundingClientRect();
        const bounds = {
          targetTop: rect.top,
          targetBottom: rect.bottom,
          visibleTop: headerRect.bottom + clearance,
          visibleBottom:
            Math.min(
              window.innerHeight,
              actionVisible ? actionRect.top : window.innerHeight,
            ) - clearance,
        };
        const region = target.closest<HTMLElement>(
          '[data-focus-region="center"]',
        );
        const regionRect =
          region && main.contains(region)
            ? region.getBoundingClientRect()
            : null;
        const delta = regionRect
          ? centeredFocusScrollDelta({
              ...bounds,
              regionTop: regionRect.top,
              regionBottom: regionRect.bottom,
            })
          : focusScrollDelta(bounds);
        if (delta !== 0) window.scrollBy({ top: delta, behavior: "instant" });
      });
    };
    main.addEventListener("focusin", ensureFocusVisible);
    window.addEventListener("resize", ensureFocusVisible);
    ensureFocusVisible();
    return () => {
      cancelAnimationFrame(frame);
      main.removeEventListener("focusin", ensureFocusVisible);
      window.removeEventListener("resize", ensureFocusVisible);
    };
  }, [actionHeight]);
  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;
    let baseline = {
      height: Math.max(window.innerHeight, viewport.height),
      width: viewport.width,
    };
    let frame = 0;
    const update = () => {
      const active = document.activeElement;
      const editing =
        active instanceof HTMLTextAreaElement ||
        (active instanceof HTMLElement && active.isContentEditable) ||
        (active instanceof HTMLInputElement &&
          ![
            "button",
            "checkbox",
            "radio",
            "submit",
            "reset",
            "file",
            "range",
            "color",
            "image",
            "hidden",
          ].includes(active.type));
      if (!editing || Math.abs(viewport.width - baseline.width) > 80) {
        baseline = {
          height: Math.max(window.innerHeight, viewport.height),
          width: viewport.width,
        };
      }
      setKeyboard(
        softwareKeyboardVisible({
          baselineHeight: baseline.height,
          layoutHeight: window.innerHeight,
          viewportHeight: viewport.height,
          scale: viewport.scale,
          editing,
        }),
      );
    };
    const focus = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(update);
    };
    viewport.addEventListener("resize", update);
    window.addEventListener("resize", update);
    window.addEventListener("focusin", focus);
    window.addEventListener("focusout", focus);
    update();
    return () => {
      cancelAnimationFrame(frame);
      viewport.removeEventListener("resize", update);
      window.removeEventListener("resize", update);
      window.removeEventListener("focusin", focus);
      window.removeEventListener("focusout", focus);
    };
  }, []);
  return (
    <ShellContext.Provider value={{ busy: logout === "busy", signOut }}>
      <div
        className="responsive-shell"
        data-has-actions={hasActions}
        data-keyboard-open={keyboard}
        style={
          { "--shell-action-height": `${actionHeight}px` } as CSSProperties
        }
      >
        <a href="#workspace-content" className="shell-skip">
          {t("shellSkip")}
        </a>
        <DesktopShell
          active={active}
          destinations={destinations}
          email={email}
          balance={balance}
          busy={logout === "busy"}
          onSignOut={() => void signOut()}
        />
        <MobileShell
          active={active}
          destinations={destinations}
          balance={balance}
        />
        <main
          ref={contentRef}
          id="workspace-content"
          tabIndex={-1}
          className="shell-content"
        >
          {logout === "failed" && (
            <Alert className="shell-error" role="alert">
              <AlertDescription>
                {t("shellSignOutFailed")}
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => void signOut()}
                >
                  {t("shellRetry")}
                </Button>
              </AlertDescription>
            </Alert>
          )}
          {children}
        </main>
        {hasActions && (
          <section
            ref={actionRef}
            className="shell-context-actions"
            aria-label={t("shellPageActions")}
          >
            {actions}
          </section>
        )}
      </div>
    </ShellContext.Provider>
  );
}

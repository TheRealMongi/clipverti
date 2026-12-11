"use client";
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import {
  type InstallEvent,
  installEvent,
  installOutcome,
  iosDevice,
} from "../../lib/pwa/install";
import palette from "../../lib/pwa/palette.json";
import { useAppearance } from "../theme/ThemeProvider";

type InstallState = {
  ready: boolean;
  installed: boolean;
  ios: boolean;
  available: boolean;
  phase: "idle" | "opening" | "error";
  workerError: boolean;
  update: boolean;
  begin: () => Promise<void>;
};
const PwaContext = createContext<InstallState | null>(null);
export function PwaProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<Omit<InstallState, "begin">>({
    ready: false,
    installed: false,
    ios: false,
    available: false,
    phase: "idle",
    workerError: false,
    update: false,
  });
  const deferred = useRef<InstallEvent | null>(null),
    busy = useRef(false),
    alive = useRef(false);
  const { resolved } = useAppearance();
  useEffect(() => {
    const dark =
      document.documentElement.classList.contains("dark") ||
      (!document.documentElement.style.colorScheme && resolved === "dark");
    for (const meta of document.querySelectorAll('meta[name="theme-color"]'))
      meta.setAttribute(
        "content",
        dark ? palette.dark.background : palette.light.background,
      );
  }, [resolved]);
  useEffect(() => {
    alive.current = true;
    let cancelled = false;
    const media = matchMedia("(display-mode: standalone)");
    const standalone = () =>
      media.matches ||
      ("standalone" in navigator && navigator.standalone === true);
    const display = () => {
      if (standalone()) {
        deferred.current = null;
        setState((s) => ({
          ...s,
          installed: true,
          available: false,
          phase: "idle",
        }));
      }
    };
    setState((s) => ({
      ...s,
      ready: true,
      installed: standalone(),
      ios: iosDevice(
        navigator.userAgent,
        navigator.platform,
        navigator.maxTouchPoints,
      ),
    }));
    const capture = (event: Event) => {
      const candidate = installEvent(event);
      if (!candidate || standalone()) return;
      event.preventDefault();
      deferred.current = candidate;
      setState((s) => ({ ...s, available: true, phase: "idle" }));
    };
    const installed = () => {
      deferred.current = null;
      setState((s) => ({
        ...s,
        installed: true,
        available: false,
        phase: "idle",
      }));
    };
    window.addEventListener("beforeinstallprompt", capture);
    window.addEventListener("appinstalled", installed);
    media.addEventListener("change", display);
    const cleanup: (() => void)[] = [];
    if ("serviceWorker" in navigator) {
      void navigator.serviceWorker
        .register("/sw.js", { scope: "/", updateViaCache: "none" })
        .then((registration) => {
          if (cancelled) return;
          const update = () =>
            setState((s) => ({
              ...s,
              update: Boolean(
                registration.waiting && navigator.serviceWorker.controller,
              ),
            }));
          const watch = () => {
            const worker = registration.installing;
            if (worker) {
              worker.addEventListener("statechange", update);
              cleanup.push(() =>
                worker.removeEventListener("statechange", update),
              );
            }
            update();
          };
          registration.addEventListener("updatefound", watch);
          cleanup.push(() =>
            registration.removeEventListener("updatefound", watch),
          );
          watch();
        })
        .catch(() => {
          if (!cancelled) setState((s) => ({ ...s, workerError: true }));
        });
    }
    return () => {
      cancelled = true;
      alive.current = false;
      window.removeEventListener("beforeinstallprompt", capture);
      window.removeEventListener("appinstalled", installed);
      media.removeEventListener("change", display);
      for (const close of cleanup) close();
    };
  }, []);
  const begin = useCallback(async () => {
    const event = deferred.current;
    if (!event || busy.current) return;
    deferred.current = null;
    busy.current = true;
    setState((s) => ({ ...s, available: false, phase: "opening" }));
    try {
      await event.prompt();
      installOutcome(await event.userChoice);
      if (alive.current) setState((s) => ({ ...s, phase: "idle" }));
    } catch {
      if (alive.current) setState((s) => ({ ...s, phase: "error" }));
    } finally {
      busy.current = false;
    }
  }, []);
  return (
    <PwaContext.Provider value={{ ...state, begin }}>
      {children}
    </PwaContext.Provider>
  );
}
export function usePwa() {
  const value = useContext(PwaContext);
  if (!value) throw new Error("PWA state requires PwaProvider");
  return value;
}

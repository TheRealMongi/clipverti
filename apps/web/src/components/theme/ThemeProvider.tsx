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
  applyTheme,
  normalizeTheme,
  readTheme,
  type ResolvedTheme,
  THEME_STORAGE_KEY,
  type ThemeChoice,
} from "../../lib/theme";

type Appearance = {
  choice: ThemeChoice;
  resolved: ResolvedTheme;
  choose: (value: ThemeChoice) => void;
};
const AppearanceContext = createContext<Appearance | null>(null);
export function ThemeProvider({ children }: { children: ReactNode }) {
  const selected = useRef<ThemeChoice>("system");
  const [state, setState] = useState<{
    choice: ThemeChoice;
    resolved: ResolvedTheme;
  }>({ choice: "system", resolved: "light" });
  const update = useCallback((choice: ThemeChoice) => {
    selected.current = choice;
    setState({ choice, resolved: applyTheme(choice) });
  }, []);
  useEffect(() => {
    update(readTheme());
    const media = matchMedia("(prefers-color-scheme: dark)");
    const systemChange = () => update(selected.current);
    const storageChange = (event: StorageEvent) => {
      if (event.key === THEME_STORAGE_KEY || event.key === null) {
        update(normalizeTheme(event.newValue));
      }
    };
    media.addEventListener("change", systemChange);
    window.addEventListener("storage", storageChange);
    return () => {
      media.removeEventListener("change", systemChange);
      window.removeEventListener("storage", storageChange);
    };
  }, [update]);
  const choose = useCallback(
    (choice: ThemeChoice) => {
      update(choice);
      try {
        localStorage.setItem(THEME_STORAGE_KEY, choice);
      } catch {
        // Keep the current in-memory choice when device storage is unavailable.
      }
    },
    [update],
  );
  return (
    <AppearanceContext.Provider value={{ ...state, choose }}>
      {children}
    </AppearanceContext.Provider>
  );
}
export function useAppearance(): Appearance {
  const value = useContext(AppearanceContext);
  if (!value) throw new Error("Appearance requires ThemeProvider");
  return value;
}

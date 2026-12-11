export type ThemeChoice = "light" | "dark" | "system";
export type ResolvedTheme = Exclude<ThemeChoice, "system">;
export const THEME_STORAGE_KEY = "clipverti-appearance";
export function normalizeTheme(value: unknown): ThemeChoice {
  return value === "light" || value === "dark" ? value : "system";
}
export function resolveTheme(
  choice: ThemeChoice,
  systemDark: boolean,
): ResolvedTheme {
  return choice === "system" ? (systemDark ? "dark" : "light") : choice;
}
export function readTheme(): ThemeChoice {
  try {
    return normalizeTheme(localStorage.getItem(THEME_STORAGE_KEY));
  } catch {
    return "system";
  }
}
export function applyTheme(choice: ThemeChoice): ResolvedTheme {
  const resolved = resolveTheme(
    choice,
    matchMedia("(prefers-color-scheme: dark)").matches,
  );
  document.documentElement.classList.toggle("dark", resolved === "dark");
  document.documentElement.style.colorScheme = resolved;
  return resolved;
}
// Runs before hydration; no secret or user-provided script interpolation.
export const INITIAL_THEME_SCRIPT = `try{const c=localStorage.getItem('clipverti-appearance');const d=c==='dark'||(c!=='light'&&matchMedia('(prefers-color-scheme: dark)').matches);document.documentElement.classList.toggle('dark',d);document.documentElement.style.colorScheme=d?'dark':'light'}catch{const d=matchMedia('(prefers-color-scheme: dark)').matches;document.documentElement.classList.toggle('dark',d);document.documentElement.style.colorScheme=d?'dark':'light'}`;

import { applyTheme, THEME_STORAGE_KEY } from "../../../../apps/web/src/lib/theme";
const requested = new URLSearchParams(location.search).get("theme") === "dark" ? "dark" : "light";
// Local design-review origin only: keep the provider and the requested board in sync.
localStorage.setItem(THEME_STORAGE_KEY, requested);
applyTheme(requested);
void import("./gallery");

import { INITIAL_THEME_SCRIPT } from "../../../apps/web/src/lib/theme";
// Execute exactly the production startup script before mounting any React controls.
const boot = document.createElement("script");
boot.textContent = INITIAL_THEME_SCRIPT;
document.head.appendChild(boot);
window.__appearanceBeforeMount = {dark:document.documentElement.classList.contains("dark"), scheme:document.documentElement.style.colorScheme};
void import("./gallery");

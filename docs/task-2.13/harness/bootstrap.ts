import { INITIAL_THEME_SCRIPT } from "../../../apps/web/src/lib/theme";
const boot = document.createElement("script");
boot.textContent = INITIAL_THEME_SCRIPT;
document.head.appendChild(boot);
void import("./gallery");

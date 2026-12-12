// Physical fixture only: apply the same theme logic without an inline script.
import { applyTheme, readTheme } from "../../../apps/web/src/lib/theme";
applyTheme(readTheme());
void import("./gallery");

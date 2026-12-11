import { FolderOpen, Plus } from "lucide-react";
import { t } from "../../lib/i18n/en";
import type {
  CreditBalance,
  ShellDestinations,
  ShellPage,
} from "../../lib/shell";
import { Button } from "../ui/button";
import { AccountMenu } from "./AccountMenu";
import { Brand } from "./Brand";
import { CreditChip } from "./CreditChip";

export function DesktopShell({
  active,
  destinations,
  email,
  balance,
  busy,
  onSignOut,
}: {
  active: ShellPage;
  destinations: ShellDestinations;
  email: string;
  balance: CreditBalance;
  busy: boolean;
  onSignOut: () => void;
}) {
  return (
    <div className="desktop-shell">
      <header className="shell-desktop-header">
        <div className="shell-desktop-inner">
          <Brand href={destinations.new} />
          <nav className="shell-desktop-nav" aria-label={t("shellWorkspace")}>
            <Button asChild variant="ghost" className="shell-nav-link">
              <a
                href={destinations.new}
                aria-current={active === "new" ? "page" : undefined}
              >
                <Plus aria-hidden="true" />
                {t("shellNewProject")}
              </a>
            </Button>
            <Button asChild variant="ghost" className="shell-nav-link">
              <a
                href={destinations.projects}
                aria-current={active === "projects" ? "page" : undefined}
              >
                <FolderOpen aria-hidden="true" />
                {t("shellProjects")}
              </a>
            </Button>
          </nav>
          <div className="shell-header-end">
            <CreditChip balance={balance} />
            <Button asChild className="shell-buy">
              <a
                href={destinations.credits}
                aria-current={active === "credits" ? "page" : undefined}
              >
                {t("shellBuyCredits")}
              </a>
            </Button>
            <AccountMenu
              email={email}
              accountHref={destinations.account}
              active={active === "account"}
              busy={busy}
              onSignOut={onSignOut}
            />
          </div>
        </div>
      </header>
    </div>
  );
}

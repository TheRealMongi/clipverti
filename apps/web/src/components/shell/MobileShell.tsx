import { CirclePlus, CircleUserRound, FolderOpen, Wallet } from "lucide-react";
import { t } from "../../lib/i18n/en";
import type {
  CreditBalance,
  ShellDestinations,
  ShellPage,
} from "../../lib/shell";
import { Button } from "../ui/button";
import { Brand } from "./Brand";
import { CreditChip } from "./CreditChip";

export function MobileShell({
  active,
  destinations,
  balance,
}: {
  active: ShellPage;
  destinations: ShellDestinations;
  balance: CreditBalance;
}) {
  const links = [
    {
      page: "new",
      label: t("shellNewShort"),
      accessible: t("shellNewProject"),
      Icon: CirclePlus,
    },
    {
      page: "projects",
      label: t("shellProjects"),
      accessible: t("shellProjects"),
      Icon: FolderOpen,
    },
    {
      page: "credits",
      label: t("shellCredits"),
      accessible: t("shellCredits"),
      Icon: Wallet,
    },
    {
      page: "account",
      label: t("shellAccount"),
      accessible: t("shellAccount"),
      Icon: CircleUserRound,
    },
  ] as const;
  return (
    <div className="mobile-shell">
      <header className="shell-mobile-header">
        <div className="shell-mobile-inner">
          <Brand href={destinations.new} />
          <CreditChip balance={balance} />
        </div>
      </header>
      <nav className="shell-mobile-tabs" aria-label={t("shellWorkspace")}>
        {links.map(({ page, label, accessible, Icon }) => (
          <Button
            key={page}
            asChild
            variant="ghost"
            className="shell-mobile-tab"
          >
            <a
              href={destinations[page]}
              aria-label={accessible}
              aria-current={active === page ? "page" : undefined}
            >
              <Icon aria-hidden="true" />
              <span>{label}</span>
            </a>
          </Button>
        ))}
      </nav>
    </div>
  );
}

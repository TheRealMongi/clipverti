import { Wallet } from "lucide-react";
import { t } from "../../lib/i18n/en";
import { balancePresentation, type CreditBalance } from "../../lib/shell";
import { Badge } from "../ui/badge";
import { Skeleton } from "../ui/skeleton";

export function CreditChip({ balance }: { balance: CreditBalance }) {
  const view = balancePresentation(balance);
  return (
    <Badge asChild variant="outline">
      <div
        role="status"
        className="shell-balance"
        data-balance-state={view.status}
        aria-live="polite"
        aria-busy={view.status === "loading"}
        aria-label={
          view.status === "unavailable"
            ? t("shellBalanceUnavailable")
            : undefined
        }
      >
        <Wallet aria-hidden="true" />
        {view.status === "loading" ? (
          <>
            <Skeleton className="shell-balance-placeholder" />
            <span className="sr-only">{view.text}</span>
          </>
        ) : (
          view.text
        )}
      </div>
    </Badge>
  );
}

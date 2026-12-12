"use client";
import { RefreshCw } from "lucide-react";
import { creditDisplayValue } from "@clipverti/shared/credits";
import { t } from "../../lib/i18n";
import type { QuoteView } from "../../lib/projects/use-project-quote";
import { Button } from "../ui/button";
export function CreditSummary({
  view,
  onRefresh,
}: {
  view: QuoteView;
  onRefresh: () => void;
}) {
  if (view.status === "none") return null;
  if (view.status !== "ready")
    return (
      <section
        className="credit-summary"
        aria-label={t("quoteRegion")}
        aria-busy={view.status === "loading"}
      >
        <div role={view.status === "unavailable" ? "alert" : "status"}>
          <strong>
            {view.status === "loading"
              ? t("quoteLoading")
              : t("quoteUnavailable")}
          </strong>
          <p className="credit-summary-detail">{t("quoteNoCharge")}</p>
        </div>
        <Button
          variant="outline"
          disabled={view.status === "loading"}
          onClick={onRefresh}
        >
          {view.status === "loading" ? t("quoteRefresh") : t("quoteRetry")}
        </Button>
      </section>
    );
  const quote = view.quote,
    amount = (seconds: number) =>
      t("shellCreditBalance")(creditDisplayValue(seconds));
  return (
    <section
      className="credit-summary"
      aria-label={t("quoteRegion")}
      data-affordable={quote.affordable}
    >
      <div className="credit-summary-copy" role="status" aria-live="polite">
        <strong>{t("quoteRequired")(amount(quote.requiredSeconds))}</strong>
        <p className="credit-summary-detail">
          {t("quoteBalance")(amount(quote.balanceSeconds))}
        </p>
        <p className="credit-summary-detail">
          {quote.affordable
            ? t("quoteCovered")
            : t("quoteMissing")(amount(quote.missingSeconds))}
        </p>
        <small className="credit-summary-detail credit-summary-note">
          {t("quoteFullSource")} {t("quoteNoCharge")}
        </small>
      </div>
      <Button variant="outline" onClick={onRefresh}>
        <RefreshCw aria-hidden="true" />
        {t("quoteRefresh")}
      </Button>
    </section>
  );
}

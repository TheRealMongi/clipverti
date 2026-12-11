import { t } from "./i18n/en";

export type ShellPage = "new" | "projects" | "credits" | "account";
export type ShellDestinations = Readonly<Record<ShellPage, `/${string}`>>;
export type CreditBalance =
  | { status: "loading" | "unavailable" }
  | { status: "ready"; credits: number };

export function balancePresentation(balance: CreditBalance): {
  status: "loading" | "unavailable" | "ready";
  text: string;
} {
  if (balance.status === "loading") {
    return { status: "loading", text: t("shellLoadingCredits") };
  }
  if (
    balance.status !== "ready" ||
    !Number.isSafeInteger(balance.credits) ||
    balance.credits < 0
  ) {
    return { status: "unavailable", text: t("shellCredits") };
  }
  const amount = new Intl.NumberFormat("en-US").format(balance.credits);
  return {
    status: "ready",
    text: `${amount} ${balance.credits === 1 ? t("shellCreditUnit") : t("shellCreditsUnit")}`,
  };
}

export function softwareKeyboardVisible({
  baselineHeight,
  viewportHeight,
  layoutHeight,
  scale,
  editing,
}: {
  baselineHeight: number;
  viewportHeight: number;
  layoutHeight: number;
  scale: number;
  editing: boolean;
}): boolean {
  if (
    !editing ||
    scale > 1.1 ||
    ![baselineHeight, viewportHeight, layoutHeight, scale].every(
      (value) => Number.isFinite(value) && value > 0,
    )
  ) {
    return false;
  }
  return Math.max(baselineHeight, layoutHeight) - viewportHeight > 150;
}

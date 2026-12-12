import { creditDisplayValue } from "@clipverti/shared/credits";
import { t } from "./i18n";

export type ShellPage = "new" | "projects" | "credits" | "account";
export type ShellDestinations = Readonly<Record<ShellPage, `/${string}`>>;
export type CreditBalance =
  | { status: "loading" | "unavailable" }
  | { status: "ready"; credits: number }
  | { status: "ready"; creditSeconds: number };

export function balancePresentation(balance: CreditBalance): {
  status: "loading" | "unavailable" | "ready";
  text: string;
} {
  if (balance.status === "loading") {
    return { status: "loading", text: t("shellLoadingCredits") };
  }
  if (balance.status !== "ready")
    return { status: "unavailable", text: t("shellCredits") };
  let credits: number;
  if ("creditSeconds" in balance) {
    try {
      credits = creditDisplayValue(balance.creditSeconds);
    } catch {
      return { status: "unavailable", text: t("shellCredits") };
    }
  } else {
    if (!Number.isSafeInteger(balance.credits) || balance.credits < 0)
      return { status: "unavailable", text: t("shellCredits") };
    credits = balance.credits;
  }
  return { status: "ready", text: t("shellCreditBalance")(credits) };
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

/** Minimum page scroll needed to reveal a control inside unobscured bounds. */
export function focusScrollDelta({
  targetTop,
  targetBottom,
  visibleTop,
  visibleBottom,
}: {
  targetTop: number;
  targetBottom: number;
  visibleTop: number;
  visibleBottom: number;
}): number {
  if (
    ![targetTop, targetBottom, visibleTop, visibleBottom].every(
      Number.isFinite,
    ) ||
    targetBottom < targetTop ||
    visibleBottom <= visibleTop
  )
    return 0;
  if (targetBottom - targetTop > visibleBottom - visibleTop) {
    return targetTop - visibleTop;
  }
  if (targetTop < visibleTop) return targetTop - visibleTop;
  if (targetBottom > visibleBottom) return targetBottom - visibleBottom;
  return 0;
}

/** Centre a related region, clamping the scroll so its focused control stays clear. */
export function centeredFocusScrollDelta({
  regionTop,
  regionBottom,
  ...bounds
}: {
  regionTop: number;
  regionBottom: number;
  targetTop: number;
  targetBottom: number;
  visibleTop: number;
  visibleBottom: number;
}): number {
  const fallback = focusScrollDelta(bounds);
  if (
    ![regionTop, regionBottom, ...Object.values(bounds)].every(
      Number.isFinite,
    ) ||
    regionBottom <= regionTop ||
    bounds.targetBottom < bounds.targetTop ||
    bounds.visibleBottom <= bounds.visibleTop ||
    bounds.targetBottom - bounds.targetTop >
      bounds.visibleBottom - bounds.visibleTop
  )
    return fallback;
  const centered =
    (regionTop + regionBottom - bounds.visibleTop - bounds.visibleBottom) / 2;
  return Math.min(
    bounds.targetTop - bounds.visibleTop,
    Math.max(bounds.targetBottom - bounds.visibleBottom, centered),
  );
}

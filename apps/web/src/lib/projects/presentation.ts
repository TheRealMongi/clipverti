import { t, EN_LOCALE } from "../i18n";
import type { ProjectView } from "./contracts";
export function projectStateLabel(state: ProjectView["state"]) {
  const labels = {
    waiting: "projectWaiting",
    checking: "projectCheckingLabel",
    checked: "projectChecked",
    rejected: "projectRejected",
    unconfirmed: "projectUnconfirmed",
  } as const;
  return t(labels[state]);
}
export function projectFailureText(reason: ProjectView["reason"]) {
  return t(
    reason === "too_long"
      ? "probeTooLong"
      : reason === "too_large"
        ? "uploadTooLarge"
        : reason === "changed"
          ? "probeChanged"
          : reason === "invalid_video"
            ? "probeInvalid"
            : "probeUnavailable",
  );
}
export function projectDuration(ms: number) {
  const format = new Intl.NumberFormat(EN_LOCALE, { maximumFractionDigits: 1 });
  return ms < 60000
    ? t("projectSeconds")(format.format(ms / 1000))
    : t("projectMinutes")(format.format(ms / 60000));
}
export function projectSize(bytes: number) {
  return new Intl.NumberFormat(EN_LOCALE, {
    style: "unit",
    unit: bytes >= 1000000 ? "megabyte" : "kilobyte",
    maximumFractionDigits: 1,
  }).format(bytes / (bytes >= 1000000 ? 1000000 : 1000));
}

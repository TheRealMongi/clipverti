import { Check } from "lucide-react";
import { t } from "../../lib/i18n/en";

export function StepIndicator({ current }: { current: 1 | 2 | 3 }) {
  const labels = [t("stepUpload"), t("stepPlatforms"), t("stepReview")];
  return (
    <ol className="flow-steps" aria-label={t("stepProgress")}>
      {labels.map((label, index) => (
        <li
          key={label}
          aria-current={current === index + 1 ? "step" : undefined}
          data-complete={current > index + 1}
        >
          <span className="flow-step-number" aria-hidden="true">
            {current > index + 1 ? <Check /> : index + 1}
          </span>
          <span>{label}</span>
        </li>
      ))}
    </ol>
  );
}

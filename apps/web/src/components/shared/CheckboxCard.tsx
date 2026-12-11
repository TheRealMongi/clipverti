"use client";

import type { ReactNode } from "react";
import { useId } from "react";
import { Checkbox } from "../ui/checkbox";
import { Label } from "../ui/label";

type CheckboxCardProps = {
  label: string;
  description: string;
  icon?: ReactNode;
  checked: boolean;
  disabled?: boolean;
  onCheckedChange: (checked: boolean) => void;
};
export function CheckboxCard({
  label,
  description,
  icon,
  checked,
  disabled = false,
  onCheckedChange,
}: CheckboxCardProps) {
  const id = useId();
  return (
    <Label
      htmlFor={id}
      className="checkbox-card"
      data-checked={checked}
      aria-disabled={disabled}
    >
      {icon && (
        <span className="checkbox-card-icon" aria-hidden="true">
          {icon}
        </span>
      )}
      <span className="checkbox-card-copy">
        <span className="checkbox-card-label">{label}</span>
        <span id={`${id}-description`} className="checkbox-card-description">
          {description}
        </span>
      </span>
      <Checkbox
        id={id}
        checked={checked}
        disabled={disabled}
        aria-describedby={`${id}-description`}
        onCheckedChange={(value) => onCheckedChange(value === true)}
      />
    </Label>
  );
}

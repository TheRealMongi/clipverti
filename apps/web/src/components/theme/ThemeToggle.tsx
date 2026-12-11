"use client";

import { ChevronDown, Monitor, Moon, Sun } from "lucide-react";
import { t } from "../../lib/i18n";
import { normalizeTheme } from "../../lib/theme";
import { Button } from "../ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "../ui/dropdown-menu";
import { useAppearance } from "./ThemeProvider";

export function ThemeToggle({
  labelMode = "label",
}: {
  labelMode?: "label" | "choice";
}) {
  const { choice, choose } = useAppearance();
  const choices = [
    { value: "light", label: t("themeLight"), Icon: Sun },
    { value: "dark", label: t("themeDark"), Icon: Moon },
    { value: "system", label: t("themeSystem"), Icon: Monitor },
  ] as const;
  const active = choices.find((item) => item.value === choice) ?? choices[2];
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="outline"
          className="appearance-trigger"
          aria-label={t("themeControlLabel")(active.label)}
        >
          <active.Icon aria-hidden="true" />
          <span>{labelMode === "choice" ? active.label : t("loginTheme")}</span>
          {labelMode === "label" && (
            <span className="appearance-value">{active.label}</span>
          )}
          <ChevronDown aria-hidden="true" className="appearance-chevron" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        sideOffset={8}
        collisionPadding={16}
        className="appearance-menu"
      >
        <DropdownMenuLabel>{t("loginTheme")}</DropdownMenuLabel>
        <DropdownMenuRadioGroup
          value={choice}
          onValueChange={(value) => choose(normalizeTheme(value))}
          aria-label={t("loginTheme")}
        >
          {choices.map(({ value, label, Icon }) => (
            <DropdownMenuRadioItem
              key={value}
              value={value}
              className="appearance-option"
            >
              <Icon aria-hidden="true" />
              {label}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

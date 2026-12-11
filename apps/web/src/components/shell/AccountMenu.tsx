"use client";
import {
  CircleUserRound,
  LogOut,
  Monitor,
  Moon,
  Settings2,
  Sun,
} from "lucide-react";
import { t } from "../../lib/i18n/en";
import { normalizeTheme } from "../../lib/theme";
import { useAppearance } from "../theme/ThemeProvider";
import { Avatar, AvatarFallback } from "../ui/avatar";
import { Button } from "../ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "../ui/dropdown-menu";

export function AccountMenu({
  email,
  accountHref,
  active,
  busy,
  onSignOut,
}: {
  email: string;
  accountHref: `/${string}`;
  active: boolean;
  busy: boolean;
  onSignOut: () => void;
}) {
  const { choice, choose } = useAppearance();
  const options = [
    { value: "light", label: t("themeLight"), Icon: Sun },
    { value: "dark", label: t("themeDark"), Icon: Moon },
    { value: "system", label: t("themeSystem"), Icon: Monitor },
  ] as const;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          className="shell-avatar"
          variant="outline"
          aria-label={t("shellAccount")}
          aria-current={active ? "page" : undefined}
        >
          <Avatar>
            <AvatarFallback>
              <CircleUserRound aria-hidden="true" />
            </AvatarFallback>
          </Avatar>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        sideOffset={10}
        collisionPadding={16}
        className="shell-account-menu"
      >
        <DropdownMenuLabel className="shell-menu-identity">
          <strong>{t("shellYourAccount")}</strong>
          <span>{email}</span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild className="shell-menu-row">
          <a href={accountHref}>
            <Settings2 aria-hidden="true" />
            {t("accountTitle")}
          </a>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuLabel>{t("loginTheme")}</DropdownMenuLabel>
        <DropdownMenuRadioGroup
          value={choice}
          onValueChange={(value) => choose(normalizeTheme(value))}
          aria-label={t("loginTheme")}
        >
          {options.map(({ value, label, Icon }) => (
            <DropdownMenuRadioItem
              key={value}
              value={value}
              className="shell-menu-row"
            >
              <Icon aria-hidden="true" />
              {label}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          className="shell-menu-row"
          disabled={busy}
          onSelect={onSignOut}
        >
          <LogOut aria-hidden="true" />
          {busy ? t("shellSigningOut") : t("shellSignOut")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

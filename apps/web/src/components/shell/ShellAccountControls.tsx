"use client";
import { LogOut } from "lucide-react";
import { t } from "../../lib/i18n/en";
import { ThemeToggle } from "../theme/ThemeToggle";
import { Button } from "../ui/button";
import { useShellActions } from "./ShellContext";

export function ShellAccountControls() {
  const { busy, signOut } = useShellActions();
  return (
    <div className="shell-account-controls">
      <div className="shell-preference">
        <span>{t("loginTheme")}</span>
        <ThemeToggle labelMode="choice" />
      </div>
      <Button
        type="button"
        variant="outline"
        className="shell-sign-out"
        disabled={busy}
        onClick={() => void signOut()}
      >
        <LogOut aria-hidden="true" />
        {busy ? t("shellSigningOut") : t("shellSignOut")}
      </Button>
    </div>
  );
}

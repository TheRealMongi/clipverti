"use client";
import { createContext, useContext } from "react";
export const ShellContext = createContext<{
  busy: boolean;
  signOut: () => Promise<void>;
} | null>(null);
export function useShellActions() {
  const value = useContext(ShellContext);
  if (!value) throw new Error("Shell actions require ResponsiveShell");
  return value;
}

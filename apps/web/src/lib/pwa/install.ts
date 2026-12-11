export interface InstallEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<unknown>;
}
export function installEvent(event: Event): InstallEvent | null {
  if (
    !("prompt" in event) ||
    typeof event.prompt !== "function" ||
    !("userChoice" in event) ||
    !event.userChoice ||
    typeof event.userChoice !== "object" ||
    !("then" in event.userChoice) ||
    typeof event.userChoice.then !== "function"
  )
    return null;
  return event as InstallEvent;
}
export function installOutcome(value: unknown): "accepted" | "dismissed" {
  if (
    value &&
    typeof value === "object" &&
    "outcome" in value &&
    (value.outcome === "accepted" || value.outcome === "dismissed")
  )
    return value.outcome;
  throw new Error("Installation outcome unavailable");
}
export function iosDevice(
  userAgent: string,
  platform: string,
  touchPoints: number,
): boolean {
  return (
    /iPad|iPhone|iPod/.test(userAgent) ||
    (platform === "MacIntel" && touchPoints > 1)
  );
}

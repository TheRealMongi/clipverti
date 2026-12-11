import { describe, expect, it } from "vitest";
import { installEvent, installOutcome, iosDevice } from "./install";

describe("installation capability and response boundaries", () => {
  it("does not accept an ordinary event as a native installer", () => {
    expect(installEvent(new Event("beforeinstallprompt"))).toBeNull();
    const event = Object.assign(new Event("beforeinstallprompt"), {
      prompt: async () => {},
      userChoice: Promise.resolve({ outcome: "dismissed" }),
    });
    expect(installEvent(event)).toBe(event);
    expect(
      installEvent(
        Object.assign(new Event("beforeinstallprompt"), {
          prompt: "not callable",
          userChoice: {},
        }),
      ),
    ).toBeNull();
  });
  it("accepts only the two browser outcomes without treating acceptance as installation", () => {
    expect(installOutcome({ outcome: "accepted" })).toBe("accepted");
    expect(installOutcome({ outcome: "dismissed" })).toBe("dismissed");
    expect(() => installOutcome({ outcome: "installed" })).toThrow();
    expect(() => installOutcome(null)).toThrow();
  });
  it("provides iPhone/iPad guidance without misclassifying a normal Mac", () => {
    expect(iosDevice("iPhone", "iPhone", 5)).toBe(true);
    expect(iosDevice("Macintosh", "MacIntel", 5)).toBe(true);
    expect(iosDevice("Macintosh", "MacIntel", 0)).toBe(false);
    expect(iosDevice("Android", "Linux", 5)).toBe(false);
  });
});

import { runInNewContext } from "node:vm";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  applyTheme,
  INITIAL_THEME_SCRIPT,
  normalizeTheme,
  readTheme,
  resolveTheme,
  THEME_STORAGE_KEY,
} from "./theme";

afterEach(() => vi.unstubAllGlobals());

describe("appearance initialization", () => {
  it.each([
    [null, true, "dark"],
    [null, false, "light"],
    ["light", true, "light"],
    ["dark", false, "dark"],
    ["system", true, "dark"],
    ["unexpected", true, "dark"],
  ])(
    "applies saved %s / device dark %s before hydration",
    (saved, systemDark, expected) => {
      const changes: unknown[] = [];
      const style: { colorScheme?: string } = {};
      runInNewContext(INITIAL_THEME_SCRIPT, {
        localStorage: { getItem: () => saved },
        matchMedia: () => ({ matches: systemDark }),
        document: {
          documentElement: {
            classList: { toggle: (...args: unknown[]) => changes.push(args) },
            style,
          },
        },
      });
      expect(changes).toEqual([["dark", expected === "dark"]]);
      expect(style.colorScheme).toBe(expected);
    },
  );
  it("follows device appearance before hydration when storage is denied", () => {
    const style: { colorScheme?: string } = {};
    const toggle = vi.fn();
    runInNewContext(INITIAL_THEME_SCRIPT, {
      localStorage: {
        getItem: () => {
          throw Error("denied");
        },
      },
      matchMedia: () => ({ matches: true }),
      document: { documentElement: { classList: { toggle }, style } },
    });
    expect(toggle).toHaveBeenCalledWith("dark", true);
    expect(style.colorScheme).toBe("dark");
  });
  it("uses the same key and normalization in the hydrated reader", () => {
    const getItem = vi.fn().mockReturnValue("dark");
    vi.stubGlobal("localStorage", { getItem });
    expect(readTheme()).toBe("dark");
    expect(getItem).toHaveBeenCalledWith(THEME_STORAGE_KEY);
    getItem.mockReturnValue("invalid");
    expect(readTheme()).toBe("system");
    getItem.mockImplementation(() => {
      throw Error("denied");
    });
    expect(readTheme()).toBe("system");
  });
  it("does not let system changes override explicit choices", () => {
    expect(resolveTheme("light", true)).toBe("light");
    expect(resolveTheme("dark", false)).toBe("dark");
    expect(resolveTheme("system", true)).toBe("dark");
    expect(normalizeTheme(undefined)).toBe("system");
  });
  it("updates both root class and native control scheme together", () => {
    const toggle = vi.fn();
    const style: { colorScheme?: string } = {};
    vi.stubGlobal("matchMedia", () => ({ matches: true }));
    vi.stubGlobal("document", {
      documentElement: { classList: { toggle }, style },
    });
    expect(applyTheme("system")).toBe("dark");
    expect(toggle).toHaveBeenLastCalledWith("dark", true);
    expect(style.colorScheme).toBe("dark");
    expect(applyTheme("light")).toBe("light");
    expect(toggle).toHaveBeenLastCalledWith("dark", false);
    expect(style.colorScheme).toBe("light");
  });
});

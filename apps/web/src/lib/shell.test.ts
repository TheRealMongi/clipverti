import { describe, expect, it } from "vitest";
import {
  balancePresentation,
  centeredFocusScrollDelta,
  focusScrollDelta,
  softwareKeyboardVisible,
} from "./shell";

describe("shell balance display", () => {
  it("distinguishes unavailable and loading from a genuine zero", () => {
    expect(balancePresentation({ status: "loading" }).status).toBe("loading");
    expect(balancePresentation({ status: "unavailable" })).toEqual({
      status: "unavailable",
      text: "Credits",
    });
    expect(balancePresentation({ status: "ready", credits: 0 })).toEqual({
      status: "ready",
      text: "0 credits",
    });
    expect(balancePresentation({ status: "ready", credits: 1 }).text).toBe(
      "1 credit",
    );
    expect(balancePresentation({ status: "ready", credits: 1234 }).text).toBe(
      "1,234 credits",
    );
  });
  it.each([
    -1,
    1.5,
    Number.NaN,
    Number.POSITIVE_INFINITY,
    Number.MAX_SAFE_INTEGER + 1,
  ])("does not invent a valid balance for %s", (credits) => {
    expect(balancePresentation({ status: "ready", credits }).status).toBe(
      "unavailable",
    );
  });
});

describe("software keyboard navigation clearance", () => {
  const normal = {
    baselineHeight: 844,
    layoutHeight: 844,
    viewportHeight: 844,
    scale: 1,
    editing: true,
  };
  it("only hides bottom chrome for an editable field with a keyboard-sized reduction", () => {
    expect(softwareKeyboardVisible(normal)).toBe(false);
    expect(softwareKeyboardVisible({ ...normal, viewportHeight: 500 })).toBe(
      true,
    );
    expect(softwareKeyboardVisible({ ...normal, viewportHeight: 694 })).toBe(
      false,
    );
    expect(
      softwareKeyboardVisible({
        ...normal,
        viewportHeight: 500,
        editing: false,
      }),
    ).toBe(false);
  });
  it("handles Android's resized layout viewport and ignores pinch zoom", () => {
    expect(
      softwareKeyboardVisible({
        ...normal,
        layoutHeight: 500,
        viewportHeight: 500,
      }),
    ).toBe(true);
    expect(
      softwareKeyboardVisible({ ...normal, scale: 2, viewportHeight: 400 }),
    ).toBe(false);
  });
  it.each([0, -1, Number.NaN, Number.POSITIVE_INFINITY])(
    "ignores invalid viewport measurement %s",
    (viewportHeight) => {
      expect(softwareKeyboardVisible({ ...normal, viewportHeight })).toBe(
        false,
      );
    },
  );
});

describe("focused content clearance from fixed desktop chrome", () => {
  it.each([
    [100, 148, 72, 487, 0],
    [526.5, 574.5, 72, 487, 87.5],
    [30, 78, 72, 487, -42],
    [562, 610, 72, 585, 25],
    [72, 487, 72, 487, 0],
    [0, 800, 72, 487, -72],
    [100, 148, 72, 50, 0],
    [200, 100, 72, 487, 0],
    [Number.NaN, 100, 72, 487, 0],
    [0, Number.POSITIVE_INFINITY, 72, 487, 0],
  ])(
    "reveals %s..%s inside %s..%s with delta %s",
    (targetTop, targetBottom, visibleTop, visibleBottom, expected) => {
      expect(
        focusScrollDelta({
          targetTop,
          targetBottom,
          visibleTop,
          visibleBottom,
        }),
      ).toBe(expected);
    },
  );
});

describe("centering a focused control's related region", () => {
  it.each([
    [278.5, 670.5, 526.5, 574.5, 72, 787, 45],
    [278.5, 670.5, 526.5, 574.5, 72, 487, 195],
    [278.5, 670.5, 526.5, 574.5, 72, 387, 245],
    [278.5, 670.5, 526.5, 574.5, 72, 237, 337.5],
    [83.5, 475.5, 331.5, 379.5, 72, 487, 0],
    [0, 100, 20, 68, 72, 487, -229.5],
    [Number.NaN, 670.5, 526.5, 574.5, 72, 487, 87.5],
    [10, 10, 526.5, 574.5, 72, 487, 87.5],
    [0, 800, 0, 800, 72, 487, -72],
    [0, 800, 0, 48, 72, 50, 0],
  ])(
    "centres or safely clamps region %s..%s",
    (regionTop, regionBottom, targetTop, targetBottom, visibleTop, visibleBottom, expected) => {
      expect(
        centeredFocusScrollDelta({
          regionTop,
          regionBottom,
          targetTop,
          targetBottom,
          visibleTop,
          visibleBottom,
        }),
      ).toBe(expected);
    },
  );
});

describe("live integer-second credit balance presentation", () => {
  it("converts ledger seconds rather than labelling them whole credits", () => {
    expect(
      balancePresentation({ status: "ready", creditSeconds: 60 }).text,
    ).toBe("1 credit");
    expect(
      balancePresentation({ status: "ready", creditSeconds: 75 }).text,
    ).toBe("1.25 credits");
    expect(
      balancePresentation({ status: "ready", creditSeconds: 61 }).text,
    ).toBe("1.0167 credits");
    expect(
      balancePresentation({ status: "ready", creditSeconds: 0 }).text,
    ).toBe("0 credits");
  });
  it.each([-1, 0.1, Number.NaN, Number.MAX_SAFE_INTEGER + 1])(
    "rejects invalid source-second balance %s",
    (creditSeconds) => {
      expect(
        balancePresentation({ status: "ready", creditSeconds }).status,
      ).toBe("unavailable");
    },
  );
});

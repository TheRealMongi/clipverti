import { describe, expect, it } from "vitest";
import { PLATFORM_PRESET_VERSION } from "./platforms";
import {
  projectSelectionSchema,
  selectionWriteSchema,
  selectionFromDraft,
  advancedDraft,
  selectionLengthBounds,
  EMPTY_PROJECT_SELECTION,
} from "./selection";
describe("project-specific platform choices", () => {
  it("starts with no destinations and automatic settings", () => {
    expect(EMPTY_PROJECT_SELECTION).toEqual({
      platforms: [],
      advanced: { mode: "automatic" },
    });
    expect(advancedDraft(EMPTY_PROJECT_SELECTION)).toEqual({
      custom: false,
      minimum: "20",
      maximum: "90",
      count: "10",
    });
  });
  it("normalizes destination order while rejecting duplicates and unknown IDs", () => {
    expect(
      projectSelectionSchema.parse({
        platforms: ["x", "tiktok"],
        advanced: { mode: "automatic" },
      }).platforms,
    ).toEqual(["tiktok", "x"]);
    for (const platforms of [
      ["x", "x"],
      ["twitter"],
      ["__proto__"],
      Array(7).fill("tiktok"),
    ])
      expect(
        projectSelectionSchema.safeParse({
          platforms,
          advanced: { mode: "automatic" },
        }).success,
      ).toBe(false);
  });
  it("ignores invalid hidden custom draft numbers when automatic is selected", () => {
    expect(
      selectionFromDraft(["x"], {
        custom: false,
        minimum: "",
        maximum: "bad",
        count: "-1",
      }).success,
    ).toBe(true);
  });
  it.each(["", "20.5", "1e1", " 20", "Infinity", "-20"])(
    "rejects custom number text %s",
    (minimum) => {
      expect(
        selectionFromDraft(["x"], {
          custom: true,
          minimum,
          maximum: "90",
          count: "10",
        }).success,
      ).toBe(false);
    },
  );
  it("round-trips valid custom settings and supports at most10requested clips", () => {
    const value = projectSelectionSchema.parse({
      platforms: ["linkedin"],
      advanced: {
        mode: "custom",
        minSeconds: 30,
        maxSeconds: 60,
        requestedClips: 4,
      },
    });
    const parsed = selectionFromDraft(value.platforms, advancedDraft(value));
    if (!parsed.success) throw Error("Valid custom draft rejected");
    expect(parsed.data).toEqual(value);
    for (const requestedClips of [0, 11, 2.5])
      expect(
        projectSelectionSchema.safeParse({
          ...value,
          advanced: { ...value.advanced, requestedClips },
        }).success,
      ).toBe(false);
  });
  it("rejects reversed or out-of-recommendation ranges", () => {
    for (const [minSeconds, maxSeconds] of [
      [19, 40],
      [40, 91],
      [60, 30],
    ])
      expect(
        projectSelectionSchema.safeParse({
          platforms: ["tiktok"],
          advanced: {
            mode: "custom",
            minSeconds,
            maxSeconds,
            requestedClips: 1,
          },
        }).success,
      ).toBe(false);
    expect(selectionLengthBounds(["tiktok", "x"])).toEqual({
      minSeconds: 20,
      maxSeconds: 90,
    });
  });
  it("does not persist a hidden custom field in automatic mode", () => {
    expect(
      projectSelectionSchema.safeParse({
        platforms: [],
        advanced: { mode: "automatic", requestedClips: 10 },
      }).success,
    ).toBe(false);
  });
  it("requires a known preset version and bounded optimistic revision", () => {
    expect(
      selectionWriteSchema.safeParse({
        revision: 0,
        presetVersion: PLATFORM_PRESET_VERSION,
        selection: EMPTY_PROJECT_SELECTION,
      }).success,
    ).toBe(true);
    for (const revision of [-1, 0.5, 2147483647])
      expect(
        selectionWriteSchema.safeParse({
          revision,
          presetVersion: PLATFORM_PRESET_VERSION,
          selection: EMPTY_PROJECT_SELECTION,
        }).success,
      ).toBe(false);
    expect(
      selectionWriteSchema.safeParse({
        revision: 0,
        presetVersion: "old",
        selection: EMPTY_PROJECT_SELECTION,
      }).success,
    ).toBe(false);
  });
});

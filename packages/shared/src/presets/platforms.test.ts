import { describe, expect, it } from "vitest";
import {
  PLATFORM_IDS,
  PLATFORM_REVIEW,
  platformIdSchema,
  platformPresetSchema,
  platformPresets,
  platformSources,
  getPlatformPreset,
  platformReviewIsCurrent,
} from "./platforms";

describe("verified platform export presets", () => {
  it("provides exactly the six requested platform identities", () => {
    expect(Object.keys(platformPresets)).toEqual([...PLATFORM_IDS]);
    for (const invalid of [
      "youtube",
      "twitter",
      "instagram",
      "__proto__",
      null,
      [],
      {},
    ])
      expect(() => getPlatformPreset(invalid)).toThrow();
  });
  it.each(PLATFORM_IDS)("has a complete, usable %s preset", (id) => {
    const p = getPlatformPreset(id);
    expect(platformIdSchema.parse(id)).toBe(id);
    for (const field of [
      "aspectRatio",
      "targetClipLengthMs",
      "safeZoneMargins",
      "captionStyle",
      "titleStyle",
      "hashtagStyle",
      "compatibility",
      "output",
      "labelKey",
    ]) {
      const incomplete = structuredClone(p);
      Reflect.deleteProperty(incomplete, field);
      expect(platformPresetSchema.safeParse(incomplete).success).toBe(false);
    }
    expect(p.output.width * 16).toBe(p.output.height * 9);
    expect(p.targetClipLengthMs.min).toBeGreaterThanOrEqual(20000);
    expect(p.targetClipLengthMs.max).toBeLessThanOrEqual(90000);
    expect(p.targetClipLengthMs.max).toBeLessThanOrEqual(
      p.compatibility.maxDurationMs,
    );
    expect(
      p.captionStyle.fontSizeHeightRatio * p.captionStyle.maxLines * 1.4,
    ).toBeLessThan(1 - p.safeZoneMargins.top - p.safeZoneMargins.bottom);
    for (const source of p.compatibility.sources)
      expect(platformSources[source].url).toMatch(/^https:\/\//);
  });
  it("keeps X within the non-Premium duration and portrait resolution envelope", () => {
    const p = platformPresets.x;
    expect(p.compatibility.maxDurationMs).toBe(140000);
    expect(p.output).toMatchObject({ width: 720, height: 1280 });
    expect(
      platformPresetSchema.safeParse({
        ...p,
        output: { ...p.output, width: 1080, height: 1920 },
      }).success,
    ).toBe(false);
  });
  it("retains Facebook's conservative API envelope without treating it as the manual-upload maximum", () => {
    expect(platformPresets.facebook.compatibility).toMatchObject({
      basis: "documented-api-envelope",
      maxDurationMs: 90000,
    });
    expect(platformPresets.facebook.compatibility.sources).toContain(
      "facebook-manual",
    );
  });
  it("uses the current three-minute Shorts classification instead of the old60second ceiling", () => {
    expect(platformPresets["youtube-shorts"].compatibility.maxDurationMs).toBe(
      180000,
    );
    expect(platformPresets["youtube-shorts"].targetClipLengthMs.max).toBe(
      90000,
    );
  });
  it("rejects inverted, out-of-protocol and out-of-envelope clip ranges", () => {
    const p = platformPresets.facebook;
    for (const range of [
      { min: 90000, max: 20000 },
      { min: 1000, max: 30000 },
      { min: 20000, max: 91000 },
    ])
      expect(
        platformPresetSchema.safeParse({ ...p, targetClipLengthMs: range })
          .success,
      ).toBe(false);
    expect(
      platformPresetSchema.safeParse({
        ...p,
        compatibility: { ...p.compatibility, maxDurationMs: 30000 },
      }).success,
    ).toBe(false);
  });
  it("rejects mismatched geometry and caption margins that consume the usable area", () => {
    const p = platformPresets.tiktok;
    expect(
      platformPresetSchema.safeParse({
        ...p,
        output: { ...p.output, width: 1082 },
      }).success,
    ).toBe(false);
    for (const margins of [
      { top: -0.1, right: 0.1, bottom: 0.2, left: 0.1 },
      { top: 0.4, right: 0.1, bottom: 0.4, left: 0.1 },
      { top: 0.1, right: 0.4, bottom: 0.2, left: 0.4 },
    ])
      expect(
        platformPresetSchema.safeParse({ ...p, safeZoneMargins: margins })
          .success,
      ).toBe(false);
  });
  it("keeps product choices distinct from platform guarantees and rejects undeclared metadata", () => {
    for (const p of Object.values(platformPresets)) {
      expect(p.safeZoneBasis).toBe("clipverti-conservative");
      expect(p.titleStyle.unsupportedClaims).toBe(false);
      expect(
        platformPresetSchema.safeParse({ ...p, guaranteedVisibility: true })
          .success,
      ).toBe(false);
    }
  });
  it("refuses an export budget that cannot fit the verified upload limit", () => {
    const p = platformPresets["instagram-reels"];
    expect(p.compatibility.maxFileBytes).toBe(300000000);
    expect(
      platformPresetSchema.safeParse({
        ...p,
        compatibility: { ...p.compatibility, maxFileBytes: 1000000 },
      }).success,
    ).toBe(false);
  });
  it("freezes shared configuration deeply so another request cannot change a preset", () => {
    const p = platformPresets.tiktok;
    for (const value of [
      platformPresets,
      p,
      p.output,
      p.aspectRatio,
      p.targetClipLengthMs,
      p.safeZoneMargins,
      p.captionStyle,
      p.titleStyle,
      p.hashtagStyle,
      p.compatibility,
      p.compatibility.sources,
      platformSources,
      platformSources["tiktok-media"],
    ])
      expect(Object.isFrozen(value)).toBe(true);
    expect(Reflect.set(p.output, "width", 2)).toBe(false);
    expect(getPlatformPreset("tiktok").output.width).toBe(1080);
  });
  it("fails the build review gate at the quarterly deadline and rejects invalid clocks", () => {
    const start = Date.parse(`${PLATFORM_REVIEW.reviewedOn}T00:00:00Z`),
      due = Date.parse(`${PLATFORM_REVIEW.nextReviewOn}T00:00:00Z`);
    expect(platformReviewIsCurrent(start - 1)).toBe(false);
    expect(platformReviewIsCurrent(start)).toBe(true);
    expect(platformReviewIsCurrent(due - 1)).toBe(true);
    expect(platformReviewIsCurrent(due)).toBe(false);
    expect(() => platformReviewIsCurrent(Number.NaN)).toThrow();
    expect(() => platformReviewIsCurrent(-1)).toThrow();
  });
  it("requires the stored source review to be current when CI runs", () => {
    expect(platformReviewIsCurrent()).toBe(true);
  });
});

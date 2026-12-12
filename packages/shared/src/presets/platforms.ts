import { z } from "zod";

export const PLATFORM_IDS = [
  "tiktok",
  "instagram-reels",
  "facebook",
  "youtube-shorts",
  "x",
  "linkedin",
] as const;
export const platformIdSchema = z.enum(PLATFORM_IDS);
export type PlatformId = z.infer<typeof platformIdSchema>;
export const platformLabelKeys = {
  tiktok: "platformTikTok",
  "instagram-reels": "platformInstagramReels",
  facebook: "platformFacebook",
  "youtube-shorts": "platformYouTubeShorts",
  x: "platformX",
  linkedin: "platformLinkedIn",
} as const;
const sourceIds = [
  "tiktok-media",
  "instagram-media",
  "facebook-reels-api",
  "facebook-manual",
  "youtube-shorts",
  "youtube-encoding",
  "x-video",
  "linkedin-video",
  "tiktok-overlays",
  "meta-overlays",
  "youtube-overlays",
] as const;
const sourceIdSchema = z.enum(sourceIds);
const sourceSchema = z
  .object({
    url: z.url().startsWith("https://"),
    scope: z.enum([
      "upload-rules",
      "manual-upload-context",
      "encoding-guidance",
      "overlay-guidance",
    ]),
  })
  .strict()
  .readonly();
export const platformSources = z
  .record(sourceIdSchema, sourceSchema)
  .readonly()
  .parse({
    "tiktok-media": {
      url: "https://developers.tiktok.com/docs/en/content-posting-api-media-transfer-guide",
      scope: "upload-rules",
    },
    "instagram-media": {
      url: "https://developers.facebook.com/documentation/instagram-platform/instagram-graph-api/reference/ig-user/media",
      scope: "upload-rules",
    },
    "facebook-reels-api": {
      url: "https://developers.facebook.com/documentation/video-api/guides/reels-publishing",
      scope: "upload-rules",
    },
    "facebook-manual": {
      url: "https://about.fb.com/news/2025/06/making-it-easier-create-videos-facebook/",
      scope: "manual-upload-context",
    },
    "youtube-shorts": {
      url: "https://support.google.com/youtube/answer/15424877?hl=en",
      scope: "upload-rules",
    },
    "youtube-encoding": {
      url: "https://support.google.com/youtube/answer/1722171?hl=en",
      scope: "encoding-guidance",
    },
    "x-video": {
      url: "https://help.x.com/en/using-x/x-videos",
      scope: "upload-rules",
    },
    "linkedin-video": {
      url: "https://www.linkedin.com/help/linkedin/answer/a7174587",
      scope: "upload-rules",
    },
    "tiktok-overlays": {
      url: "https://ads.tiktok.com/resources/help/article/tiktok-auction-in-feed-ads?lang=en",
      scope: "overlay-guidance",
    },
    "meta-overlays": {
      url: "https://business-auth.facebook.com/business/ads-guide/update/video/facebook-facebook-reels/outcome-leads",
      scope: "overlay-guidance",
    },
    "youtube-overlays": {
      url: "https://support.google.com/youtube/answer/16215842?hl=en",
      scope: "overlay-guidance",
    },
  });
export const PLATFORM_PRESET_VERSION = "2026-12-12.1";
export const PLATFORM_REVIEW = Object.freeze({
  reviewedOn: "2026-12-12",
  nextReviewOn: "2027-03-12",
});
const rangeSchema = z
  .object({
    min: z.number().int().positive(),
    max: z.number().int().positive(),
  })
  .strict()
  .refine((v) => v.min <= v.max)
  .readonly();
const margin = z.number().min(0).max(0.45);
const marginsSchema = z
  .object({ top: margin, right: margin, bottom: margin, left: margin })
  .strict()
  .refine((v) => v.left + v.right <= 0.5 && v.top + v.bottom <= 0.6)
  .readonly();
export const platformPresetSchema = z
  .object({
    labelKey: z.enum(Object.values(platformLabelKeys)),
    aspectRatio: z
      .object({ width: z.literal(9), height: z.literal(16) })
      .strict()
      .readonly(),
    targetClipLengthMs: rangeSchema,
    output: z
      .object({
        width: z.number().int().positive().multipleOf(2),
        height: z.number().int().positive().multipleOf(2),
        fps: z.literal(30),
        container: z.literal("mp4"),
        videoCodec: z.literal("h264"),
        pixelFormat: z.literal("yuv420p"),
        audioCodec: z.literal("aac"),
        audioSampleRateHz: z.literal(48000),
        audioChannels: z.literal(2),
        audioBitrateBps: z.literal(128000),
        maxVideoBitrateBps: z.literal(8000000),
        fastStart: z.literal(true),
        progressive: z.literal(true),
        closedGopSeconds: z.literal(2),
      })
      .strict()
      .readonly(),
    safeZoneMargins: marginsSchema,
    safeZoneBasis: z.literal("clipverti-conservative"),
    captionStyle: z
      .object({
        id: z.literal("clear-word-highlight"),
        fontFamily: z.literal("Inter"),
        fontWeight: z.literal(700),
        maxLines: z.literal(2),
        fontSizeHeightRatio: z.number().positive().max(0.05),
        anchor: z.literal("safe-area-bottom"),
        highlight: z.literal("current-word"),
        textCase: z.literal("sentence"),
        background: z.literal("contrast-panel"),
      })
      .strict()
      .readonly(),
    titleStyle: z
      .object({
        tone: z.enum([
          "conversational",
          "clear",
          "curiosity",
          "concise",
          "professional",
        ]),
        maxCharacters: z.number().int().min(20).max(200),
        unsupportedClaims: z.literal(false),
      })
      .strict()
      .readonly(),
    hashtagStyle: z
      .object({
        maxCount: z.number().int().min(0).max(5),
        relevance: z.literal("topic-only"),
        case: z.literal("PascalCase"),
        placement: z.literal("end"),
      })
      .strict()
      .readonly(),
    compatibility: z
      .object({
        basis: z.enum([
          "documented-api-envelope",
          "manual-upload",
          "shorts-classification",
        ]),
        minDurationMs: z.number().int().nonnegative().nullable(),
        maxDurationMs: z.number().int().positive(),
        minFileBytes: z.number().int().positive().nullable(),
        maxFileBytes: z.number().int().positive().nullable(),
        maxPortraitWidth: z.number().int().positive().nullable(),
        maxPortraitHeight: z.number().int().positive().nullable(),
        sources: z.array(sourceIdSchema).min(1).readonly(),
      })
      .strict()
      .readonly(),
  })
  .strict()
  .superRefine((p, ctx) => {
    const fail = (message: string) => ctx.addIssue({ code: "custom", message });
    if (
      p.output.width * p.aspectRatio.height !==
      p.output.height * p.aspectRatio.width
    )
      fail("Output dimensions must match the selected aspect ratio");
    if (p.targetClipLengthMs.min < 20000 || p.targetClipLengthMs.max > 90000)
      fail("Keep the validated Clipverti20–90second selection range");
    if (
      p.targetClipLengthMs.min < (p.compatibility.minDurationMs ?? 0) ||
      p.targetClipLengthMs.max > p.compatibility.maxDurationMs
    )
      fail("Clip range exceeds the verified platform envelope");
    if (
      p.compatibility.maxPortraitWidth !== null &&
      p.output.width > p.compatibility.maxPortraitWidth
    )
      fail("Output width exceeds the verified envelope");
    if (
      p.compatibility.maxPortraitHeight !== null &&
      p.output.height > p.compatibility.maxPortraitHeight
    )
      fail("Output height exceeds the verified envelope");
    const estimatedBytes = Math.ceil(
      (((p.output.maxVideoBitrateBps + p.output.audioBitrateBps) *
        p.targetClipLengthMs.max) /
        8000) *
        1.05,
    );
    if (
      p.compatibility.maxFileBytes !== null &&
      estimatedBytes > p.compatibility.maxFileBytes
    )
      fail("Configured bitrate budget exceeds the verified file limit");
  })
  .readonly();
export type PlatformPreset = z.infer<typeof platformPresetSchema>;
const base = {
  aspectRatio: { width: 9, height: 16 },
  targetClipLengthMs: { min: 20000, max: 90000 },
  output: {
    width: 1080,
    height: 1920,
    fps: 30,
    container: "mp4",
    videoCodec: "h264",
    pixelFormat: "yuv420p",
    audioCodec: "aac",
    audioSampleRateHz: 48000,
    audioChannels: 2,
    audioBitrateBps: 128000,
    maxVideoBitrateBps: 8000000,
    fastStart: true,
    progressive: true,
    closedGopSeconds: 2,
  },
  safeZoneBasis: "clipverti-conservative",
  captionStyle: {
    id: "clear-word-highlight",
    fontFamily: "Inter",
    fontWeight: 700,
    maxLines: 2,
    fontSizeHeightRatio: 0.025,
    anchor: "safe-area-bottom",
    highlight: "current-word",
    textCase: "sentence",
    background: "contrast-panel",
  },
  hashtagStyle: {
    maxCount: 3,
    relevance: "topic-only",
    case: "PascalCase",
    placement: "end",
  },
} as const;
const metaMargins = { top: 0.14, right: 0.16, bottom: 0.35, left: 0.08 };
const ordinaryMargins = { top: 0.1, right: 0.1, bottom: 0.2, left: 0.1 };
export const platformPresets = z
  .record(platformIdSchema, platformPresetSchema)
  .superRefine((all, ctx) => {
    for (const id of PLATFORM_IDS)
      if (all[id].labelKey !== platformLabelKeys[id])
        ctx.addIssue({
          code: "custom",
          message: "Platform label does not match its identity",
          path: [id, "labelKey"],
        });
  })
  .readonly()
  .parse({
    tiktok: {
      ...base,
      labelKey: platformLabelKeys.tiktok,
      safeZoneMargins: { top: 0.15, right: 0.2, bottom: 0.35, left: 0.08 },
      titleStyle: {
        tone: "conversational",
        maxCharacters: 100,
        unsupportedClaims: false,
      },
      compatibility: {
        basis: "documented-api-envelope",
        minDurationMs: null,
        maxDurationMs: 180000,
        minFileBytes: null,
        maxFileBytes: 4000000000,
        maxPortraitWidth: 4096,
        maxPortraitHeight: 4096,
        sources: ["tiktok-media", "tiktok-overlays"],
      },
    },
    "instagram-reels": {
      ...base,
      labelKey: platformLabelKeys["instagram-reels"],
      safeZoneMargins: metaMargins,
      titleStyle: {
        tone: "clear",
        maxCharacters: 100,
        unsupportedClaims: false,
      },
      compatibility: {
        basis: "documented-api-envelope",
        minDurationMs: 3000,
        maxDurationMs: 900000,
        minFileBytes: null,
        maxFileBytes: 300000000,
        maxPortraitWidth: 1920,
        maxPortraitHeight: null,
        sources: ["instagram-media", "meta-overlays"],
      },
    },
    facebook: {
      ...base,
      labelKey: platformLabelKeys.facebook,
      safeZoneMargins: metaMargins,
      titleStyle: {
        tone: "conversational",
        maxCharacters: 100,
        unsupportedClaims: false,
      },
      compatibility: {
        basis: "documented-api-envelope",
        minDurationMs: 3000,
        maxDurationMs: 90000,
        minFileBytes: null,
        maxFileBytes: null,
        maxPortraitWidth: null,
        maxPortraitHeight: null,
        sources: ["facebook-reels-api", "facebook-manual", "meta-overlays"],
      },
    },
    "youtube-shorts": {
      ...base,
      labelKey: platformLabelKeys["youtube-shorts"],
      safeZoneMargins: { top: 0.12, right: 0.18, bottom: 0.3, left: 0.08 },
      titleStyle: {
        tone: "curiosity",
        maxCharacters: 90,
        unsupportedClaims: false,
      },
      compatibility: {
        basis: "shorts-classification",
        minDurationMs: null,
        maxDurationMs: 180000,
        minFileBytes: null,
        maxFileBytes: null,
        maxPortraitWidth: null,
        maxPortraitHeight: null,
        sources: ["youtube-shorts", "youtube-encoding", "youtube-overlays"],
      },
    },
    x: {
      ...base,
      labelKey: platformLabelKeys.x,
      output: { ...base.output, width: 720, height: 1280 },
      safeZoneMargins: ordinaryMargins,
      titleStyle: {
        tone: "concise",
        maxCharacters: 180,
        unsupportedClaims: false,
      },
      hashtagStyle: { ...base.hashtagStyle, maxCount: 2 },
      compatibility: {
        basis: "manual-upload",
        minDurationMs: null,
        maxDurationMs: 140000,
        minFileBytes: null,
        maxFileBytes: 512000000,
        maxPortraitWidth: 1200,
        maxPortraitHeight: 1900,
        sources: ["x-video"],
      },
    },
    linkedin: {
      ...base,
      labelKey: platformLabelKeys.linkedin,
      safeZoneMargins: ordinaryMargins,
      titleStyle: {
        tone: "professional",
        maxCharacters: 120,
        unsupportedClaims: false,
      },
      compatibility: {
        basis: "manual-upload",
        minDurationMs: 3000,
        maxDurationMs: 900000,
        minFileBytes: 75000,
        maxFileBytes: 5000000000,
        maxPortraitWidth: 4096,
        maxPortraitHeight: 2304,
        sources: ["linkedin-video"],
      },
    },
  });
/** Validate client IDs at the shared boundary; no silent fallback to a different platform. */
export function getPlatformPreset(id: unknown): PlatformPreset {
  return platformPresets[platformIdSchema.parse(id)];
}
/** Quarterly review is explicit; no network calls or automatic platform-policy edits at build time. */
export function platformReviewIsCurrent(now: number = Date.now()): boolean {
  z.number().int().nonnegative().parse(now);
  return (
    now >= Date.parse(`${PLATFORM_REVIEW.reviewedOn}T00:00:00Z`) &&
    now < Date.parse(`${PLATFORM_REVIEW.nextReviewOn}T00:00:00Z`)
  );
}

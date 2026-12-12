import { z } from "zod";
import {
  PLATFORM_IDS,
  PLATFORM_PRESET_VERSION,
  platformIdSchema,
  platformPresets,
  type PlatformId,
} from "./platforms";
export const REQUESTED_CLIPS = Object.freeze({ min: 1, max: 10, initial: 10 });
export function selectionLengthBounds(ids: readonly PlatformId[]) {
  const selected = ids.length ? ids : PLATFORM_IDS;
  return {
    minSeconds:
      Math.max(
        ...selected.map((id) => platformPresets[id].targetClipLengthMs.min),
      ) / 1000,
    maxSeconds:
      Math.min(
        ...selected.map((id) => platformPresets[id].targetClipLengthMs.max),
      ) / 1000,
  };
}
export const advancedSelectionSchema = z
  .discriminatedUnion("mode", [
    z.object({ mode: z.literal("automatic") }).strict(),
    z
      .object({
        mode: z.literal("custom"),
        minSeconds: z.number().int().min(20).max(90),
        maxSeconds: z.number().int().min(20).max(90),
        requestedClips: z
          .number()
          .int()
          .min(REQUESTED_CLIPS.min)
          .max(REQUESTED_CLIPS.max),
      })
      .strict()
      .refine((v) => v.minSeconds <= v.maxSeconds),
  ])
  .readonly();
export const projectSelectionSchema = z
  .object({
    platforms: z
      .array(platformIdSchema)
      .max(PLATFORM_IDS.length)
      .refine((v) => new Set(v).size === v.length)
      .transform((v) => PLATFORM_IDS.filter((id) => v.includes(id)))
      .readonly(),
    advanced: advancedSelectionSchema,
  })
  .strict()
  .superRefine((value, ctx) => {
    if (value.advanced.mode === "custom") {
      const bounds = selectionLengthBounds(value.platforms);
      if (
        value.advanced.minSeconds < bounds.minSeconds ||
        value.advanced.maxSeconds > bounds.maxSeconds
      )
        ctx.addIssue({
          code: "custom",
          message: "Length range exceeds selected platform recommendations",
          path: ["advanced"],
        });
    }
  })
  .readonly();
export type ProjectSelection = z.infer<typeof projectSelectionSchema>;
export const EMPTY_PROJECT_SELECTION = projectSelectionSchema.parse({
  platforms: [],
  advanced: { mode: "automatic" },
});
export const selectionWriteSchema = z
  .object({
    revision: z.number().int().min(0).max(2147483646),
    presetVersion: z.literal(PLATFORM_PRESET_VERSION),
    selection: projectSelectionSchema,
  })
  .strict();
export const selectionReplySchema = z
  .object({
    revision: z.number().int().min(0).max(2147483647),
    presetVersion: z.string().regex(/^\d{4}-\d{2}-\d{2}\.\d+$/),
    selection: projectSelectionSchema,
  })
  .strict();
export type SelectionReply = z.infer<typeof selectionReplySchema>;
export interface AdvancedDraft {
  custom: boolean;
  minimum: string;
  maximum: string;
  count: string;
}
export function advancedDraft(value: ProjectSelection): AdvancedDraft {
  const a = value.advanced,
    b = selectionLengthBounds(value.platforms);
  return {
    custom: a.mode === "custom",
    minimum: String(a.mode === "custom" ? a.minSeconds : b.minSeconds),
    maximum: String(a.mode === "custom" ? a.maxSeconds : b.maxSeconds),
    count: String(
      a.mode === "custom" ? a.requestedClips : REQUESTED_CLIPS.initial,
    ),
  };
}
export function selectionFromDraft(
  platforms: readonly PlatformId[],
  draft: AdvancedDraft,
) {
  const integer = (value: string) =>
    /^\d{1,3}$/.test(value) ? Number(value) : Number.NaN;
  return projectSelectionSchema.safeParse({
    platforms,
    advanced: draft.custom
      ? {
          mode: "custom",
          minSeconds: integer(draft.minimum),
          maxSeconds: integer(draft.maximum),
          requestedClips: integer(draft.count),
        }
      : { mode: "automatic" },
  });
}

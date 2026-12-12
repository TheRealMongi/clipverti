import { z } from "zod";
import { VIDEO_MAX_DURATION_MS } from "./media-probe";
export const CREDIT_POLICY = Object.freeze({
  version: "source-second-v1",
  secondsPerCredit: 60,
  rounding: "up-to-next-second",
});
export const creditSecondsSchema = z
  .number()
  .int()
  .nonnegative()
  .max(Number.MAX_SAFE_INTEGER);
export const sourceDurationSchema = z
  .number()
  .int()
  .positive()
  .max(VIDEO_MAX_DURATION_MS);
/** Ledger units are source seconds. Floating-point credits are display only. */
export function sourceCreditSeconds(durationMs: unknown): number {
  return Math.ceil(sourceDurationSchema.parse(durationMs) / 1000);
}
export function creditDisplayValue(seconds: unknown): number {
  return creditSecondsSchema.parse(seconds) / CREDIT_POLICY.secondsPerCredit;
}
export function creditComparison(durationMs: unknown, balance: unknown) {
  const requiredSeconds = sourceCreditSeconds(durationMs),
    balanceSeconds = creditSecondsSchema.parse(balance);
  return {
    requiredSeconds,
    balanceSeconds,
    missingSeconds: Math.max(0, requiredSeconds - balanceSeconds),
    affordable: balanceSeconds >= requiredSeconds,
  };
}
export const creditQuoteSchema = z
  .object({
    ownerId: z
      .string()
      .min(1)
      .max(128)
      .regex(/^[A-Za-z0-9_-]+$/),
    projectId: z.uuid(),
    sourceDurationMs: sourceDurationSchema,
    requiredSeconds: creditSecondsSchema,
    balanceSeconds: creditSecondsSchema,
    missingSeconds: creditSecondsSchema,
    affordable: z.boolean(),
    quotedAt: z.number().int().nonnegative(),
    policyVersion: z.literal(CREDIT_POLICY.version),
  })
  .strict()
  .superRefine((q, ctx) => {
    const expected = creditComparison(q.sourceDurationMs, q.balanceSeconds);
    if (
      q.requiredSeconds !== expected.requiredSeconds ||
      q.missingSeconds !== expected.missingSeconds ||
      q.affordable !== expected.affordable
    )
      ctx.addIssue({
        code: "custom",
        message: "Quote arithmetic does not match its authoritative inputs",
      });
  })
  .readonly();
export type CreditQuote = z.infer<typeof creditQuoteSchema>;

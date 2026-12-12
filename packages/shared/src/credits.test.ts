import { describe, expect, it } from "vitest";
import {
  CREDIT_POLICY,
  sourceCreditSeconds,
  creditDisplayValue,
  creditComparison,
  creditQuoteSchema,
} from "./credits";
describe("source-second credit arithmetic", () => {
  it.each([
    [1, 1],
    [999, 1],
    [1000, 1],
    [1001, 2],
    [59999, 60],
    [60000, 60],
    [60001, 61],
    [75000, 75],
    [75001, 76],
    [5400000, 5400],
  ])("quotes %sms as %sinteger ledger units", (ms, seconds) => {
    expect(sourceCreditSeconds(ms)).toBe(seconds);
  });
  it.each([
    0,
    -1,
    1.5,
    5400001,
    Number.NaN,
    Number.POSITIVE_INFINITY,
    "60000",
    null,
  ])("rejects invalid source duration %s", (value) => {
    expect(() => sourceCreditSeconds(value)).toThrow();
  });
  it("shows one credit per60seconds without rounding the accounting units", () => {
    expect(creditDisplayValue(60)).toBe(1);
    expect(creditDisplayValue(75)).toBe(1.25);
    expect(creditDisplayValue(61)).toBeCloseTo(1.0166666667);
    expect(CREDIT_POLICY.secondsPerCredit).toBe(60);
  });
  it("keeps a one-second shortfall distinct from an affordable rounded decimal", () => {
    expect(creditComparison(60001, 60)).toEqual({
      requiredSeconds: 61,
      balanceSeconds: 60,
      missingSeconds: 1,
      affordable: false,
    });
    expect(creditComparison(60001, 61)).toMatchObject({
      missingSeconds: 0,
      affordable: true,
    });
    expect(creditComparison(75000, 0)).toMatchObject({
      missingSeconds: 75,
      affordable: false,
    });
  });
  it.each([
    -1,
    0.5,
    Number.NaN,
    Number.POSITIVE_INFINITY,
    Number.MAX_SAFE_INTEGER + 1,
    "60",
  ])("rejects invalid ledger balance %s", (balance) => {
    expect(() => creditComparison(60000, balance)).toThrow();
  });
  it("preserves safe integer comparison at the supported balance boundary", () => {
    expect(creditComparison(5400000, Number.MAX_SAFE_INTEGER)).toMatchObject({
      affordable: true,
      missingSeconds: 0,
    });
  });
  it("rejects forged quote arithmetic and unknown fields", () => {
    const quote = {
      ownerId: "a",
      projectId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
      sourceDurationMs: 60001,
      ...creditComparison(60001, 60),
      quotedAt: 0,
      policyVersion: CREDIT_POLICY.version,
    };
    expect(creditQuoteSchema.safeParse(quote).success).toBe(true);
    for (const changed of [
      { ...quote, affordable: true },
      { ...quote, requiredSeconds: 60 },
      { ...quote, missingSeconds: 0 },
      { ...quote, priceUSD: 1 },
      { ...quote, policyVersion: "other" },
    ])
      expect(creditQuoteSchema.safeParse(changed).success).toBe(false);
  });
});

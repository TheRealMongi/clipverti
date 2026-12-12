import { describe, it, expect } from "vitest";
import {
  probeMac,
  verifyProbeMac,
  probeResultSchema,
  probeJobKey,
  probeIdentitySchema,
} from "./media-probe";
const identity = {
  ownerId: "owner-a",
  uploadId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
  objectKey:
    "users/owner-a/projects/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/source",
  sizeBytes: 32,
  etag: "a".repeat(32),
};
describe("authenticated probe contract", () => {
  it("binds owner namespace and rejects unsigned/changed response domains", async () => {
    expect(
      probeIdentitySchema.safeParse({ ...identity, ownerId: "other-owner" })
        .success,
    ).toBe(false);
    const secret = "local-probe-test-secret-over-thirty-two-bytes",
      body = JSON.stringify(identity),
      signature = await probeMac(secret, "request", body);
    expect(await verifyProbeMac(secret, "request", body, signature)).toBe(true);
    expect(await verifyProbeMac(secret, "response", body, signature)).toBe(
      false,
    );
    expect(await verifyProbeMac(secret, "request", body + " ", signature)).toBe(
      false,
    );
    expect(await verifyProbeMac(secret, "request", body, null)).toBe(false);
  });
  it("keys receipts by exact object identity, not expiring URLs", async () => {
    expect(await probeJobKey(identity)).toBe(
      await probeJobKey({ ...identity }),
    );
    expect(await probeJobKey({ ...identity, etag: "b".repeat(32) })).not.toBe(
      await probeJobKey(identity),
    );
  });
  it("refuses fabricated ready metadata and over-limit evidence", () => {
    const value = {
      version: 1,
      identity,
      outcome: {
        state: "ready",
        metadata: {
          sizeBytes: 32,
          durationMs: 1000,
          width: 16,
          height: 16,
          codec: "h264",
          hasAudio: false,
          frameDecoded: true,
        },
      },
    };
    expect(probeResultSchema.safeParse(value).success).toBe(true);
    expect(
      probeResultSchema.safeParse({
        ...value,
        outcome: {
          ...value.outcome,
          metadata: { ...value.outcome.metadata, frameDecoded: false },
        },
      }).success,
    ).toBe(false);
    expect(
      probeResultSchema.safeParse({
        ...value,
        outcome: {
          ...value.outcome,
          metadata: { ...value.outcome.metadata, durationMs: 5400001 },
        },
      }).success,
    ).toBe(false);
    expect(
      probeResultSchema.safeParse({
        ...value,
        outcome: {
          ...value.outcome,
          metadata: { ...value.outcome.metadata, sizeBytes: 33 },
        },
      }).success,
    ).toBe(false);
  });
});

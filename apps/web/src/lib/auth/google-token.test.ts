import { generateKeyPair, SignJWT } from "jose";
import { beforeAll, describe, expect, it } from "vitest";
import { keyedHash } from "./crypto";
import {
  openVerifier,
  pkceChallenge,
  sealVerifier,
  verifyGoogleToken,
} from "./google-token";

const secret = "google-test-secret-at-least-thirty-two-bytes";
const now = 1_800_000_000_000;
const clientId = "123-test.apps.googleusercontent.com";
let keys: Awaited<ReturnType<typeof generateKeyPair>>;
let nonceHash: string;
beforeAll(async () => {
  keys = await generateKeyPair("RS256");
  nonceHash = await keyedHash(secret, "google:nonce", "expected-nonce");
});
async function token(overrides: Record<string, unknown> = {}) {
  return new SignJWT({
    iss: "https://accounts.google.com",
    aud: clientId,
    sub: "google-subject",
    email: "Person@Example.com",
    email_verified: true,
    nonce: "expected-nonce",
    iat: now / 1000,
    exp: now / 1000 + 300,
    ...overrides,
  })
    .setProtectedHeader({ alg: "RS256" })
    .sign(keys.privateKey);
}
async function verify(overrides: Record<string, unknown> = {}) {
  return verifyGoogleToken(
    await token(overrides),
    clientId,
    nonceHash,
    secret,
    now,
    keys.publicKey,
  );
}
describe("Google signed identity boundary", () => {
  it("accepts a signed, verified identity and normalizes its email", async () => {
    await expect(verify()).resolves.toEqual({
      subject: "google-subject",
      email: "person@example.com",
    });
  });
  it.each([
    { iss: "https://attacker.example" },
    { aud: "different-client" },
    { exp: now / 1000 - 1 },
    { iat: now / 1000 + 100 },
    { iat: now / 1000 - 601 },
    { nonce: "wrong" },
    { email_verified: false },
    { sub: "" },
    { azp: "other-client" },
    { aud: [clientId, "another-client"] },
    { email: "not-an-email" },
  ])("rejects invalid claims %j", async (overrides) => {
    await expect(verify(overrides)).rejects.toThrow();
  });
  it("accepts a token issued during exchange only against the fresh verification time", async () => {
    const issuedAt = now + 2000;
    const signed = await token({ iat: issuedAt / 1000 });
    await expect(
      verifyGoogleToken(
        signed,
        clientId,
        nonceHash,
        secret,
        now,
        keys.publicKey,
      ),
    ).rejects.toMatchObject({
      code: "ERR_JWT_CLAIM_VALIDATION_FAILED",
      claim: "iat",
    });
    await expect(
      verifyGoogleToken(
        signed,
        clientId,
        nonceHash,
        secret,
        issuedAt,
        keys.publicKey,
      ),
    ).resolves.toHaveProperty("subject", "google-subject");
  });
  it("accepts multiple audiences only with the matching authorized party", async () => {
    await expect(
      verify({ aud: [clientId, "another-client"], azp: clientId }),
    ).resolves.toHaveProperty("subject", "google-subject");
  });
  it("rejects a token signed by an unrelated key", async () => {
    const other = await generateKeyPair("RS256");
    await expect(
      verifyGoogleToken(
        await token(),
        clientId,
        nonceHash,
        secret,
        now,
        other.publicKey,
      ),
    ).rejects.toThrow();
  });
});
describe("PKCE protection", () => {
  it("encrypts the verifier and enforces key and expiry", async () => {
    const verifier = "a".repeat(64);
    const sealed = await sealVerifier(verifier, secret, now);
    expect(sealed).not.toContain(verifier);
    await expect(openVerifier(sealed, secret, now)).resolves.toBe(verifier);
    await expect(
      openVerifier(sealed, `${secret}-other`, now),
    ).rejects.toThrow();
    await expect(openVerifier(sealed, secret, now + 300_000)).rejects.toThrow();
  });
  it("matches the RFC7636 SHA256 challenge test vector", async () => {
    await expect(
      pkceChallenge("dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk"),
    ).resolves.toBe("E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM");
  });
});

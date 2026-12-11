import {
  createRemoteJWKSet,
  EncryptJWT,
  type JWTVerifyGetKey,
  jwtDecrypt,
  jwtVerify,
} from "jose";
import { z } from "zod";
import { keyedHash } from "./crypto";

const googleKeys = createRemoteJWKSet(
  new URL("https://www.googleapis.com/oauth2/v3/certs"),
  { timeoutDuration: 5000 },
);
const identitySchema = z.object({
  sub: z.string().min(1).max(255),
  email: z
    .email()
    .max(254)
    .transform((v) => v.toLowerCase()),
  email_verified: z.literal(true),
  nonce: z.string(),
  azp: z.string().optional(),
});
export interface GoogleIdentityClaims {
  subject: string;
  email: string;
}
export async function verifyGoogleToken(
  token: string,
  clientId: string,
  nonceHash: string,
  secret: string,
  now = Date.now(),
  key: CryptoKey | JWTVerifyGetKey = googleKeys,
): Promise<GoogleIdentityClaims> {
  const { payload } = await jwtVerify(token, key, {
    issuer: ["https://accounts.google.com", "accounts.google.com"],
    audience: clientId,
    algorithms: ["RS256"],
    requiredClaims: ["sub", "exp", "iat", "nonce", "email", "email_verified"],
    currentDate: new Date(now),
    maxTokenAge: "10m",
  });
  const claims = identitySchema.parse(payload);
  if (
    (Array.isArray(payload.aud) && payload.aud.length > 1 && !claims.azp) ||
    (claims.azp && claims.azp !== clientId)
  )
    throw Error("Google identity rejected");
  if ((await keyedHash(secret, "google:nonce", claims.nonce)) !== nonceHash)
    throw Error("Google identity rejected");
  return { subject: claims.sub, email: claims.email };
}
async function encryptionKey(secret: string) {
  const hex = await keyedHash(secret, "google:pkce-key", "");
  return Uint8Array.from(hex.match(/../g) ?? [], (v) => Number.parseInt(v, 16));
}
export async function sealVerifier(
  verifier: string,
  secret: string,
  now: number,
) {
  return new EncryptJWT({ verifier })
    .setProtectedHeader({ alg: "dir", enc: "A256GCM" })
    .setExpirationTime(Math.floor(now / 1000) + 300)
    .encrypt(await encryptionKey(secret));
}
export async function openVerifier(
  ciphertext: string,
  secret: string,
  now: number,
) {
  const { payload } = await jwtDecrypt(
    ciphertext,
    await encryptionKey(secret),
    {
      currentDate: new Date(now),
      keyManagementAlgorithms: ["dir"],
      contentEncryptionAlgorithms: ["A256GCM"],
    },
  );
  return z
    .object({ verifier: z.string().regex(/^[a-f0-9]{64}$/) })
    .parse(payload).verifier;
}
export async function pkceChallenge(verifier: string) {
  const bytes = new Uint8Array(
    await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier)),
  );
  return btoa(String.fromCharCode(...bytes))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replace(/=+$/, "");
}

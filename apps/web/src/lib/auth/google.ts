import { z } from "zod";
import { keyedHash, randomToken } from "./crypto";
import type { AuthDatabase } from "./database";
import { type GoogleDiagnostic, googleStep } from "./google-diagnostic";
import {
  type GoogleIdentityClaims,
  openVerifier,
  pkceChallenge,
  sealVerifier,
  verifyGoogleToken,
} from "./google-token";
import { RateLimitError, SESSION_MS } from "./otp";
import { takeRateLimit } from "./rate-limit";
import { findSession } from "./session";

const configSchema = z.object({
  GOOGLE_SIGN_IN_ENABLED: z.literal("true"),
  GOOGLE_CLIENT_ID: z
    .string()
    .regex(/^[0-9]+-[a-z0-9]+\.apps\.googleusercontent\.com$/),
  GOOGLE_CLIENT_SECRET: z.string().min(20),
});
export function googleAvailable(env: unknown) {
  return configSchema.safeParse(env).success;
}
export function googleConfig(env: unknown) {
  const result = configSchema.safeParse(env);
  if (!result.success) throw Error("Google sign-in configuration required");
  return {
    clientId: result.data.GOOGLE_CLIENT_ID,
    clientSecret: result.data.GOOGLE_CLIENT_SECRET,
  };
}
export const GOOGLE_COOKIE = "__Host-clipverti_google_state";
export function googleCookie(state: string) {
  return `${GOOGLE_COOKIE}=${state}; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=300`;
}
export function clearGoogleCookie() {
  return `${GOOGLE_COOKIE}=; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=0`;
}
export function opaqueCookie(
  header: string | null,
  name: string,
): string | null {
  const values = (header ?? "")
    .split(";")
    .map((v) => v.trim())
    .filter((v) => v.startsWith(name + "="));
  if (values.length !== 1) return null;
  const value = values[0]?.slice(name.length + 1);
  return value && /^[a-f0-9]{64}$/.test(value) ? value : null;
}
interface StateRow {
  nonce_hash: string;
  pkce_ciphertext: string;
  user_id: string | null;
  session_hash: string | null;
}
interface Dependencies {
  db: AuthDatabase;
  secret: string;
  clientId: string;
  clientSecret: string;
  appUrl: string;
  now?: () => number;
  diagnostic?: GoogleDiagnostic;
  /** Tests replace only external token exchange; production uses signed-token validation below. */
  exchange?: (
    code: string,
    verifier: string,
    nonceHash: string,
    now: number,
  ) => Promise<GoogleIdentityClaims>;
}
export class GoogleFlowError extends Error {
  constructor(readonly reason: "failed" | "cancelled" | "link-required") {
    super("Google sign-in could not be completed");
  }
}
export function googleService(deps: Dependencies) {
  const { db, secret, clientId, clientSecret, appUrl } = deps;
  const clock = deps.now ?? Date.now;
  const callbackUrl = appUrl + "/api/auth/google/callback";
  async function exchange(
    code: string,
    verifier: string,
    nonceHash: string,
    now: number,
  ) {
    if (deps.exchange) return deps.exchange(code, verifier, nonceHash, now);
    const response = await googleStep(deps.diagnostic, "token_exchange", () =>
      fetch("https://oauth2.googleapis.com/token", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          code,
          client_id: clientId,
          client_secret: clientSecret,
          redirect_uri: callbackUrl,
          grant_type: "authorization_code",
          code_verifier: verifier,
        }),
        signal: AbortSignal.timeout(10_000),
      }),
    );
    if (!response.ok) {
      deps.diagnostic?.({
        stage: "token_exchange",
        category: "http_error",
        httpStatus: response.status,
      });
      throw new GoogleFlowError("failed");
    }
    const token = await googleStep(deps.diagnostic, "token_schema", async () =>
      z.object({ id_token: z.string().min(1) }).parse(await response.json()),
    );
    return googleStep(deps.diagnostic, "identity_verification", () =>
      verifyGoogleToken(token.id_token, clientId, nonceHash, secret, clock()),
    );
  }
  return {
    async start(
      intent: "signin" | "link",
      network: string,
      cookie: string | null,
    ) {
      const now = clock();
      const wait = await takeRateLimit(
        db,
        secret,
        "google-start",
        network,
        20,
        600_000,
        now,
      );
      if (wait) throw new RateLimitError(wait);
      const user =
        intent === "link" ? await findSession(db, secret, cookie, now) : null;
      if (intent === "link" && !user) throw new GoogleFlowError("failed");
      const oldToken = opaqueCookie(cookie, "__Host-clipverti_session");
      const sessionHash =
        user && oldToken ? await keyedHash(secret, "session", oldToken) : null;
      const state = randomToken(),
        nonce = randomToken(),
        verifier = randomToken();
      await db
        .prepare(
          `INSERT INTO GoogleOAuthState(state_hash,nonce_hash,pkce_ciphertext,user_id,session_hash,expires_at) VALUES(?1,?2,?3,?4,?5,?6)`,
        )
        .bind(
          await keyedHash(secret, "google:state", state),
          await keyedHash(secret, "google:nonce", nonce),
          await sealVerifier(verifier, secret, now),
          user?.id ?? null,
          sessionHash,
          now + 300_000,
        )
        .run();
      const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
      url.search = new URLSearchParams({
        client_id: clientId,
        redirect_uri: callbackUrl,
        response_type: "code",
        scope: "openid email",
        state,
        nonce,
        code_challenge: await pkceChallenge(verifier),
        code_challenge_method: "S256",
        prompt: "select_account",
      }).toString();
      return { authorizationUrl: url.toString(), cookie: googleCookie(state) };
    },
    async callback(params: URLSearchParams, cookie: string | null) {
      const now = clock();
      const state = params.get("state");
      const cookieState = opaqueCookie(cookie, GOOGLE_COOKIE);
      if (
        !state ||
        params.getAll("state").length !== 1 ||
        !/^[a-f0-9]{64}$/.test(state) ||
        state !== cookieState
      )
        throw new GoogleFlowError("failed");
      const row = await db
        .prepare(
          `DELETE FROM GoogleOAuthState WHERE state_hash=?1 AND expires_at>?2 RETURNING nonce_hash,pkce_ciphertext,user_id,session_hash`,
        )
        .bind(await keyedHash(secret, "google:state", state), now)
        .first<StateRow>();
      if (!row) {
        deps.diagnostic?.({ stage: "state", category: "failed" });
        throw new GoogleFlowError("failed");
      }
      deps.diagnostic?.({ stage: "state", category: "ok" });
      if (params.has("error"))
        throw new GoogleFlowError(
          params.get("error") === "access_denied" ? "cancelled" : "failed",
        );
      const code = params.get("code");
      if (!code || code.length > 4096 || params.getAll("code").length !== 1)
        throw new GoogleFlowError("failed");
      const oldToken = opaqueCookie(cookie, "__Host-clipverti_session");
      const oldHash = oldToken
        ? await keyedHash(secret, "session", oldToken)
        : null;
      let user: { id: string; email: string } | null = null;
      if (row.user_id) {
        user = await findSession(db, secret, cookie, now);
        if (!user || user.id !== row.user_id || oldHash !== row.session_hash)
          throw new GoogleFlowError("failed");
      }
      const identity = await exchange(
        code,
        await googleStep(deps.diagnostic, "verifier", () =>
          openVerifier(row.pkce_ciphertext, secret, now),
        ),
        row.nonce_hash,
        now,
      );
      const claims = z
        .object({
          subject: z.string().min(1).max(255),
          email: z
            .email()
            .max(254)
            .transform((v) => v.toLowerCase()),
        })
        .parse(identity);
      if (user && user.email.toLowerCase() !== claims.email)
        throw new GoogleFlowError("failed");
      const token = randomToken(),
        tokenHash = await keyedHash(secret, "session", token);
      if (user) {
        await googleStep(deps.diagnostic, "identity_persistence", () =>
          db.batch([
            db
              .prepare(
                `INSERT INTO GoogleIdentity(subject,user_id,created_at) SELECT ?1,?2,?3 WHERE EXISTS(SELECT 1 FROM User WHERE id=?2 AND email=?4) ON CONFLICT DO NOTHING`,
              )
              .bind(claims.subject, user.id, now, claims.email),
            db
              .prepare(
                `INSERT INTO AuthSession(token_hash,user_id,expires_at) SELECT ?1,user_id,?2 FROM GoogleIdentity WHERE subject=?3 AND user_id=?4 AND NOT EXISTS(SELECT 1 FROM AccountDeletion d WHERE d.user_id=GoogleIdentity.user_id)`,
              )
              .bind(tokenHash, now + SESSION_MS, claims.subject, user.id),
            db
              .prepare(
                `DELETE FROM AuthSession WHERE token_hash=?1 AND EXISTS(SELECT 1 FROM AuthSession WHERE token_hash=?2)`,
              )
              .bind(oldHash, tokenHash),
          ]),
        );
      } else {
        const id = crypto.randomUUID();
        await googleStep(deps.diagnostic, "identity_persistence", () =>
          db.batch([
            db
              .prepare(
                `INSERT INTO User(id,email,created_at) SELECT ?1,?2,?3 WHERE NOT EXISTS(SELECT 1 FROM GoogleIdentity WHERE subject=?4) ON CONFLICT(email) DO NOTHING`,
              )
              .bind(id, claims.email, now, claims.subject),
            db
              .prepare(
                `INSERT INTO GoogleIdentity(subject,user_id,created_at) SELECT ?1,id,?2 FROM User WHERE id=?3 ON CONFLICT DO NOTHING`,
              )
              .bind(claims.subject, now, id),
            db
              .prepare(
                `INSERT INTO AuthSession(token_hash,user_id,expires_at) SELECT ?1,user_id,?2 FROM GoogleIdentity WHERE subject=?3 AND NOT EXISTS(SELECT 1 FROM AccountDeletion d WHERE d.user_id=GoogleIdentity.user_id)`,
              )
              .bind(tokenHash, now + SESSION_MS, claims.subject),
            db
              .prepare(
                `DELETE FROM AuthSession WHERE token_hash=?1 AND EXISTS(SELECT 1 FROM AuthSession WHERE token_hash=?2)`,
              )
              .bind(oldHash, tokenHash),
          ]),
        );
      }
      const session = await googleStep(
        deps.diagnostic,
        "session_confirmation",
        () =>
          db
            .prepare("SELECT user_id FROM AuthSession WHERE token_hash=?1")
            .bind(tokenHash)
            .first<{ user_id: string }>(),
      );
      if (!session)
        throw new GoogleFlowError(user ? "failed" : "link-required");
      return { token, linked: !!user };
    },
  };
}

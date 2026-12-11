import { z } from "zod";
import { t } from "../i18n";
import { keyedHash, randomCode, randomToken } from "./crypto";
import type { AuthDatabase } from "./database";
import { takeRateLimit } from "./rate-limit";

export const emailSchema = z
  .email()
  .max(254)
  .transform((v) => v.toLowerCase());
export const verifySchema = z.object({
  challenge: z.string().regex(/^[a-f0-9]{64}$/),
  code: z.string().regex(/^\d{6}$/),
});
export class RateLimitError extends Error {
  constructor(readonly retryAfter: number) {
    super(t("authRate"));
  }
}
export interface AuthDependencies {
  db: AuthDatabase;
  secret: string;
  now?: () => number;
  sendCode: (email: string, code: string, challenge: string) => Promise<void>;
}
export const SESSION_MS = 7 * 24 * 60 * 60 * 1000;
export function createOtpService(deps: AuthDependencies) {
  const { db, secret } = deps;
  const clock = deps.now ?? Date.now;
  return {
    async request(emailInput: string, network: string): Promise<string> {
      const email = emailSchema.parse(emailInput.trim());
      const now = clock();
      // All budgets count attempts, including provider failures and cooldown hits.
      const waits = await Promise.all([
        takeRateLimit(db, secret, "request-network", network, 20, 600_000, now),
        takeRateLimit(db, secret, "request-email", email, 3, 600_000, now),
        takeRateLimit(db, secret, "request-cooldown", email, 1, 60_000, now),
      ]);
      const wait = Math.max(...waits);
      if (wait) throw new RateLimitError(wait);
      const challenge = randomToken();
      const code = randomCode();
      const hash = await keyedHash(secret, `otp:${challenge}`, code);
      await db
        .prepare(`INSERT INTO AuthChallenge(id,email,code_hash,expires_at)
        VALUES(?1,?2,?3,?4) ON CONFLICT(email) DO UPDATE SET
        id=excluded.id,code_hash=excluded.code_hash,expires_at=excluded.expires_at,
        attempts=0,consumed=0`)
        .bind(challenge, email, hash, now + 600_000)
        .run();
      try {
        await deps.sendCode(email, code, challenge);
      } catch {
        await db
          .prepare("DELETE FROM AuthChallenge WHERE id=?1")
          .bind(challenge)
          .run();
        throw new Error("Email service unavailable");
      }
      return challenge;
    },
    async verify(challenge: string, code: string, network: string) {
      verifySchema.parse({ challenge, code });
      const now = clock();
      const wait = await takeRateLimit(
        db,
        secret,
        "verify-network",
        network,
        30,
        600_000,
        now,
      );
      if (wait) throw new RateLimitError(wait);
      const hash = await keyedHash(secret, `otp:${challenge}`, code);
      const token = randomToken();
      const tokenHash = await keyedHash(secret, "session", token);
      const valid =
        "id=?1 AND code_hash=?2 AND expires_at>?3 AND consumed=0 AND attempts<=5 AND attempt_nonce=?4";
      await db.batch([
        db
          .prepare(`UPDATE AuthChallenge SET attempts=attempts+1,attempt_nonce=?3
          WHERE id=?1 AND consumed=0 AND attempts<5 AND expires_at>?2`)
          .bind(challenge, now, tokenHash),
        // User and session inserts depend on an attempt made by this batch.
        db
          .prepare(`INSERT INTO User(id,email,created_at)
          SELECT ?5,email,?3 FROM AuthChallenge WHERE ${valid}
          ON CONFLICT(email) DO NOTHING`)
          .bind(challenge, hash, now, tokenHash, crypto.randomUUID()),
        db
          .prepare(`INSERT INTO AuthSession(token_hash,user_id,expires_at)
          SELECT ?4,u.id,?5 FROM AuthChallenge c JOIN User u ON u.email=c.email
          WHERE c.id=?1 AND c.code_hash=?2 AND c.expires_at>?3
          AND c.consumed=0 AND c.attempts<=5
          AND c.attempt_nonce=?4 AND NOT EXISTS(SELECT 1 FROM AccountDeletion d WHERE d.user_id=u.id)`)
          .bind(challenge, hash, now, tokenHash, now + SESSION_MS),
        db
          .prepare(`UPDATE AuthChallenge SET consumed=1 WHERE id=?1
          AND EXISTS(SELECT 1 FROM AuthSession WHERE token_hash=?2)`)
          .bind(challenge, tokenHash),
      ]);
      const session = await db
        .prepare("SELECT user_id FROM AuthSession WHERE token_hash=?1")
        .bind(tokenHash)
        .first<{ user_id: string }>();
      return session ? { token, userId: session.user_id } : null;
    },
  };
}

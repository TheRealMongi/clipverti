import { keyedHash } from "./crypto";
import type { AuthDatabase } from "./database";

export async function takeRateLimit(
  db: AuthDatabase,
  secret: string,
  scope: string,
  subject: string,
  limit: number,
  windowMs: number,
  now: number,
): Promise<number> {
  const key = await keyedHash(secret, `rate:${scope}`, subject);
  const row = await db
    .prepare(`INSERT INTO AuthRateLimit(key,count,expires_at) VALUES(?1,1,?2)
      ON CONFLICT(key) DO UPDATE SET
      count=CASE WHEN expires_at<=?3 THEN 1 ELSE MIN(count+1,?4) END,
      expires_at=CASE WHEN expires_at<=?3 THEN ?2 ELSE expires_at END
      RETURNING count,expires_at`)
    .bind(key, now + windowMs, now, limit + 1)
    .first<{ count: number; expires_at: number }>();
  if (!row) throw new Error("Rate limiter unavailable");
  return row.count > limit
    ? Math.max(1, Math.ceil((row.expires_at - now) / 1000))
    : 0;
}

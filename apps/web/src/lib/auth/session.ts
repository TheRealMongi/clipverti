import { keyedHash } from "./crypto";
import type { AuthDatabase } from "./database";
import { SESSION_MS } from "./otp";

export const SESSION_COOKIE = "__Host-clipverti_session";
export function sessionCookie(token: string): string {
  if (!/^[a-f0-9]{64}$/.test(token)) throw new Error("Invalid session token");
  return `${SESSION_COOKIE}=${token}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${SESSION_MS / 1000}`;
}
export function clearSessionCookie(): string {
  return `${SESSION_COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`;
}
function readToken(cookie: string | null): string | null {
  const values = (cookie ?? "").split(";").map((p) => p.trim());
  const matches = values.filter((p) => p.startsWith(`${SESSION_COOKIE}=`));
  if (matches.length !== 1) return null;
  const token = matches[0]?.slice(SESSION_COOKIE.length + 1);
  return token && /^[a-f0-9]{64}$/.test(token) ? token : null;
}
async function lookupSession(
  db: AuthDatabase,
  secret: string,
  cookie: string | null,
  now: number,
  includeDeleting: boolean,
) {
  const token = readToken(cookie);
  if (!token) return null;
  const hash = await keyedHash(secret, "session", token);
  const user = await db
    .prepare(`SELECT u.id,u.email FROM AuthSession s
    JOIN User u ON u.id=s.user_id WHERE s.token_hash=?1 AND s.expires_at>?2
    ${includeDeleting ? "" : "AND NOT EXISTS(SELECT 1 FROM AccountDeletion d WHERE d.user_id=u.id)"}`)
    .bind(hash, now)
    .first<{ id: string; email: string }>();
  return user ? { ...user, tokenHash: hash } : null;
}
/** Normal account access excludes accounts with deletion in progress. */
export function findAuthenticatedSession(
  db: AuthDatabase,
  secret: string,
  cookie: string | null,
  now = Date.now(),
) {
  return lookupSession(db, secret, cookie, now, false);
}
/** Narrow capability recovery for the account-deletion endpoint only. */
export function findAccountDeletionSession(
  db: AuthDatabase,
  secret: string,
  cookie: string | null,
  now = Date.now(),
) {
  return lookupSession(db, secret, cookie, now, true);
}
/** Public session shape intentionally excludes the server-only token hash. */
export async function findSession(
  db: AuthDatabase,
  secret: string,
  cookie: string | null,
  now = Date.now(),
) {
  const user = await findAuthenticatedSession(db, secret, cookie, now);
  return user ? { id: user.id, email: user.email } : null;
}
export async function revokeSession(
  db: AuthDatabase,
  secret: string,
  cookie: string | null,
) {
  const token = readToken(cookie);
  if (!token) return;
  await db
    .prepare("DELETE FROM AuthSession WHERE token_hash=?1")
    .bind(await keyedHash(secret, "session", token))
    .run();
}

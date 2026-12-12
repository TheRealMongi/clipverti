import { z } from "zod";
import { resourceId } from "../auth/authorize";
import { keyedHash, randomToken } from "../auth/crypto";
import type { AuthDatabase } from "../auth/database";
import { opaqueCookie } from "../auth/google";
import { findAccountDeletionSession } from "../auth/session";
import { projectsEnabled } from "../projects/contracts";
import { noSuchMultipart } from "../uploads/r2-error";

export interface DeletionStorage {
  list(options: {
    prefix: string;
    limit: number;
  }): Promise<{ objects: { key: string }[]; truncated: boolean }>;
  delete(keys: string[]): Promise<void>;
  resumeMultipartUpload?(
    key: string,
    uploadId: string,
  ): { abort(): Promise<void> };
}
export interface AccountEnvironment {
  DB: AuthDatabase;
  MEDIA: DeletionStorage;
  AUTH_SECRET: string;
}
interface DeletionRow {
  id: string;
  user_id: string | null;
  initiating_session_hash: string | null;
  resume_hash: string;
  status: "pending" | "clearing" | "complete";
  requested_at: number;
  completed_at: number | null;
  lease_token: string | null;
  lease_until: number;
  last_error: "storage" | "database" | null;
}
export class AccountAccessError extends Error {
  constructor(readonly status: 401 | 409) {
    super("Account request unavailable");
  }
}
export const DELETION_COOKIE = "__Host-clipverti_deletion";
const DAY = 86_400_000;
export function deletionCookie(token: string) {
  return `${DELETION_COOKIE}=${token}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=86400`;
}
export function accountDeletionService(
  env: AccountEnvironment,
  clock: () => number = Date.now,
) {
  const { DB: db, MEDIA: media, AUTH_SECRET: secret } = env;
  async function getTask(id: string) {
    return db
      .prepare("SELECT * FROM AccountDeletion WHERE id=?1")
      .bind(id)
      .first<DeletionRow>();
  }
  async function tokenFor(task: DeletionRow) {
    if (!task.initiating_session_hash) throw new AccountAccessError(401);
    return keyedHash(
      secret,
      "account-deletion-token",
      task.initiating_session_hash,
    );
  }
  async function locate(cookie: string | null) {
    const session = await findAccountDeletionSession(
      db,
      secret,
      cookie,
      clock(),
    );
    if (session) {
      const task = await db
        .prepare("SELECT * FROM AccountDeletion WHERE user_id=?1")
        .bind(session.id)
        .first<DeletionRow>();
      if (task) return { session, task, token: await tokenFor(task) };
      return { session, task: null, token: null };
    }
    const token = opaqueCookie(cookie, DELETION_COOKIE);
    const task = token
      ? await db
          .prepare(
            "SELECT * FROM AccountDeletion WHERE resume_hash=?1 AND (completed_at IS NULL OR completed_at>?2)",
          )
          .bind(
            await keyedHash(secret, "account-deletion-resume", token),
            clock() - DAY,
          )
          .first<DeletionRow>()
      : null;
    if (!task || !token) throw new AccountAccessError(401);
    return { session: null, task, token };
  }
  function view(task: DeletionRow) {
    return {
      state:
        task.status === "complete"
          ? ("complete" as const)
          : ("deleting" as const),
      retryable: task.last_error !== null,
    };
  }
  async function release(
    id: string,
    lease: string,
    error: "storage" | "database" | null,
  ) {
    await db
      .prepare(
        "UPDATE AccountDeletion SET lease_token=NULL,lease_until=0,last_error=?3 WHERE id=?1 AND lease_token=?2 AND status!='complete'",
      )
      .bind(id, lease, error)
      .run();
  }
  async function renew(id: string, lease: string) {
    const now = clock();
    return db
      .prepare(
        "UPDATE AccountDeletion SET lease_until=?3 WHERE id=?1 AND lease_token=?2 AND lease_until>?4 AND status!='complete' RETURNING id",
      )
      .bind(id, lease, now + 60_000, now)
      .first<{ id: string }>();
  }
  async function advance(id: string) {
    const lease = randomToken(),
      now = clock();
    const task = await db
      .prepare(
        "UPDATE AccountDeletion SET status='clearing',lease_token=?2,lease_until=?3,last_error=NULL WHERE id=?1 AND status!='complete' AND lease_until<=?4 RETURNING *",
      )
      .bind(id, lease, now + 60_000, now)
      .first<DeletionRow>();
    if (!task) return getTask(id);
    let stage: "storage" | "database" = "storage";
    try {
      const userId = resourceId.parse(task.user_id),
        prefix = `users/${userId}/`;
      if (projectsEnabled(env)) {
        const busy = await db
          .prepare(
            "SELECT project_id FROM ProjectUpload WHERE user_id=?1 AND lease_until>?2 AND state IN ('committing','checking','unconfirmed') LIMIT 1",
          )
          .bind(userId, clock())
          .first<{ project_id: string }>();
        if (busy) {
          await release(id, lease, null);
          return getTask(id);
        }
      }
      // Abort issued upload capabilities before clearing committed objects/user rows.
      const uploads = await db
        .prepare(
          "SELECT id,object_key,upload_id,lease_until FROM UploadSession WHERE user_id=?1 AND status NOT IN ('aborted','complete') LIMIT 20",
        )
        .bind(userId)
        .all<{
          id: string;
          object_key: string;
          upload_id: string | null;
          lease_until: number;
        }>();
      for (const upload of uploads.results) {
        if (!(await renew(id, lease))) return getTask(id);
        if (!upload.upload_id && upload.lease_until > clock()) {
          await release(id, lease, null);
          return getTask(id);
        }
        if (
          upload.object_key !==
          `${prefix}projects/${resourceId.parse(upload.id)}/source`
        )
          throw Error("Invalid upload namespace");
        if (upload.upload_id) {
          if (!media.resumeMultipartUpload)
            throw Error("Multipart cleanup unavailable");
          try {
            await media
              .resumeMultipartUpload(upload.object_key, upload.upload_id)
              .abort();
          } catch (error) {
            if (!noSuchMultipart(error)) throw error;
          }
        }
        // An unknown create has never issued URLs and contains no video parts.
        await db
          .prepare(
            "UPDATE UploadSession SET status='aborted',lease_until=0 WHERE user_id=?1 AND id=?2 AND status!='complete'",
          )
          .bind(userId, upload.id)
          .run();
      }
      if (uploads.results.length === 20) {
        await release(id, lease, null);
        return getTask(id);
      }
      for (let batch = 0; batch < 4; batch++) {
        if (!(await renew(id, lease))) return getTask(id);
        stage = "storage";
        const page = z
          .object({
            objects: z
              .array(z.object({ key: z.string().startsWith(prefix).max(1024) }))
              .max(100),
            truncated: z.boolean(),
          })
          .parse(await media.list({ prefix, limit: 100 }));
        const keys = page.objects.map((object) => object.key);
        if (keys.length) {
          if (!(await renew(id, lease))) return getTask(id);
          await media.delete(keys);
          continue;
        }
        if (page.truncated) throw Error("Storage listing incomplete");
        stage = "database";
        const user = await db
          .prepare("SELECT email FROM User WHERE id=?1")
          .bind(userId)
          .first<{ email: string }>();
        const rateKeys = user
          ? await Promise.all(
              ["request-email", "request-cooldown"].map((scope) =>
                keyedHash(secret, `rate:${scope}`, user.email.toLowerCase()),
              ),
            )
          : [];
        const guard =
          "EXISTS(SELECT 1 FROM AccountDeletion WHERE id=?2 AND user_id=?1 AND lease_token=?3 AND lease_until>?4)";
        await db.batch([
          db
            .prepare(
              `DELETE FROM AuthChallenge WHERE email=(SELECT email FROM User WHERE id=?1) AND ${guard}`,
            )
            .bind(userId, id, lease, clock()),
          ...rateKeys.map((key) =>
            db
              .prepare(`DELETE FROM AuthRateLimit WHERE key=?5 AND ${guard}`)
              .bind(userId, id, lease, clock(), key),
          ),
          // ConsentRecord's BEFORE DELETE trigger preserves exact confirmations atomically.
          db
            .prepare(`DELETE FROM User WHERE id=?1 AND ${guard}`)
            .bind(userId, id, lease, clock()),
          db
            .prepare(
              "UPDATE AccountDeletion SET user_id=NULL,initiating_session_hash=NULL,status='complete',completed_at=?4,lease_token=NULL,lease_until=0,last_error=NULL WHERE id=?2 AND lease_token=?3 AND NOT EXISTS(SELECT 1 FROM User WHERE id=?1)",
            )
            .bind(userId, id, lease, clock()),
        ]);
        const result = await getTask(id);
        if (result?.status !== "complete") await release(id, lease, "database");
        return getTask(id);
      }
      await release(id, lease, null);
    } catch {
      // No raw provider errors, object keys or personal data enter public responses/logs.
      await release(id, lease, stage);
    }
    return getTask(id);
  }
  return {
    async status(cookie: string | null) {
      const found = await locate(cookie);
      if (found.task)
        return {
          ...view(found.task),
          cookie: found.token ? deletionCookie(found.token) : null,
        };
      if (!found.session) throw new AccountAccessError(401);
      return {
        state: "active" as const,
        email: found.session.email,
        cookie: null,
      };
    },
    async remove(cookie: string | null) {
      const found = await locate(cookie);
      if (found.task) {
        const result =
          found.task.status === "complete"
            ? found.task
            : await advance(found.task.id);
        if (!result) throw new AccountAccessError(409);
        return {
          ...view(result),
          cookie: found.token ? deletionCookie(found.token) : null,
        };
      }
      if (!found.session) throw new AccountAccessError(401);
      const token = await keyedHash(
        secret,
        "account-deletion-token",
        found.session.tokenHash,
      );
      await db
        .prepare(
          "INSERT INTO AccountDeletion(id,user_id,initiating_session_hash,resume_hash,status,requested_at) SELECT ?1,?2,?3,?4,'pending',?5 WHERE EXISTS(SELECT 1 FROM AuthSession WHERE token_hash=?3 AND user_id=?2 AND expires_at>?5) ON CONFLICT(user_id) DO NOTHING",
        )
        .bind(
          crypto.randomUUID(),
          found.session.id,
          found.session.tokenHash,
          await keyedHash(secret, "account-deletion-resume", token),
          clock(),
        )
        .run();
      const task = await db
        .prepare("SELECT * FROM AccountDeletion WHERE user_id=?1")
        .bind(found.session.id)
        .first<DeletionRow>();
      if (!task) throw new AccountAccessError(401);
      // Return the continuation cookie before performing destructive work.
      return { ...view(task), cookie: deletionCookie(await tokenFor(task)) };
    },
    async sweep() {
      const rows = await db
        .prepare(
          "SELECT id FROM AccountDeletion WHERE status!='complete' AND lease_until<=?1 ORDER BY requested_at LIMIT 10",
        )
        .bind(clock())
        .all<{ id: string }>();
      for (const row of rows.results) await advance(row.id);
      await db
        .prepare(
          "DELETE FROM AccountDeletion WHERE status='complete' AND completed_at<?1",
        )
        .bind(clock() - DAY)
        .run();
      return { examined: rows.results.length };
    },
  };
}

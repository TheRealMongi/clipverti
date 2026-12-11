import { z } from "zod";
import {
  AuthorizationError,
  authorizationContext,
  type Principal,
  resourceId,
  validateProjectObjectKey,
} from "../lib/auth/authorize";
import type { AuthDatabase } from "../lib/auth/database";

export type { AuthDatabase as DatabaseBinding } from "../lib/auth/database";

export interface ProjectRow {
  id: string;
  user_id: string;
  title: string;
  source_file_ref: string | null;
  duration_ms: number | null;
  status: "uploading" | "ready" | "processing" | "complete" | "failed";
  created_at: number;
}
export interface ClipRow {
  id: string;
  project_id: string;
  start_ms: number;
  end_ms: number;
  hook_line: string;
  rank: number;
  status: "suggested" | "kept" | "removed";
  caption_data: string;
  audio_choice: "original" | "muted" | "library" | "uploaded" | "recorded";
}
const titleSchema = z
  .object({ title: z.string().trim().min(1).max(200) })
  .strict();
const clipStatusSchema = z.enum(["suggested", "kept", "removed"]);
const limitSchema = z.number().int().min(1).max(100);
const active =
  "EXISTS(SELECT 1 FROM AuthSession s WHERE s.token_hash=?2 AND s.user_id=?1 AND s.expires_at>?3) AND NOT EXISTS(SELECT 1 FROM AccountDeletion d WHERE d.user_id=?1)";

/** Customer data boundary: no caller-supplied owner IDs or raw SQL escape hatch. */
export function createDatabaseClient(
  env: { DB?: AuthDatabase },
  principal: Principal,
) {
  const binding = env.DB;
  if (!binding) throw Error("Database binding DB is required");
  const db: AuthDatabase = binding;
  authorizationContext(principal, false, db);
  async function scope(write = false) {
    const context = authorizationContext(principal, write, db);
    const session = await db
      .prepare(
        "SELECT 1 AS valid FROM AuthSession s JOIN User u ON u.id=s.user_id WHERE s.user_id=?1 AND s.token_hash=?2 AND s.expires_at>?3 AND NOT EXISTS(SELECT 1 FROM AccountDeletion d WHERE d.user_id=s.user_id)",
      )
      .bind(context.userId, context.sessionHash, context.now)
      .first<{ valid: number }>();
    if (!session) throw new AuthorizationError(401);
    // Refresh the clock after I/O; the data operation also checks the session itself.
    const fresh = authorizationContext(principal, write, db);
    return [fresh.userId, fresh.sessionHash, fresh.now] as const;
  }
  async function getProject(projectId: string) {
    const id = resourceId.parse(projectId);
    const context = await scope();
    return db
      .prepare(
        `SELECT p.* FROM Project p WHERE p.user_id=?1 AND p.id=?4 AND ${active}`,
      )
      .bind(...context, id)
      .first<ProjectRow>();
  }
  return Object.freeze({
    getProject,
    async listProjects(limit = 20) {
      const count = limitSchema.parse(limit),
        context = await scope();
      const rows = await db
        .prepare(
          `SELECT p.* FROM Project p WHERE p.user_id=?1 AND ${active} ORDER BY p.created_at DESC,p.id DESC LIMIT ?4`,
        )
        .bind(...context, count)
        .all<ProjectRow>();
      return rows.results;
    },
    async createProject(input: unknown) {
      const { title } = titleSchema.parse(input),
        context = await scope(true);
      const row = await db
        .prepare(
          `INSERT INTO Project(id,user_id,title,created_at) SELECT ?4,?1,?5,?3 WHERE ${active} RETURNING *`,
        )
        .bind(...context, crypto.randomUUID(), title)
        .first<ProjectRow>();
      if (!row) throw new AuthorizationError(401);
      return row;
    },
    async renameProject(projectId: string, input: unknown) {
      const id = resourceId.parse(projectId),
        { title } = titleSchema.parse(input),
        context = await scope(true);
      const row = await db
        .prepare(
          `UPDATE Project SET title=?5 WHERE user_id=?1 AND id=?4 AND ${active} RETURNING *`,
        )
        .bind(...context, id, title)
        .first<ProjectRow>();
      if (!row) throw new AuthorizationError(404);
      return row;
    },
    async getClip(clipId: string) {
      const id = resourceId.parse(clipId),
        context = await scope();
      return db
        .prepare(
          `SELECT c.* FROM Clip c JOIN Project p ON p.id=c.project_id WHERE p.user_id=?1 AND c.id=?4 AND ${active}`,
        )
        .bind(...context, id)
        .first<ClipRow>();
    },
    async listClips(projectId: string, limit = 100) {
      const id = resourceId.parse(projectId),
        count = limitSchema.parse(limit),
        context = await scope();
      const rows = await db
        .prepare(
          `SELECT c.* FROM Clip c JOIN Project p ON p.id=c.project_id WHERE p.user_id=?1 AND c.project_id=?4 AND ${active} ORDER BY c.rank,c.id LIMIT ?5`,
        )
        .bind(...context, id, count)
        .all<ClipRow>();
      return rows.results;
    },
    async setClipStatus(clipId: string, status: unknown) {
      const id = resourceId.parse(clipId),
        value = clipStatusSchema.parse(status),
        context = await scope(true);
      const row = await db
        .prepare(
          `UPDATE Clip SET status=?5 WHERE id=?4 AND project_id IN(SELECT id FROM Project WHERE user_id=?1) AND ${active} RETURNING *`,
        )
        .bind(...context, id, value)
        .first<ClipRow>();
      if (!row) throw new AuthorizationError(404);
      return row;
    },
    async getCreditBalance() {
      const context = await scope();
      const row = await db
        .prepare(
          `SELECT balance FROM CreditBalance WHERE user_id=?1 AND ${active}`,
        )
        .bind(...context)
        .first<{ balance: number }>();
      if (!row) throw new AuthorizationError(401);
      return row.balance;
    },
    async withProjectFile<T>(
      projectId: string,
      key: string,
      intent: "read" | "write",
      operation: (authorizedKey: string) => Promise<T>,
    ): Promise<T> {
      const action = z.enum(["read", "write"]).parse(intent);
      authorizationContext(principal, action === "write", db);
      const project = await getProject(projectId);
      if (!project) throw new AuthorizationError(404);
      const authorizedKey = validateProjectObjectKey(
        principal,
        project.id,
        key,
        action === "write",
      );
      return operation(authorizedKey);
    },
  });
}

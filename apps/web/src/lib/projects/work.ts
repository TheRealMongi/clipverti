import { z } from "zod";
import { probeMetadataSchema } from "@clipverti/shared/media-probe";
import { resourceId } from "../auth/authorize";
import type { AuthDatabase } from "../auth/database";
import {
  probeConfigured,
  probeUploadCheck,
  VideoProbeError,
  type ProbeEnvironment,
} from "../uploads/probe";
import { MAX_UPLOAD_BYTES } from "../uploads/config";
import { completionSchema, projectsEnabled } from "./contracts";

interface ObjectHead {
  key: string;
  size: number;
  etag: string;
  customMetadata?: Record<string, string>;
}
export interface ProjectWorkEnvironment
  extends Omit<ProbeEnvironment, "MEDIA"> {
  MEDIA: {
    head(key: string): Promise<ObjectHead | null>;
    delete(keys: string | string[]): Promise<void>;
    resumeMultipartUpload(
      key: string,
      id: string,
    ): {
      complete(
        parts: { partNumber: number; etag: string }[],
      ): Promise<ObjectHead>;
      abort(): Promise<void>;
    };
  };
}
interface WorkRow {
  project_id: string;
  user_id: string;
  upload_id: string;
  parts_json: string;
  state: string;
  lease_token: string | null;
  lease_until: number;
  commit_attempted: number;
  probe_attempted: number;
  object_key: string;
  provider_id: string | null;
  size_bytes: number;
  request_id: string;
}
const LEASE_MS = 9 * 60_000;
async function boundedCommit<T>(operation: Promise<T>): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      operation,
      new Promise<never>((_resolve, reject) => {
        timer = setTimeout(
          () => reject(Error("Commit outcome unknown")),
          60_000,
        );
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}
const owned =
  "EXISTS(SELECT 1 FROM User WHERE id=?1) AND NOT EXISTS(SELECT 1 FROM AccountDeletion WHERE user_id=?1)";
const fenced = `EXISTS(SELECT 1 FROM ProjectUpload w WHERE w.user_id=?1 AND w.project_id=?2 AND w.lease_token=?3 AND w.lease_until>?4) AND ${owned}`;
function scope(row: WorkRow, token: string, clock: () => number) {
  return [row.user_id, row.project_id, token, clock()] as const;
}
function sourceKey(row: WorkRow) {
  resourceId.parse(row.user_id);
  z.uuid().parse(row.upload_id);
  if (
    row.object_key !== `users/${row.user_id}/projects/${row.upload_id}/source`
  )
    throw Error("Invalid source namespace");
  return row.object_key;
}
function belongs(head: ObjectHead | null, row: WorkRow): head is ObjectHead {
  return (
    !!head &&
    head.key === row.object_key &&
    head.customMetadata?.clipvertiUpload === row.upload_id &&
    head.customMetadata?.clipvertiOwner === row.user_id
  );
}
async function current(
  db: AuthDatabase,
  row: WorkRow,
  token: string,
  clock: () => number,
) {
  return !!(await db
    .prepare(
      `SELECT project_id FROM ProjectUpload WHERE user_id=?1 AND project_id=?2 AND ${fenced}`,
    )
    .bind(...scope(row, token, clock))
    .first<{ project_id: string }>());
}
async function uncertain(
  db: AuthDatabase,
  row: WorkRow,
  token: string,
  clock: () => number,
) {
  await db.batch([
    db
      .prepare(
        `UPDATE Project SET status='failed',source_file_ref=NULL WHERE user_id=?1 AND id=?2 AND ${fenced}`,
      )
      .bind(...scope(row, token, clock)),
    // Keep the capability lease through its safety horizon when the external outcome is unknown.
    db
      .prepare(
        `UPDATE ProjectUpload SET state='unconfirmed',failure_reason='unavailable',updated_at=?4 WHERE user_id=?1 AND project_id=?2 AND ${fenced}`,
      )
      .bind(...scope(row, token, clock)),
  ]);
}
async function process(
  env: ProjectWorkEnvironment,
  row: WorkRow,
  token: string,
  clock: () => number,
) {
  const db = env.DB,
    key = sourceKey(row);
  try {
    if (!row.provider_id || !(await current(db, row, token, clock)))
      throw Error("Check unavailable");
    const parts = completionSchema.shape.parts.parse(
      JSON.parse(row.parts_json),
    );
    const attempt = await db
      .prepare(
        `UPDATE ProjectUpload SET commit_attempted=1,updated_at=?4 WHERE user_id=?1 AND project_id=?2 AND commit_attempted=0 AND ${fenced} RETURNING project_id`,
      )
      .bind(...scope(row, token, clock))
      .first<{ project_id: string }>();
    if (!attempt) throw Error("Prior commit outcome unknown");
    // Never replay an ambiguous commit. A unique write marker permits read-only reconciliation.
    try {
      await boundedCommit(
        env.MEDIA.resumeMultipartUpload(key, row.provider_id).complete(parts),
      );
    } catch {
      const reconciled = await env.MEDIA.head(key);
      if (!belongs(reconciled, row)) throw Error("Commit outcome unknown");
    }
    if (!(await current(db, row, token, clock))) return;
    const head = await env.MEDIA.head(key);
    if (!belongs(head, row)) throw Error("Source identity unavailable");
    let rejection:
      | "too_large"
      | "changed"
      | "invalid_video"
      | "too_long"
      | null = null;
    if (!Number.isSafeInteger(head.size) || head.size <= 0)
      rejection = "invalid_video";
    else if (head.size > MAX_UPLOAD_BYTES) rejection = "too_large";
    else if (head.size !== row.size_bytes) rejection = "changed";
    await db.batch([
      db
        .prepare(
          `UPDATE UploadSession SET status='complete',lease_until=?5 WHERE user_id=?1 AND id=?2 AND ${fenced}`,
        )
        .bind(...scope(row, token, clock), row.lease_until),
      db
        .prepare(
          `UPDATE ProjectUpload SET measured_size=?5,source_etag=?6,state='checking',updated_at=?4 WHERE user_id=?1 AND project_id=?2 AND ${fenced}`,
        )
        .bind(
          ...scope(row, token, clock),
          head.size > 0 ? head.size : null,
          head.etag,
        ),
    ]);
    if (!(await current(db, row, token, clock))) return;
    let metadata: ReturnType<typeof probeMetadataSchema.parse> | null = null;
    if (!rejection) {
      const intent = await db
        .prepare(
          `UPDATE ProjectUpload SET probe_attempted=1 WHERE user_id=?1 AND project_id=?2 AND probe_attempted=0 AND ${fenced} RETURNING project_id`,
        )
        .bind(...scope(row, token, clock))
        .first<{ project_id: string }>();
      if (!intent) throw Error("Prior probe outcome unknown");
      try {
        const result = await probeUploadCheck(
          env,
          { ownerId: row.user_id, uploadId: row.upload_id, token },
          clock,
        );
        if (result.outcome.state !== "ready") throw Error("No trusted success");
        metadata = probeMetadataSchema.parse(result.outcome.metadata);
      } catch (error) {
        if (error instanceof VideoProbeError && error.reason !== "unavailable")
          rejection = error.reason;
        else throw error;
      }
    }
    if (!(await current(db, row, token, clock))) return;
    if (rejection) {
      await env.MEDIA.delete(key);
      await db.batch([
        db
          .prepare(
            `UPDATE Project SET status='failed',source_file_ref=NULL,duration_ms=NULL WHERE user_id=?1 AND id=?2 AND ${fenced}`,
          )
          .bind(...scope(row, token, clock)),
        db
          .prepare(
            `UPDATE UploadSession SET lease_until=0 WHERE user_id=?1 AND id=?2 AND ${fenced}`,
          )
          .bind(...scope(row, token, clock)),
        db
          .prepare(
            `UPDATE ProjectUpload SET state='rejected',failure_reason=?5,lease_token=NULL,lease_until=0,updated_at=?4 WHERE user_id=?1 AND project_id=?2 AND ${fenced}`,
          )
          .bind(...scope(row, token, clock), rejection),
      ]);
      return;
    }
    if (!metadata) throw Error("Probe evidence missing");
    await db.batch([
      db
        .prepare(
          `UPDATE Project SET status='ready',source_file_ref=?5,duration_ms=?6 WHERE user_id=?1 AND id=?2 AND ${fenced}`,
        )
        .bind(...scope(row, token, clock), key, metadata.durationMs),
      db
        .prepare(
          `UPDATE UploadSession SET lease_until=0 WHERE user_id=?1 AND id=?2 AND ${fenced}`,
        )
        .bind(...scope(row, token, clock)),
      db
        .prepare(
          `UPDATE ProjectUpload SET state='ready',metadata_json=?5,failure_reason=NULL,lease_token=NULL,lease_until=0,updated_at=?4 WHERE user_id=?1 AND project_id=?2 AND ${fenced}`,
        )
        .bind(...scope(row, token, clock), JSON.stringify(metadata)),
    ]);
  } catch {
    await uncertain(db, row, token, clock);
  }
}
/** Dedicated source-ingest work only; does not implement the gated clip-processing pipeline. */
export async function sweepProjectUploads(
  env: ProjectWorkEnvironment,
  clock: () => number = Date.now,
) {
  if (!projectsEnabled(env) || !probeConfigured(env)) return { examined: 0 };
  const stale = await env.DB.prepare(
    `SELECT project_id,user_id FROM ProjectUpload WHERE state IN ('committing','checking') AND lease_until<=?1 LIMIT 10`,
  )
    .bind(clock())
    .all<{ project_id: string; user_id: string }>();
  for (const row of stale.results) {
    await env.DB.batch([
      env.DB.prepare(
        `UPDATE Project SET status='failed',source_file_ref=NULL WHERE user_id=?1 AND id=?2 AND EXISTS(SELECT 1 FROM ProjectUpload WHERE user_id=?1 AND project_id=?2 AND lease_until<=?3 AND state IN ('committing','checking'))`,
      ).bind(row.user_id, row.project_id, clock()),
      env.DB.prepare(
        `UPDATE ProjectUpload SET state='unconfirmed',failure_reason='unavailable',updated_at=?3 WHERE user_id=?1 AND project_id=?2 AND lease_until<=?3 AND state IN ('committing','checking')`,
      ).bind(row.user_id, row.project_id, clock()),
    ]);
  }
  const next = await env.DB.prepare(
    `SELECT w.*,u.object_key,u.upload_id AS provider_id,u.size_bytes,u.request_id FROM ProjectUpload w JOIN UploadSession u ON u.id=w.upload_id AND u.user_id=w.user_id WHERE w.state='waiting' AND NOT EXISTS(SELECT 1 FROM AccountDeletion WHERE user_id=w.user_id) ORDER BY w.updated_at,w.project_id LIMIT 1`,
  ).first<WorkRow>();
  if (!next) return { examined: 0 };
  const token = crypto.randomUUID(),
    until = clock() + LEASE_MS;
  const claimed = await env.DB.prepare(
    `UPDATE ProjectUpload SET state='committing',lease_token=?3,lease_until=?4,updated_at=?5 WHERE user_id=?1 AND project_id=?2 AND state='waiting' AND ${owned} RETURNING project_id`,
  )
    .bind(next.user_id, next.project_id, token, until, clock())
    .first<{ project_id: string }>();
  if (!claimed) return { examined: 0 };
  next.lease_until = until;
  await env.DB.prepare(
    `UPDATE UploadSession SET lease_until=?5 WHERE user_id=?1 AND id=?2 AND ${fenced}`,
  )
    .bind(...scope(next, token, clock), until)
    .run();
  await process(env, next, token, clock);
  return { examined: 1 };
}

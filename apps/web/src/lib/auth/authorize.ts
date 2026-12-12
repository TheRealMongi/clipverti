import { z } from "zod";
import { loadAppConfig } from "../config";
import { t } from "../i18n";
import type { AuthDatabase } from "./database";
import { findAuthenticatedSession } from "./session";

declare const principalBrand: unique symbol;
export interface Principal {
  readonly id: string;
  readonly email: string;
  readonly [principalBrand]: true;
}
interface Context {
  database: AuthDatabase;
  userId: string;
  sessionHash: string;
  origin: string | null;
  appUrl: string;
  method: string;
  clock: () => number;
}
const principals = new WeakMap<Principal, Context>();
export class AuthorizationError extends Error {
  constructor(readonly status: 401 | 403 | 404) {
    super(
      t(
        status === 401
          ? "authRequired"
          : status === 404
            ? "resourceMissing"
            : "accessDenied",
      ),
    );
  }
}
export const resourceId = z
  .string()
  .min(1)
  .max(128)
  .regex(/^[A-Za-z0-9_-]+$/);

/** The sole principal mint: identity comes from a validated cookie, never a request user ID. */
export async function authorize(
  request: Request,
  env: { DB: AuthDatabase; AUTH_SECRET: string },
  clock: () => number = Date.now,
): Promise<Principal> {
  const config = loadAppConfig(env);
  const session = await findAuthenticatedSession(
    env.DB,
    env.AUTH_SECRET,
    request.headers.get("cookie"),
    clock(),
  );
  if (!session) throw new AuthorizationError(401);
  resourceId.parse(session.id);
  const principal = Object.freeze({
    id: session.id,
    email: session.email,
  }) as Principal;
  principals.set(principal, {
    database: env.DB,
    userId: session.id,
    sessionHash: session.tokenHash,
    origin: request.headers.get("origin"),
    appUrl: config.appUrl,
    method: request.method,
    clock,
  });
  return principal;
}
/** Runtime proof rejects fabricated identities and mismatched database bindings. */
export function authorizationContext(
  principal: Principal,
  write = false,
  database?: AuthDatabase,
) {
  const context = principals.get(principal);
  if (!context || (database && context.database !== database))
    throw new AuthorizationError(401);
  if (
    write &&
    (!new Set(["POST", "PUT", "PATCH", "DELETE"]).has(context.method) ||
      context.origin !== context.appUrl)
  )
    throw new AuthorizationError(403);
  return {
    userId: context.userId,
    sessionHash: context.sessionHash,
    now: context.clock(),
  };
}

declare const uploadCheckBrand: unique symbol;
export interface UploadCheckPrincipal {
  readonly [uploadCheckBrand]: true;
}
interface UploadCheckContext {
  database: AuthDatabase;
  ownerId: string;
  uploadId: string;
  token: string;
  clock: () => number;
}
const uploadChecks = new WeakMap<UploadCheckPrincipal, UploadCheckContext>();
/** Background source checks use a fenced server lease, never a fabricated customer session. */
export async function authorizeUploadCheck(
  database: AuthDatabase,
  input: { ownerId: string; uploadId: string; token: string },
  clock: () => number = Date.now,
): Promise<UploadCheckPrincipal> {
  resourceId.parse(input.ownerId);
  z.uuid().parse(input.uploadId);
  z.uuid().parse(input.token);
  const proof = Object.freeze({}) as UploadCheckPrincipal;
  uploadChecks.set(proof, { database, ...input, clock });
  await uploadCheckContext(proof, database);
  return proof;
}
export async function uploadCheckContext(
  proof: UploadCheckPrincipal,
  database: AuthDatabase,
) {
  const context = uploadChecks.get(proof);
  if (!context || context.database !== database)
    throw new AuthorizationError(401);
  const row = await database
    .prepare(
      `SELECT u.id,u.object_key,u.size_bytes FROM UploadSession u JOIN ProjectUpload w ON w.upload_id=u.id AND w.user_id=u.user_id JOIN User a ON a.id=u.user_id WHERE u.user_id=?1 AND u.id=?2 AND u.status='complete' AND w.state='checking' AND w.lease_token=?3 AND w.lease_until>?4 AND NOT EXISTS(SELECT 1 FROM AccountDeletion WHERE user_id=?1)`,
    )
    .bind(context.ownerId, context.uploadId, context.token, context.clock())
    .first<{ id: string; object_key: string; size_bytes: number }>();
  if (!row) throw new AuthorizationError(401);
  if (
    row.object_key !==
    `users/${context.ownerId}/projects/${context.uploadId}/source`
  )
    throw new AuthorizationError(403);
  return {
    ownerId: context.ownerId,
    uploadId: context.uploadId,
    key: row.object_key,
    sizeBytes: row.size_bytes,
  };
}
/** Validate an opaque R2 key, not a filesystem path or a client-supplied owner. */
export function validateProjectObjectKey(
  principal: Principal,
  projectId: string,
  key: string,
  write: boolean,
) {
  const context = authorizationContext(principal, write);
  resourceId.parse(projectId);
  const prefix = `users/${context.userId}/projects/${projectId}/`;
  const parsed = z.string().max(1024).safeParse(key);
  if (
    !parsed.success ||
    !key.startsWith(prefix) ||
    !key
      .slice(prefix.length)
      .split("/")
      .every((part) => /^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/.test(part))
  )
    throw new AuthorizationError(403);
  return key;
}

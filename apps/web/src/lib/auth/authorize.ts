import { z } from "zod";
import { loadAppConfig } from "../config";
import { t } from "../i18n/en";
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

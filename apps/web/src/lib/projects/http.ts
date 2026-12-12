import { z } from "zod";
import { AuthorizationError } from "../auth/authorize";
import { t } from "../i18n";
export function projectJson(
  body: unknown,
  status = 200,
  headers: Record<string, string> = {},
) {
  return Response.json(body, {
    status,
    headers: {
      "Cache-Control": "no-store",
      "Referrer-Policy": "no-referrer",
      ...headers,
    },
  });
}
export class ProjectRequestError extends Error {
  constructor(
    readonly status: number,
    readonly key:
      | "projectUnavailable"
      | "uploadConflict"
      | "projectSaving" = "projectUnavailable",
  ) {
    super(t(key));
  }
}
export function projectError(error: unknown) {
  if (
    error instanceof AuthorizationError ||
    error instanceof ProjectRequestError
  )
    return projectJson({ error: error.message }, error.status);
  if (error instanceof z.ZodError || error instanceof SyntaxError)
    return projectJson({ error: t("uploadInput") }, 400);
  return projectJson({ error: t("projectUnavailable") }, 503);
}
export async function completionBody(request: Request): Promise<unknown> {
  if (
    request.headers.get("content-type")?.split(";")[0]?.trim() !==
    "application/json"
  )
    throw new ProjectRequestError(415);
  const reader = request.body?.getReader();
  if (!reader) throw new ProjectRequestError(400);
  let size = 0;
  const chunks: Uint8Array[] = [];
  while (true) {
    const p = await reader.read();
    if (p.done) break;
    size += p.value.length;
    if (size > 32768) {
      await reader.cancel();
      throw new ProjectRequestError(413);
    }
    chunks.push(p.value);
  }
  const bytes = new Uint8Array(size);
  let n = 0;
  for (const p of chunks) {
    bytes.set(p, n);
    n += p.length;
  }
  return JSON.parse(
    new TextDecoder("utf-8", { fatal: true }).decode(bytes),
  ) as unknown;
}

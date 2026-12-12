import { t } from "../i18n";
export async function readProjectJson(response: Response): Promise<unknown> {
  const reader = response.body?.getReader();
  if (!reader) throw Error(t("projectUnavailable"));
  let size = 0;
  const parts: Uint8Array[] = [];
  while (true) {
    const next = await reader.read();
    if (next.done) break;
    size += next.value.length;
    if (size > 131072) {
      await reader.cancel();
      throw Error(t("projectUnavailable"));
    }
    parts.push(next.value);
  }
  const bytes = new Uint8Array(size);
  let n = 0;
  for (const p of parts) {
    bytes.set(p, n);
    n += p.length;
  }
  return JSON.parse(
    new TextDecoder("utf-8", { fatal: true }).decode(bytes),
  ) as unknown;
}
export function safeWorkspaceReturn(value: string | null) {
  return value &&
    /^\/(?:new|projects(?:\/[a-f0-9-]{36}(?:\/platforms)?)?)$/.test(value)
    ? value
    : "/new";
}
export function returnToSignIn() {
  location.assign(
    `/login?returnTo=${encodeURIComponent(safeWorkspaceReturn(location.pathname))}`,
  );
}

import { createWriteStream } from "node:fs";
import { mkdir, readFile, writeFile, rename, rm } from "node:fs/promises";
import { join } from "node:path";
import { Writable } from "node:stream";
import {
  probeRequestSchema,
  probeResultSchema,
  probeIdentityText,
  probeJobKey,
  probeMac,
  verifyProbeMac,
  PROBE_VERSION,
  type ProbeResult,
} from "@clipverti/shared/media-probe";
import { probeLocalVideo } from "./probe";

export interface ProbeServiceConfig {
  secret: string;
  storageOrigin: string;
  bucket: string;
  workDirectory: string;
}
async function boundedBody(response: Request, max: number) {
  const reader = response.body?.getReader();
  if (!reader) throw Error("body missing");
  let size = 0;
  const parts: Uint8Array[] = [];
  while (true) {
    const next = await reader.read();
    if (next.done) break;
    size += next.value.length;
    if (size > max) {
      await reader.cancel();
      throw Error("body too large");
    }
    parts.push(next.value);
  }
  const all = new Uint8Array(size);
  let offset = 0;
  for (const part of parts) {
    all.set(part, offset);
    offset += part.length;
  }
  return new TextDecoder("utf-8", { fatal: true }).decode(all);
}
/** CPU endpoint implementation. The transport host mounts this at POST /probe; no external service is deployed here. */
export function createProbeService(config: ProbeServiceConfig) {
  if (
    config.secret.length < 32 ||
    !/^https:\/\/[a-f0-9]{32}\.r2\.cloudflarestorage\.com$/.test(
      config.storageOrigin,
    ) ||
    !/^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$/.test(config.bucket)
  )
    throw Error("Invalid probe service configuration");
  return async (request: Request): Promise<Response> => {
    const plain = (status: number) =>
      new Response(null, { status, headers: { "Cache-Control": "no-store" } });
    let directory: string | undefined;
    try {
      if (
        request.method !== "POST" ||
        new URL(request.url).pathname !== "/probe"
      )
        return plain(405);
      const body = await boundedBody(request, 16384);
      if (
        !(await verifyProbeMac(
          config.secret,
          "request",
          body,
          request.headers.get("X-Clipverti-Probe-Signature"),
        ))
      )
        return plain(401);
      const parsed = probeRequestSchema.safeParse(JSON.parse(body));
      if (!parsed.success) return plain(400);
      const input = parsed.data,
        now = Date.now();
      if (input.expiresAt <= now || input.expiresAt > now + 900_000)
        return plain(401);
      const url = new URL(input.readUrl),
        ttl = Number(url.searchParams.get("X-Amz-Expires"));
      if (
        url.origin !== config.storageOrigin ||
        url.username ||
        url.password ||
        url.hash ||
        url.pathname !== `/${config.bucket}/${input.identity.objectKey}` ||
        ttl < 1 ||
        ttl > 900 ||
        !Number.isInteger(ttl) ||
        url.searchParams.has("uploadId") ||
        url.searchParams.has("partNumber")
      )
        return plain(400);
      const signed = async (result: ProbeResult) => {
        const text = JSON.stringify(probeResultSchema.parse(result));
        return new Response(text, {
          status: 200,
          headers: {
            "Content-Type": "application/json",
            "Cache-Control": "no-store",
            "X-Clipverti-Probe-Signature": await probeMac(
              config.secret,
              "response",
              text,
            ),
          },
        });
      };
      const id = await probeJobKey(input.identity);
      directory = join(config.workDirectory, id);
      await mkdir(config.workDirectory, { recursive: true, mode: 0o700 });
      try {
        await mkdir(directory, { mode: 0o700 });
      } catch (error) {
        if (
          !(error instanceof Error) ||
          !("code" in error) ||
          error.code !== "EEXIST"
        )
          throw error;
        try {
          const text = await readFile(join(directory, "result.json"), "utf8");
          if (text.length > 16384) return plain(503);
          const saved = probeResultSchema.parse(JSON.parse(text));
          if (
            probeIdentityText(saved.identity) !==
            probeIdentityText(input.identity)
          )
            return plain(409);
          return signed(saved);
        } catch {
          return plain(409);
        }
      }
      let result: ProbeResult;
      const file = join(directory, "source");
      try {
        const response = await fetch(input.readUrl, {
          redirect: "error",
          credentials: "omit",
          headers: { "If-Match": `"${input.identity.etag}"` },
          signal: AbortSignal.any([
            request.signal,
            AbortSignal.timeout(300_000),
          ]),
        });
        if (response.status === 412)
          result = {
            version: PROBE_VERSION,
            identity: input.identity,
            outcome: { state: "rejected", reason: "changed" },
          };
        else {
          if (response.status !== 200 || !response.body)
            throw Error("Download unavailable");
          const etag = response.headers.get("etag")?.replace(/^"(.*)"$/, "$1");
          if (etag !== input.identity.etag) {
            await response.body.cancel();
            throw Error("Object identity changed");
          }
          const length = response.headers.get("content-length");
          if (length !== null && Number(length) !== input.identity.sizeBytes) {
            await response.body.cancel();
            throw Error("Object size changed");
          }
          const reader = response.body.getReader(),
            stream = createWriteStream(file, { flags: "wx", mode: 0o600 }),
            writer = Writable.toWeb(stream).getWriter();
          let size = 0;
          try {
            while (true) {
              const part = await reader.read();
              if (part.done) break;
              size += part.value.length;
              if (size > input.identity.sizeBytes) {
                await reader.cancel();
                throw Error("Object too large");
              }
              await writer.write(part.value);
            }
            await writer.close();
            result =
              size !== input.identity.sizeBytes
                ? {
                    version: PROBE_VERSION,
                    identity: input.identity,
                    outcome: { state: "rejected", reason: "changed" },
                  }
                : await probeLocalVideo(file, input.identity, request.signal);
          } catch (error) {
            await reader.cancel().catch(() => {});
            await writer.abort().catch(() => {});
            throw error;
          }
        }
        if (result.outcome.state !== "unavailable") {
          const temporary = join(directory, "result.pending.json");
          await writeFile(temporary, JSON.stringify(result), {
            flag: "wx",
            mode: 0o600,
          });
          await rename(temporary, join(directory, "result.json"));
        }
      } catch {
        result = {
          version: PROBE_VERSION,
          identity: input.identity,
          outcome: { state: "unavailable", reason: "unavailable" },
        };
      } finally {
        await rm(file, { force: true }).catch(() => {});
      }
      // A directory without a final receipt is an explicit uncertain outcome, never an automatic paid replay.
      return signed(result);
    } catch {
      return plain(503);
    }
  };
}

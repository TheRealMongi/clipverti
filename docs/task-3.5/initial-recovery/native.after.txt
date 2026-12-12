import { spawn } from "node:child_process";
import { lstat } from "node:fs/promises";
import { z } from "zod";
import {
  probeIdentitySchema,
  probeMetadataSchema,
  PROBE_VERSION,
  VIDEO_MAX_BYTES,
  VIDEO_MAX_DURATION_MS,
  type ProbeIdentity,
  type ProbeResult,
} from "@clipverti/shared/media-probe";

const numeric = z
  .union([z.string(), z.number()])
  .transform(Number)
  .refine(Number.isFinite);
const rawSchema = z.object({
  format: z.object({
    format_name: z.string(),
    duration: numeric,
    size: numeric,
    start_time: numeric.optional(),
  }),
  streams: z
    .array(
      z.object({
        index: z.number().int().nonnegative(),
        codec_type: z.string(),
        codec_name: z.string().optional(),
        width: z.number().optional(),
        height: z.number().optional(),
        duration: numeric.optional(),
        start_time: numeric.optional(),
        disposition: z
          .object({ attached_pic: z.number().optional() })
          .optional(),
      }),
    )
    .max(128),
});
class ProcessFailure extends Error {
  constructor(readonly kind: "invalid" | "unavailable") {
    super(kind);
  }
}

/** No shell, no input network, bounded output/time; errors never include file paths or media diagnostics. */
function run(
  executable: string,
  args: string[],
  timeout: number,
  signal?: AbortSignal,
): Promise<string> {
  return new Promise((resolve, reject) => {
    let bytes = 0,
      stderrBytes = 0,
      overflow = false,
      timedOut = false;
    const chunks: Buffer[] = [];
    const child = spawn(executable, args, {
      shell: false,
      stdio: ["ignore", "pipe", "pipe"],
      ...(signal ? { signal } : {}),
      windowsHide: true,
    });
    const timer = setTimeout(() => {
      timedOut = true;
      child.kill("SIGKILL");
    }, timeout);
    child.stdout.on("data", (chunk: Buffer) => {
      bytes += chunk.length;
      if (bytes > 65536) {
        overflow = true;
        child.kill("SIGKILL");
      } else chunks.push(chunk);
    });
    child.stderr.on("data", (chunk: Buffer) => {
      stderrBytes += chunk.length;
      if (stderrBytes > 65536) {
        overflow = true;
        child.kill("SIGKILL");
      }
    });
    child.on("error", () => {
      clearTimeout(timer);
      if (signal?.aborted) child.kill("SIGKILL");
      reject(new ProcessFailure("unavailable"));
    });
    child.on("close", (code) => {
      clearTimeout(timer);
      if (timedOut || signal?.aborted)
        reject(new ProcessFailure("unavailable"));
      else if (code !== 0 || overflow) reject(new ProcessFailure("invalid"));
      else resolve(Buffer.concat(chunks).toString("utf8"));
    });
  });
}

export async function probeLocalVideo(
  path: string,
  input: ProbeIdentity,
  signal?: AbortSignal,
): Promise<ProbeResult> {
  const identity = probeIdentitySchema.parse(input);
  const result = (outcome: ProbeResult["outcome"]): ProbeResult => ({
    version: PROBE_VERSION,
    identity,
    outcome,
  });
  try {
    const before = await lstat(path);
    if (!before.isFile() || before.isSymbolicLink())
      return result({ state: "rejected", reason: "invalid_video" });
    if (before.size > VIDEO_MAX_BYTES)
      return result({ state: "rejected", reason: "too_large" });
    if (before.size !== identity.sizeBytes)
      return result({ state: "rejected", reason: "changed" });
    const stdout = await run(
      "ffprobe",
      [
        "-v",
        "error",
        "-protocol_whitelist",
        "file,pipe",
        "-f",
        "mov",
        "-enable_drefs",
        "0",
        "-use_absolute_path",
        "0",
        "-show_entries",
        "format=format_name,duration,size,start_time:stream=index,codec_type,codec_name,width,height,duration,start_time:stream_disposition=attached_pic",
        "-of",
        "json",
        path,
      ],
      60_000,
      signal,
    );
    const parsed = rawSchema.safeParse(JSON.parse(stdout));
    if (!parsed.success)
      return result({ state: "rejected", reason: "invalid_video" });
    const media = parsed.data,
      video = media.streams.find(
        (s) => s.codec_type === "video" && s.disposition?.attached_pic !== 1,
      );
    if (
      !media.format.format_name
        .split(",")
        .some((f) => f === "mov" || f === "mp4") ||
      !video ||
      media.format.size !== before.size ||
      media.format.duration <= 0 ||
      !video.codec_name
    )
      return result({ state: "rejected", reason: "invalid_video" });
    const origin = Math.min(
      media.format.start_time ?? 0,
      ...media.streams.map((s) => s.start_time ?? media.format.start_time ?? 0),
    );
    const duration = Math.max(
      media.format.duration,
      ...media.streams
        .filter((s) => s.duration !== undefined)
        .map((s) => (s.start_time ?? origin) + (s.duration ?? 0) - origin),
    );
    const durationMs = Math.ceil(duration * 1000);
    if (durationMs > VIDEO_MAX_DURATION_MS)
      return result({ state: "rejected", reason: "too_long" });
    const metadata = probeMetadataSchema.safeParse({
      sizeBytes: before.size,
      durationMs,
      width: video.width,
      height: video.height,
      codec: video.codec_name,
      hasAudio: media.streams.some((s) => s.codec_type === "audio"),
      frameDecoded: true,
    });
    if (!metadata.success)
      return result({ state: "rejected", reason: "invalid_video" });
    const decoded = await run(
      "ffmpeg",
      [
        "-nostdin",
        "-v",
        "error",
        "-xerror",
        "-max_alloc",
        "268435456",
        "-protocol_whitelist",
        "file,pipe",
        "-f",
        "mov",
        "-enable_drefs",
        "0",
        "-use_absolute_path",
        "0",
        "-threads",
        "1",
        "-i",
        path,
        "-map",
        `0:${video.index}`,
        "-frames:v",
        "1",
        "-an",
        "-sn",
        "-dn",
        "-filter_threads",
        "1",
        "-progress",
        "pipe:1",
        "-f",
        "null",
        "-",
      ],
      30_000,
      signal,
    );
    if (!/^frame=[1-9]\d*\s*$/m.test(decoded))
      return result({ state: "rejected", reason: "invalid_video" });
    const after = await lstat(path);
    if (
      after.size !== before.size ||
      after.mtimeMs !== before.mtimeMs ||
      after.ino !== before.ino
    )
      return result({ state: "rejected", reason: "changed" });
    return result({ state: "ready", metadata: metadata.data });
  } catch (error) {
    return error instanceof ProcessFailure && error.kind === "unavailable"
      ? result({ state: "unavailable", reason: "unavailable" })
      : result({ state: "rejected", reason: "invalid_video" });
  }
}

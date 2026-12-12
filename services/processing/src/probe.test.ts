import { execFileSync } from "node:child_process";
import {
  mkdtemp,
  stat,
  writeFile,
  readFile,
  rm,
  symlink,
  truncate,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { beforeAll, afterAll, describe, it, expect } from "vitest";
import { probeLocalVideo } from "./probe";
import type { ProbeIdentity } from "@clipverti/shared/media-probe";

let directory: string, video: string, long: string, edge: string, audio: string;
const id = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
async function identity(path: string): Promise<ProbeIdentity> {
  return {
    ownerId: "owner-a",
    uploadId: id,
    objectKey: `users/owner-a/projects/${id}/source`,
    sizeBytes: (await stat(path)).size,
    etag: "a".repeat(32),
  };
}
function generate(path: string, args: string[]) {
  execFileSync(
    "ffmpeg",
    ["-nostdin", "-v", "error", ...args, "-threads", "1", path],
    { timeout: 15000, stdio: ["ignore", "ignore", "pipe"], maxBuffer: 65536 },
  );
}
beforeAll(async () => {
  directory = await mkdtemp(join(tmpdir(), "clipverti-probe-native-"));
  video = join(directory, "video with spaces.mp4");
  long = join(directory, "long.mp4");
  edge = join(directory, "edge.mp4");
  audio = join(directory, "audio.mp4");
  generate(video, [
    "-f",
    "lavfi",
    "-i",
    "color=c=black:s=16x16:r=5",
    "-frames:v",
    "1",
    "-c:v",
    "libx264",
  ]);
  generate(long, [
    "-f",
    "lavfi",
    "-i",
    "color=c=black:s=16x16:r=1/5401",
    "-frames:v",
    "1",
    "-c:v",
    "libx264",
  ]);
  generate(edge, [
    "-f",
    "lavfi",
    "-i",
    "color=c=black:s=16x16:r=1/5400",
    "-frames:v",
    "1",
    "-c:v",
    "libx264",
  ]);
  generate(audio, [
    "-f",
    "lavfi",
    "-i",
    "sine=frequency=440:duration=0.2",
    "-vn",
    "-c:a",
    "aac",
  ]);
}, 30000);
afterAll(async () => {
  if (directory) await rm(directory, { recursive: true, force: true });
});
describe("actual CPU media probe", () => {
  it("rejects a playlist disguised as MP4 instead of following its file reference", async () => {
    const path = join(directory, "playlist.mp4");
    await writeFile(
      path,
      `#EXTM3U\n#EXT-X-TARGETDURATION:1\n#EXTINF:0.2,\n${video}\n#EXT-X-ENDLIST\n`,
    );
    expect((await probeLocalVideo(path, await identity(path))).outcome).toEqual(
      { state: "rejected", reason: "invalid_video" },
    );
  });

  it("accepts a real decoded video with no audio instead of trusting a filename", async () => {
    const renamed = join(directory, "not-a-video-name.bin");
    await writeFile(renamed, await readFile(video));
    const result = await probeLocalVideo(renamed, await identity(renamed));
    expect(result.outcome).toMatchObject({
      state: "ready",
      metadata: {
        width: 16,
        height: 16,
        codec: "h264",
        hasAudio: false,
        frameDecoded: true,
        durationMs: 200,
      },
    });
  }, 15000);
  it("rejects text disguised as MP4 and a truncated container", async () => {
    const wrong = join(directory, "wrong.mp4"),
      truncated = join(directory, "truncated.mp4");
    await writeFile(wrong, "not video");
    await writeFile(truncated, (await readFile(video)).subarray(0, 16));
    for (const path of [wrong, truncated])
      expect(
        (await probeLocalVideo(path, await identity(path))).outcome,
      ).toEqual({ state: "rejected", reason: "invalid_video" });
  }, 15000);
  it("rejects an audio-only MP4", async () => {
    expect(
      (await probeLocalVideo(audio, await identity(audio))).outcome,
    ).toEqual({ state: "rejected", reason: "invalid_video" });
  }, 15000);
  it("accepts exactly90minutes and rejects over90minutes using actual container duration", async () => {
    expect((await probeLocalVideo(long, await identity(long))).outcome).toEqual(
      { state: "rejected", reason: "too_long" },
    );
    expect(
      (await probeLocalVideo(edge, await identity(edge))).outcome,
    ).toMatchObject({ state: "ready", metadata: { durationMs: 5400000 } });
  }, 15000);
  it("checks actual size before probing (sparse file, no5GB allocation)", async () => {
    const path = join(directory, "sparse.mp4");
    await writeFile(path, "");
    await truncate(path, 5000000001);
    const input = { ...(await identity(video)), sizeBytes: 5000000000 };
    expect((await probeLocalVideo(path, input)).outcome).toEqual({
      state: "rejected",
      reason: "too_large",
    });
    await rm(path);
  });
  it("rejects size mismatch and symlinks", async () => {
    const input = await identity(video);
    expect(
      (
        await probeLocalVideo(video, {
          ...input,
          sizeBytes: input.sizeBytes + 1,
        })
      ).outcome,
    ).toEqual({ state: "rejected", reason: "changed" });
    const link = join(directory, "link.mp4");
    await symlink(video, link);
    expect((await probeLocalVideo(link, input)).outcome).toEqual({
      state: "rejected",
      reason: "invalid_video",
    });
  });
  it("does not accept cancelled inspection", async () => {
    const controller = new AbortController();
    controller.abort();
    expect(
      (await probeLocalVideo(video, await identity(video), controller.signal))
        .outcome.state,
    ).not.toBe("ready");
  });
});

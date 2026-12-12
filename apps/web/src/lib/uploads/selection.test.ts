import { describe, it, expect } from "vitest";
import { selectedVideo } from "./selection";
import { publicUploadConfig } from "./public-config";
describe("video picker boundaries", () => {
  it("requires exactly one supported nonempty video", () => {
    const file = new File(["x"], "video.mp4", { type: "video/mp4" });
    expect(selectedVideo([]).error).toBeTruthy();
    expect(selectedVideo([file, file]).error).toBeTruthy();
    expect(selectedVideo([new File([], "empty.mp4")]).error).toBeTruthy();
    expect(selectedVideo([new File(["x"], "video.mkv")]).error).toBeTruthy();
    expect(
      selectedVideo([new File(["x"], "video.mp4", { type: "text/plain" })])
        .error,
    ).toBeTruthy();
    expect(selectedVideo([file]).file).toBe(file);
    expect(selectedVideo([new File(["x"], "phone.MOV")]).file).toBeDefined();
  });
  it("rejects over-limit selection without reading video bytes", () => {
    const file = new File(["x"], "large.mp4", { type: "video/mp4" });
    Object.defineProperty(file, "size", { value: 5000000001 });
    expect(selectedVideo([file]).error).toContain("5 GB");
  });
  it("serializes only explicitly public configuration and honours disablement", () => {
    const env = {
      UPLOADS_ENABLED: "true",
      R2_ACCOUNT_ID: "1".repeat(32),
      R2_UPLOAD_BUCKET: "private-media",
      R2_UPLOAD_SECRET_ACCESS_KEY: "never-serialize",
      AUTH_SECRET: "never-serialize",
    };
    expect(publicUploadConfig(env)).toEqual({
      uploadOrigin: `https://${"1".repeat(32)}.r2.cloudflarestorage.com`,
      bucket: "private-media",
    });
    expect(JSON.stringify(publicUploadConfig(env))).not.toContain(
      "never-serialize",
    );
    expect(publicUploadConfig({ ...env, UPLOADS_ENABLED: "false" })).toBeNull();
    expect(
      publicUploadConfig({ ...env, R2_ACCOUNT_ID: "foreign/path" }),
    ).toBeNull();
  });
});

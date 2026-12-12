import { t } from "../i18n";
import { uploadStartSchema, MAX_UPLOAD_BYTES } from "./config";

export const VIDEO_ACCEPT = ".mp4,.mov,video/mp4,video/quicktime";
export function selectedVideo(
  files: File[],
): { file: File; error?: never } | { error: string; file?: never } {
  if (files.length !== 1) return { error: t("uploadOneFile") };
  const file = files[0];
  if (!file) return { error: t("uploadOneFile") };
  if (file.size > MAX_UPLOAD_BYTES) return { error: t("uploadTooLarge") };
  const input = uploadStartSchema.safeParse({
    requestId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
    fileName: file.name,
    sizeBytes: file.size,
    contentType:
      file.type ||
      (/\.mov$/i.test(file.name) ? "video/quicktime" : "video/mp4"),
  });
  if (!input.success) return { error: t("uploadInput") };
  return { file };
}

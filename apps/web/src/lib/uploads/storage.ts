import { AwsClient } from "aws4fetch";
import type { DeletionStorage } from "../account/deletion";
import {
  PART_URL_SECONDS,
  type SigningConfig,
  UPLOAD_PART_BYTES,
} from "./config";

/** Narrow capability facade matching R2's documented binding methods. */
export interface UploadStorage extends DeletionStorage {
  createMultipartUpload(
    key: string,
    options: {
      httpMetadata: { contentType: string };
      customMetadata?: Record<string, string>;
    },
  ): Promise<{ key: string; uploadId: string; abort(): Promise<void> }>;
  resumeMultipartUpload(
    key: string,
    uploadId: string,
  ): { abort(): Promise<void> };
}
export function partSigner(config: SigningConfig) {
  const client = new AwsClient({
    accessKeyId: config.R2_UPLOAD_ACCESS_KEY_ID,
    secretAccessKey: config.R2_UPLOAD_SECRET_ACCESS_KEY,
    service: "s3",
    region: "auto",
    retries: 0,
  });
  return async (
    key: string,
    uploadId: string,
    size: number,
    expiresAt: number,
    now: number,
  ) => {
    const ttl = Math.min(
      PART_URL_SECONDS,
      Math.floor((expiresAt - now) / 1000),
    );
    if (ttl < 1) throw Error("Upload expired");
    const date = new Date(now).toISOString().replace(/[:-]|\.\d{3}/g, "");
    const parts = [];
    for (
      let number = 1;
      number <= Math.ceil(size / UPLOAD_PART_BYTES);
      number++
    ) {
      const url = new URL(
        `https://${config.R2_ACCOUNT_ID}.r2.cloudflarestorage.com/${config.R2_UPLOAD_BUCKET}/${key.split("/").map(encodeURIComponent).join("/")}`,
      );
      url.searchParams.set("uploadId", uploadId);
      url.searchParams.set("partNumber", String(number));
      url.searchParams.set("X-Amz-Expires", String(ttl));
      const signed = await client.sign(url, {
        method: "PUT",
        headers: { "Content-Type": "application/octet-stream" },
        aws: { signQuery: true, allHeaders: true, datetime: date },
      });
      const offset = (number - 1) * UPLOAD_PART_BYTES;
      parts.push({
        partNumber: number,
        offset,
        sizeBytes: Math.min(UPLOAD_PART_BYTES, size - offset),
        url: signed.url,
      });
    }
    return {
      parts,
      urlExpiresAt: now + ttl * 1000,
      headers: { "Content-Type": "application/octet-stream" },
    };
  };
}

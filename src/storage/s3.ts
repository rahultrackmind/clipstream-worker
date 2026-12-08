import { createReadStream, createWriteStream } from "node:fs";
import { stat } from "node:fs/promises";
import type { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import {
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { env } from "../config/env";
import { hashStream } from "../lib/hash-stream.js";
import path from "node:path";

export const s3 = new S3Client({
  endpoint: env.s3Endpoint,
  region: env.s3Region,
  forcePathStyle: true,
  credentials: {
    accessKeyId: env.s3AccessKey,
    secretAccessKey: env.s3SecretKey,
  },
  requestChecksumCalculation: "WHEN_REQUIRED",
  responseChecksumValidation: "WHEN_REQUIRED",
});
const BUCKET = env.s3Bucket;

export async function downloadToFile(key: string, file: string) {
  const out = await s3.send(new GetObjectCommand({ Bucket: BUCKET, Key: key }));
  if (!out.Body) throw new Error(`Empty object: ${key}`);
  const hasher = hashStream();
  await pipeline(out.Body as Readable, hasher.stream, createWriteStream(file));
  return hasher.result();
}

export async function uploadFile(
  key: string,
  file: string,
  contentType: string,
) {
  const { size } = await stat(file);
  await s3.send(
    new PutObjectCommand({
      Bucket: BUCKET,
      Key: key,
      ContentType: contentType,
      Body: createReadStream(file),
      ContentLength: size,
    }),
  );
}
const CONTENT_TYPES: Record<string, string> = {
  ".m3u8": "application/vnd.apple.mpegurl",
  ".ts": "video/mp2t",
};
const IMMUTABLE = "public, max-age=31536000, immutable";

async function uploadPublic(key: string, file: string) {
  const { size } = await stat(file);
  await s3.send(
    new PutObjectCommand({
      Bucket: BUCKET,
      Key: key,
      Body: createReadStream(file),
      ContentLength: size,
      ContentType:
        CONTENT_TYPES[path.extname(file)] ?? "application/octet-stream",
      CacheControl: IMMUTABLE,
    }),
  );
}
export async function uploadFiles(
  files: { key: string; file: string }[],
  concurrency = 8,
) {
  const queue = [...files];
  async function worker() {
    for (let item = queue.shift(); item; item = queue.shift()) {
      await uploadPublic(item.key, item.file);
    }
  }
  await Promise.all(Array.from({ length: concurrency }, worker));
}

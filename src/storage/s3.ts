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

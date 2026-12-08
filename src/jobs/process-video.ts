import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { MediaError } from "../media/errors";
import { probe } from "../media/ffprobe";
import { makeThumbnail, transcodeSample } from "../media/ffmpeg";
import { downloadToFile, uploadFile } from "../storage/s3";

const MAX_DURATION_SEC = 3 * 60 * 60;
type Progress = (stage: string, fraction: number) => void;
export async function processVideo(
  videoId: string,
  rawKey: string,
  onProgress: Progress,
) {
  const dir = await mkdtemp(path.join(os.tmpdir(), "clipstream-job-"));
  try {
    const input = path.join(dir, "source");
    onProgress("download", 0);
    const { sha256, bytes } = await downloadToFile(rawKey, input);

    const info = await probe(input);
    if (info.durationSec > MAX_DURATION_SEC)
      throw new MediaError("Video is longer than 3 hours");

    const thumb = path.join(dir, "thumb.jpg");
    await makeThumbnail(input, thumb, Math.min(5, info.durationSec / 2));
    const thumbnailKey = `thumbnails/${videoId}.jpg`;
    await uploadFile(thumbnailKey, thumb, "image/jpeg");
    const started = performance.now();
    await transcodeSample(
      input,
      path.join(dir, "sample-720p.mp4"),
      720,
      info.durationSec,
      (f) => onProgress("transcode", f),
    );
    const seconds = (performance.now() - started) / 1000;

    return {
      sha256,
      bytes,
      info,
      thumbnailKey,
      speedX: info.durationSec / seconds,
    };
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

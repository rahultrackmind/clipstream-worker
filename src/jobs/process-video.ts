import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { MediaError } from "../media/errors";
import { probe } from "../media/ffprobe";
import { makeThumbnail, transcodeSample } from "../media/ffmpeg";
import { downloadToFile, uploadFile } from "../storage/s3";
import { randomUUID } from "node:crypto";
import { mkdir, readdir } from "node:fs/promises";
import { planRenditions } from "../media/ladder";
import { transcodeHls } from "../media/hls";
import { writeMasterPlaylist } from "../media/master-playlist";
import { uploadFiles } from "../storage/s3";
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

    const renditions = planRenditions(info);
    const hlsDir = path.join(dir, "hls");
    for (const [i, r] of renditions.entries()) {
      const outDir = path.join(hlsDir, r.name);
      await mkdir(outDir, { recursive: true });
      await transcodeHls(input, outDir, r, info.durationSec, (f) =>
        onProgress("transcode", (i + f) / renditions.length),
      );
    }
    await writeMasterPlaylist(path.join(hlsDir, "master.m3u8"), renditions);
    const prefix = `hls/${videoId}/${randomUUID().slice(0, 8)}`;
    const segments: { key: string; file: string }[] = [];
    const playlists: { key: string; file: string }[] = [];
    for (const r of renditions) {
      for (const name of await readdir(path.join(hlsDir, r.name))) {
        const item = {
          key: `${prefix}/${r.name}/${name}`,
          file: path.join(hlsDir, r.name, name),
        };
        (name.endsWith(".ts") ? segments : playlists).push(item);
      }
    }
    onProgress("upload", 0);
    await uploadFiles(segments);
    await uploadFiles(playlists);
    const masterKey = `${prefix}/master.m3u8`;
    await uploadFiles([
      { key: masterKey, file: path.join(hlsDir, "master.m3u8") },
    ]);
    return {
      sha256,
      bytes,
      info,
      thumbnailKey,
      masterKey,
      renditions: renditions.map((r) => ({
        quality: r.name,
        width: r.width,
        height: r.height,
        bitrateKbps: r.videoKbps,
        playlistKey: `${prefix}/${r.name}/index.m3u8`,
      })),
    };
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

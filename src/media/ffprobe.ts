import { z } from "zod";
import { MediaError } from "./errors";
import { runProcess } from "./run-process";

const probeSchema = z.object({
  format: z.object({ duration: z.string().optional() }),
  streams: z.array(
    z.object({
      codec_type: z.string(),
      codec_name: z.string().optional(),
      width: z.number().optional(),
      height: z.number().optional(),
    }),
  ),
});

export type MediaInfo = {
  durationSec: number;
  width: number;
  height: number;
  videoCodec: string;
  hasAudio: boolean;
};

export async function probe(file: string): Promise<MediaInfo> {
  let stdout: string;
  try {
    ({ stdout } = await runProcess(
      "ffprobe",
      [
        "-v",
        "error",
        "-print_format",
        "json",
        "-show_format",
        "-show_streams",
        file,
      ],
      { timeoutMs: 30_000 },
    ));
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === "ENOENT") throw err; // ffprobe missing: not the file's fault
    throw new MediaError(`Unreadable media file: ${(err as Error).message}`);
  }

  const data = probeSchema.parse(JSON.parse(stdout));
  const video = data.streams.find((s) => s.codec_type === "video");
  const durationSec = Number(data.format.duration);

  if (!video?.width || !video.height)
    throw new MediaError("No video stream found");
  if (!Number.isFinite(durationSec) || durationSec <= 0)
    throw new MediaError("Unknown duration");

  return {
    durationSec,
    width: video.width,
    height: video.height,
    videoCodec: video.codec_name ?? "unknown",
    hasAudio: data.streams.some((s) => s.codec_type === "audio"),
  };
}

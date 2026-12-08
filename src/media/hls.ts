import path from "node:path";
import { AUDIO_KBPS, type Rendition } from "./ladder";
import { runProcess } from "./run-process";

export async function transcodeHls(
  input: string,
  outDir: string,
  r: Rendition,
  durationSec: number,
  onProgress: (fraction: number) => void,
) {
  const scale = r.portrait ? `scale=${r.width}:-2` : `scale=-2:${r.height}`;
  const video = [
    "-map",
    "0:v:0",
    "-vf",
    scale,
    "-c:v",
    "libx264",
    "-preset",
    "veryfast",
    "-profile:v",
    "main",
    "-b:v",
    `${r.videoKbps}k`,
    "-maxrate",
    `${r.maxKbps}k`,
    "-bufsize",
    `${r.videoKbps * 2}k`,
    "-force_key_frames",
    "expr:gte(t,n_forced*2)",
    "-sc_threshold",
    "0",
  ];
  const audio = [
    "-map",
    "0:a:0?",
    "-c:a",
    "aac",
    "-b:a",
    `${AUDIO_KBPS}k`,
    "-ac",
    "2",
  ];
  const hls = [
    "-f",
    "hls",
    "-hls_time",
    "6",
    "-hls_playlist_type",
    "vod",
    "-hls_segment_filename",
    path.join(outDir, "seg_%05d.ts"),
    path.join(outDir, "index.m3u8"),
  ];

  await runProcess(
    "ffmpeg",
    [
      "-v",
      "error",
      "-i",
      input,
      ...video,
      ...audio,
      "-progress",
      "pipe:1",
      "-nostats",
      "-y",
      ...hls,
    ],
    {
      timeoutMs: Math.max(120_000, durationSec * 1000 * 5),
      onStdoutLine: (line) => {
        const [key, value] = line.split("=");
        if (key === "out_time_us" && value)
          onProgress(Math.min(1, Number(value) / 1e6 / durationSec));
      },
    },
  );
}

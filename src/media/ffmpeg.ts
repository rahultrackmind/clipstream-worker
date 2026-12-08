import { runProcess } from "./run-process";

export async function makeThumbnail(
  input: string,
  output: string,
  atSec: number,
) {
  await runProcess(
    "ffmpeg",
    [
      "-v",
      "error",
      "-ss",
      atSec.toFixed(2),
      "-i",
      input,
      "-frames:v",
      "1",
      "-vf",
      "scale=640:-2",
      "-q:v",
      "3",
      "-y",
      output,
    ],
    { timeoutMs: 60_000 },
  );
}
export async function transcodeSample(
  input: string,
  output: string,
  height: number,
  durationSec: number,
  onProgress: (fraction: number) => void,
) {
  await runProcess(
    "ffmpeg",
    [
      "-v",
      "error",
      "-i",
      input,
      "-vf",
      `scale=-2:${height}`,
      "-c:v",
      "libx264",
      "-preset",
      "veryfast",
      "-crf",
      "23",
      "-c:a",
      "aac",
      "-b:a",
      "128k",
      "-progress",
      "pipe:1",
      "-nostats",
      "-y",
      output,
    ],
    {
      timeoutMs: Math.max(60_000, durationSec * 1000 * 5),
      onStdoutLine: (line) => {
        const [key, value] = line.split("=");
        if (key === "out_time_us" && value) {
          onProgress(Math.min(1, Number(value) / 1e6 / durationSec));
        }
      },
    },
  );
}

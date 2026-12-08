import { writeFile } from "node:fs/promises";
import { AUDIO_KBPS, type Rendition } from "./ladder";

export async function writeMasterPlaylist(
  file: string,
  renditions: Rendition[],
) {
  const lines = ["#EXTM3U", "#EXT-X-VERSION:3"];
  for (const r of renditions) {
    const bandwidth = (r.maxKbps + AUDIO_KBPS) * 1000;
    lines.push(
      `#EXT-X-STREAM-INF:BANDWIDTH=${bandwidth},RESOLUTION=${r.width}x${r.height}`,
    );
    lines.push(`${r.name}/index.m3u8`);
  }
  await writeFile(file, lines.join("\n") + "\n");
}

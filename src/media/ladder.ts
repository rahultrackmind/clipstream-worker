import type { MediaInfo } from "./ffprobe";

export type Rung = {
  name: string;
  short: number;
  videoKbps: number;
  maxKbps: number;
};

const LADDER: Rung[] = [
  { name: "1080p", short: 1080, videoKbps: 5000, maxKbps: 5350 },
  { name: "720p", short: 720, videoKbps: 2800, maxKbps: 2996 },
  { name: "480p", short: 480, videoKbps: 1400, maxKbps: 1498 },
  { name: "360p", short: 360, videoKbps: 800, maxKbps: 856 },
];
export const AUDIO_KBPS = 128;

const even = (n: number) => Math.max(2, Math.round(n / 2) * 2);
export type Rendition = Rung & {
  width: number;
  height: number;
  portrait: boolean;
};

export function planRenditions(info: MediaInfo): Rendition[] {
  const portrait = info.height > info.width;
  const sourceShort = Math.min(info.width, info.height);
  const sourceLong = Math.max(info.width, info.height);

  let rungs = LADDER.filter((r) => r.short <= sourceShort);
  if (rungs.length === 0)
    rungs = [{ ...LADDER[LADDER.length - 1]!, short: even(sourceShort) }];

  return rungs.map((r) => {
    const long = even((sourceLong * r.short) / sourceShort);
    return portrait
      ? { ...r, portrait, width: r.short, height: long }
      : { ...r, portrait, width: long, height: r.short };
  });
}

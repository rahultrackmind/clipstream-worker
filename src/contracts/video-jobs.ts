import { z } from "zod";

export const PROCESS_QUEUE = "video-processing";
export const EVENTS_QUEUE = "video-events";
export const progressChannel = (videoId: string) => `video-progress:${videoId}`;

export const processJobSchema = z.object({
  v: z.literal(1),
  videoId: z.uuid(),
  rawKey: z.string(),
});
export type ProcessJob = z.infer<typeof processJobSchema>;
const base = { v: z.literal(1), videoId: z.uuid() };

export const videoEventSchema = z.discriminatedUnion("type", [
  z.object({ ...base, type: z.literal("started") }),
  z.object({
    ...base,
    type: z.literal("completed"),
    masterKey: z.string().optional(),
    renditions: z
      .array(
        z.object({
          quality: z.string(),
          width: z.number(),
          height: z.number(),
          bitrateKbps: z.number(),
          playlistKey: z.string(),
        }),
      )
      .optional(),
    thumbnailKey: z.string(),
    durationSec: z.number(),
    width: z.number(),
    height: z.number(),
    sha256: z.string(),
  }),
  z.object({
    ...base,
    type: z.literal("failed"),
    reason: z.string(),
    permanent: z.boolean(),
  }),
]);
export type VideoEvent = z.infer<typeof videoEventSchema>;

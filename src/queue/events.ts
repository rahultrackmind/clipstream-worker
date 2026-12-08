import { Queue } from "bullmq";
import {
  EVENTS_QUEUE,
  progressChannel,
  videoEventSchema,
  type VideoEvent,
} from "../contracts/video-jobs";
import { redisConnection } from "./redis";

const eventsQueue = new Queue(EVENTS_QUEUE, {
  connection: redisConnection(),
  defaultJobOptions: {
    attempts: 10,
    backoff: { type: "exponential", delay: 1_000 },
    removeOnComplete: 1_000,
    removeOnFail: 5_000,
  },
});
const publisher = redisConnection();

export async function emitEvent(event: VideoEvent) {
  await eventsQueue.add(event.type, videoEventSchema.parse(event));
}
export function progressReporter(videoId: string) {
  let last = -1;
  return (stage: string, fraction: number) => {
    const percent = Math.floor(fraction * 100);
    if (percent < last + 5 && percent !== 100) return; // throttle: every 5%
    last = percent;
    void publisher.publish(
      progressChannel(videoId),
      JSON.stringify({ kind: "progress", stage, percent }),
    );
  };
}

import { UnrecoverableError, type Job } from "bullmq";
import { processJobSchema } from "../contracts/video-jobs";
import { MediaError } from "../media/errors";
import { emitEvent, progressReporter } from "../queue/events";
import { processVideo } from "./process-video";

export async function handleProcessJob(job: Job) {
  const parsed = processJobSchema.safeParse(job.data);
  if (!parsed.success)
    throw new UnrecoverableError(`Invalid job data: ${parsed.error.message}`);
  const { videoId, rawKey } = parsed.data;

  await emitEvent({ v: 1, type: "started", videoId });

  try {
    const r = await processVideo(videoId, rawKey, progressReporter(videoId));
    await emitEvent({
      v: 1,
      type: "completed",
      videoId,
      thumbnailKey: r.thumbnailKey,
      durationSec: r.info.durationSec,
      width: r.info.width,
      height: r.info.height,
      sha256: r.sha256,
      masterKey: r.masterKey,
      renditions: r.renditions,
    });
    return { ok: true };
  } catch (err) {
    const permanent = err instanceof MediaError;
    const lastAttempt = job.attemptsMade + 1 >= (job.opts.attempts ?? 1);
    if (permanent || lastAttempt) {
      await emitEvent({
        v: 1,
        type: "failed",
        videoId,
        reason: (err as Error).message,
        permanent,
      });
    }
    if (permanent) throw new UnrecoverableError((err as Error).message);
    throw err;
  }
}

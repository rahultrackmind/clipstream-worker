import { Worker } from "bullmq";
import { PROCESS_QUEUE } from "./contracts/video-jobs";
import { handleProcessJob } from "./jobs/handle-process-job";
import { redisConnection } from "./queue/redis";

const worker = new Worker(PROCESS_QUEUE, handleProcessJob, {
  connection: redisConnection(),
  concurrency: 1,
});

worker.on("completed", (job) =>
  console.log(`Job ${job.id} done`, job.returnvalue),
);
worker.on("failed", (job, err) =>
  console.error(
    `Job ${job?.id} failed on attempt ${job?.attemptsMade}: ${err.message}`,
  ),
);
console.log("Worker waiting for jobs");

async function shutdown(signal: string) {
  console.log(`${signal}: finishing the current job, then exiting`);
  await worker.close();
  process.exit(0);
}
process.on("SIGTERM", () => void shutdown("SIGTERM"));
process.on("SIGINT", () => void shutdown("SIGINT"));

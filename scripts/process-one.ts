import { processVideo } from "../src/jobs/process-video";

const videoId = process.argv[2];
if (!videoId) throw new Error("Usage: process-one <videoId>");

let lastShown = -1;
const result = await processVideo(
  videoId,
  `raw/${videoId}`,
  (stage, fraction) => {
    const pct = Math.floor(fraction * 100);
    if (pct >= lastShown + 5 || pct === 0) {
      lastShown = pct;
      console.log(`${stage}: ${pct}%`);
    }
  },
);

console.log(JSON.stringify(result, null, 2));

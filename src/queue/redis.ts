import { Redis } from "ioredis";
import { env } from "../config/env.js";

export function redisConnection() {
  return new Redis(env.redisUrl, { maxRetriesPerRequest: null });
}

import { Redis } from "@upstash/redis";
import { env } from "./env";

let client: Redis | null | undefined;

export function getRedis(): Redis | null {
  if (client === undefined) {
    const { UPSTASH_REDIS_REST_URL: url, UPSTASH_REDIS_REST_TOKEN: token } = env;
    // bounded latency: a slow Upstash must not eat the 30 s function budget (callers already fail soft)
    client =
      url && token
        ? new Redis({ url, token, retry: { retries: 1 }, signal: () => AbortSignal.timeout(1500) })
        : null;
  }
  return client;
}

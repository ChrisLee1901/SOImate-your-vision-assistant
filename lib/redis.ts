import { Redis } from "@upstash/redis";
import { env } from "./env";

let client: Redis | null | undefined;

export function getRedis(): Redis | null {
  if (client === undefined) {
    const { UPSTASH_REDIS_REST_URL: url, UPSTASH_REDIS_REST_TOKEN: token } = env;
    client = url && token ? new Redis({ url, token }) : null;
  }
  return client;
}

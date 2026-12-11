import { Ratelimit } from "@upstash/ratelimit";
import { getRedis } from "./redis";

let limiters: Ratelimit[] | undefined;

function get(): Ratelimit[] | null {
  const redis = getRedis();
  if (!redis) return null;
  limiters ??= [
    new Ratelimit({ redis, prefix: "soi:rl:10m", limiter: Ratelimit.slidingWindow(5, "10 m") }),
    new Ratelimit({ redis, prefix: "soi:rl:1d", limiter: Ratelimit.slidingWindow(15, "1 d") }),
  ];
  return limiters;
}

/** true = allowed. TTS/STT pass weight 2. */
export async function limit(ip: string, weight = 1): Promise<boolean> {
  const ls = get();
  if (!ls) {
    if (process.env.NODE_ENV === "production") return false; // fail closed, same as budget
    console.warn("ratelimit: no Upstash configured, allowing (dev)");
    return true;
  }
  for (const l of ls) {
    if (!(await l.limit(ip, { rate: weight })).success) return false;
  }
  return true;
}

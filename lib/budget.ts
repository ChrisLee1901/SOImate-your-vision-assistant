import { env } from "./env";
import type { ProviderId } from "./providers/types";
import { getRedis } from "./redis";

export type BudgetKind = "vision" | "tts" | "stt";

const caps = (): Partial<Record<string, number>> => ({
  "gemini:vision": env.BUDGET_GEMINI_VISION,
  "gemini:stt": env.BUDGET_GEMINI_STT,
  "gemini:tts": env.BUDGET_GEMINI_TTS,
  "cloudflare:vision": env.BUDGET_CF_VISION,
  "openrouter:vision": env.BUDGET_OR_VISION,
});

export function pacificDay(now: Date): string {
  // en-CA formats as YYYY-MM-DD
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Los_Angeles" }).format(now);
}

const key = (p: ProviderId, kind: BudgetKind) =>
  `soi:budget:${p}:${kind}:${pacificDay(new Date())}`;

export const budget = {
  async take(p: ProviderId, kind: BudgetKind): Promise<boolean> {
    const cap = caps()[`${p}:${kind}`];
    if (cap === undefined) return true; // no cap configured (fake provider in e2e)
    const redis = getRedis();
    if (!redis) {
      if (process.env.NODE_ENV === "production") return false; // fail closed -> replay
      console.warn("budget: no Upstash configured, allowing (dev)");
      return true;
    }
    const k = key(p, kind);
    const n = await redis.incr(k);
    if (n === 1) await redis.expire(k, 48 * 3600);
    if (n > cap) {
      await redis.decr(k);
      return false;
    }
    return true;
  },

  async left(p: ProviderId, kind: BudgetKind): Promise<number | null> {
    const cap = caps()[`${p}:${kind}`];
    const redis = getRedis();
    if (cap === undefined || !redis) return null;
    const used = Number((await redis.get(key(p, kind))) ?? 0);
    return Math.max(0, cap - used);
  },
};

/** Total vision calls left across providers; null when unknown (no Redis, or it errored). */
export async function visionLeft(): Promise<number | null> {
  const parts = await Promise.all(
    (["gemini", "cloudflare", "openrouter"] as const).map((p) =>
      budget.left(p, "vision").catch(() => null),
    ),
  );
  const known = parts.filter((n): n is number => n !== null);
  return known.length ? known.reduce((a, b) => a + b, 0) : null;
}

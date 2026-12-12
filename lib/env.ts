import { z } from "zod";

const flag = z
  .enum(["0", "1", "true", "false"])
  .default("0")
  .transform((v) => v === "1" || v === "true");

const cap = (n: number) => z.coerce.number().int().nonnegative().default(n);

const schema = z.object({
  GEMINI_API_KEY: z.string().optional(),
  CLOUDFLARE_ACCOUNT_ID: z.string().optional(),
  CLOUDFLARE_API_TOKEN: z.string().optional(),
  OPENROUTER_API_KEY: z.string().optional(),
  UPSTASH_REDIS_REST_URL: z.string().optional(),
  UPSTASH_REDIS_REST_TOKEN: z.string().optional(),
  LANGFUSE_PUBLIC_KEY: z.string().optional(),
  LANGFUSE_SECRET_KEY: z.string().optional(),
  LANGFUSE_BASE_URL: z.string().optional(),
  // Daily caps, about 80% of free RPD (docs/spikes.md).
  BUDGET_GEMINI_VISION: cap(400),
  BUDGET_GEMINI_STT: cap(240),
  BUDGET_GEMINI_TTS: cap(8),
  BUDGET_CF_VISION: cap(120),
  BUDGET_OR_VISION: cap(40),
  DEMO_ONLY: flag,
  PROVIDERS: z.enum(["live", "fake"]).default("live"),
  NEXT_PUBLIC_SITE_URL: z.string().url().default("http://localhost:3000"),
});

export type Env = z.infer<typeof schema>;

export function parseEnv(raw: Record<string, string | undefined>): Env {
  const r = schema.safeParse(raw);
  if (r.success) return r.data;
  const bad = r.error.issues.map((i) => i.path.join(".")).join(", ");
  throw new Error(`Invalid env: ${bad}`);
}

export const env = parseEnv(process.env);

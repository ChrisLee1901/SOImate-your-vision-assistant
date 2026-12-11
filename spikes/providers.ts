// Throwaway smoke test (Task 0.2). Run: node --env-file=.env.local --import tsx spikes/providers.ts [filter]
import { readFileSync, writeFileSync } from "node:fs";
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { createOpenAICompatible } from "@ai-sdk/openai-compatible";
import { generateObject } from "ai";
import { z } from "zod";

const env = process.env;
const image = readFileSync("spikes/fixtures/label-vn.jpg");
const schema = z.object({
  speech: z.string().describe("Toàn bộ chữ đọc được trong ảnh, giữ nguyên dấu tiếng Việt"),
  confidence: z.enum(["high", "medium", "low"]),
  unanswerable: z.boolean(),
});
const prompt = "Đọc toàn bộ chữ, giữ dấu";
const N = 5;

const google = createGoogleGenerativeAI({ apiKey: env.GEMINI_API_KEY });
const cf = createOpenAICompatible({
  name: "cloudflare",
  baseURL: `https://api.cloudflare.com/client/v4/accounts/${env.CLOUDFLARE_ACCOUNT_ID}/ai/v1`,
  apiKey: env.CLOUDFLARE_API_TOKEN,
  supportsStructuredOutputs: true,
});
const or = createOpenAICompatible({
  name: "openrouter",
  baseURL: "https://openrouter.ai/api/v1",
  apiKey: env.OPENROUTER_API_KEY,
  supportsStructuredOutputs: true,
});

const targets = [
  ["gemini-3.5-flash-lite", google("gemini-3.5-flash-lite")],
  ["gemini-4-hydrogen", google("gemini-4-hydrogen")],
  ["@cf/meta/llama-4-scout-17b-16e-instruct", cf("@cf/meta/llama-4-scout-17b-16e-instruct")],
  ["google/gemma-4-31b-it:free", or("google/gemma-4-31b-it:free")],
] as const;

const filter = process.argv[2];
const summary: Record<string, unknown> = {};
for (const [id, model] of targets) {
  if (filter && !id.includes(filter)) continue;
  const lat: number[] = [];
  const runs: unknown[] = [];
  for (let i = 0; i < N; i++) {
    const t = performance.now();
    try {
      const r = await generateObject({
        model,
        schema,
        abortSignal: AbortSignal.timeout(30000),
        maxRetries: 0,
        messages: [
          {
            role: "user",
            content: [
              { type: "text", text: prompt },
              { type: "image", image, mediaType: "image/jpeg" },
            ],
          },
        ],
      });
      const ms = Math.round(performance.now() - t);
      lat.push(ms);
      runs.push({ ms, ...r.object });
    } catch (e) {
      const err = e as { statusCode?: number; message?: string; responseBody?: string };
      runs.push({
        ms: Math.round(performance.now() - t),
        error: `${err.statusCode ?? ""} ${(err.message ?? "").slice(0, 300)} ${(err.responseBody ?? "").slice(0, 300)}`,
      });
    }
  }
  lat.sort((a, b) => a - b);
  summary[id] = { ok: lat.length, p50: lat[Math.floor(lat.length / 2)], runs };
  console.log(id, "ok", lat.length, "/", N, "p50", lat[Math.floor(lat.length / 2)]);
}
writeFileSync(
  `spikes/out/vision${filter ? `-${filter.replace(/\W/g, "_")}` : ""}.json`,
  JSON.stringify(summary, null, 1),
);

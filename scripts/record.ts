// Record live replays for one scene: `pnpm record -- --scene <id>` (needs .env.local keys; ~8 calls, 5 s apart).
// Writes data/replays/<scene>-<mode>-<locale>[-<n>].json with the RAW chain result (route applies uncertainty/safety at serve time).
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { runChain } from "../lib/providers/chain";
import { RecordingSchema } from "../lib/replay/types";
import type { VisionRequest } from "../lib/vision/schema";

const ASK = {
  vi: ["Đây là gì?", "Có chữ gì trên ảnh?"],
  en: ["What is this?", "What does the text say?"],
} as const;
const GAP_MS = 5_000;

const scene = process.argv[process.argv.indexOf("--scene") + 1];
if (!scene || scene.startsWith("--")) throw new Error("usage: pnpm record -- --scene <id>");
if (process.env.PROVIDERS === "fake" || ["1", "true"].includes(process.env.DEMO_ONLY ?? "")) {
  throw new Error("refusing to record with PROVIDERS=fake or DEMO_ONLY set");
}

const image = readFileSync(`public/replay/${scene}/scene.jpg`).toString("base64");
const jobs: Pick<VisionRequest, "mode" | "locale" | "question">[] = [];
for (const locale of ["vi", "en"] as const) {
  jobs.push({ mode: "describe", locale }, { mode: "read", locale });
  for (const question of ASK[locale]) jobs.push({ mode: "ask", locale, question });
}

mkdirSync("data/replays", { recursive: true });
let failed = 0;
let n = 0;
for (const job of jobs) {
  if (n++) await new Promise((r) => setTimeout(r, GAP_MS));
  const num = job.mode === "ask" ? ASK[job.locale].indexOf(job.question as never) + 1 : 0;
  const id = `${scene}-${job.mode}-${job.locale}${num ? `-${num}` : ""}`;
  const r = await runChain({ ...job, image, mime: "image/jpeg" });
  if (!r.result || !r.provider) {
    failed++;
    console.log(`FAIL ${job.mode} ${job.locale} ${r.notice ?? "no result"}`);
    continue;
  }
  const rec = RecordingSchema.parse({
    id,
    scene,
    locale: job.locale,
    mode: job.mode,
    ...(job.question ? { question: job.question } : {}),
    result: r.result,
  });
  writeFileSync(`data/replays/${id}.json`, `${JSON.stringify(rec, null, 2)}\n`);
  console.log(
    `${scene} ${job.mode} ${job.locale} ${r.provider} ${r.latencyMs}ms ${r.result.confidence}`,
  );
}
process.exit(failed ? 1 : 0);

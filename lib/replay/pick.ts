import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { type Recording, RecordingSchema } from "./types";

// Last resort so pickReplay never returns null, even when data/replays is empty.
const BUILTIN: Recording = {
  id: "builtin",
  scene: "builtin",
  locale: "vi",
  mode: "describe",
  result: {
    speech: "Chế độ demo: chưa có bản ghi mẫu.",
    confidence: "low",
    unanswerable: true,
    retakeHint: "none",
    safety: "none",
  },
};

// shortcut: fs read per call, fine for <= 20 scenes; on Vercel next.config needs
// outputFileTracingIncludes for data/replays. Cache in memory when scenes grow.
function load(dir: string): Recording[] {
  let files: string[];
  try {
    files = readdirSync(dir).filter((f) => f.endsWith(".json"));
  } catch {
    return [];
  }
  const out: Recording[] = [];
  for (const f of files) {
    try {
      out.push(RecordingSchema.parse(JSON.parse(readFileSync(path.join(dir, f), "utf8"))));
    } catch {} // a bad file must not break the demo fallback
  }
  return out.sort((a, b) => a.id.localeCompare(b.id));
}

const words = (s = "") =>
  new Set(
    s
      .normalize("NFD")
      .replace(/\p{M}/gu, "")
      .replace(/đ/g, "d")
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter(Boolean),
  );

/**
 * Fallback order: mode+locale, same mode other locale, any ask/describe, builtin.
 * `dir` exists only so tests can point at a temp folder.
 */
export function pickReplay(
  mode: Recording["mode"],
  locale: Recording["locale"],
  question?: string,
  dir = path.join(process.cwd(), "data", "replays"),
): Recording {
  const all = load(dir);
  const exact = all.filter((r) => r.mode === mode && r.locale === locale);
  const pool =
    exact.length > 0
      ? exact
      : all.filter((r) => r.mode === mode).length > 0
        ? all.filter((r) => r.mode === mode)
        : all.filter((r) => r.mode === "ask" || r.mode === "describe");
  if (pool.length === 0) return BUILTIN;
  if (mode !== "ask") return pool[0];
  const q = words(question);
  let best = pool[0];
  let bestScore = 0;
  for (const r of pool) {
    const score = [...words(r.question)].filter((w) => q.has(w)).length;
    if (score > bestScore) [best, bestScore] = [r, score];
  }
  return best;
}

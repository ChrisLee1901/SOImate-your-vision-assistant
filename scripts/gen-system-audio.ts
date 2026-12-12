// Generate system-sentence WAVs: `pnpm gen:audio -- --limit 8`. Resumable (skips existing files),
// throttled (Gemini TTS: 3 RPM, 10 RPD), so run it over several days. Commit the files it writes.
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { synthesize } from "../lib/speech/gemini-tts";
import { limitArg, pending, TTS_GAP_MS } from "../lib/speech/system-audio";

const todo = pending(existsSync, limitArg(process.argv));
console.log(`${todo.length} file(s) to generate`);
let n = 0;
for (const t of todo) {
  if (n++) await new Promise((r) => setTimeout(r, TTS_GAP_MS));
  const wav = await synthesize(t.text, t.locale).catch(() => null);
  if (!wav) {
    console.log(`FAIL ${t.path} (stop here; quota may be spent, rerun later)`);
    process.exit(1);
  }
  mkdirSync(dirname(t.path), { recursive: true });
  writeFileSync(t.path, wav);
  console.log(`ok ${t.path} ${wav.length}B`);
}

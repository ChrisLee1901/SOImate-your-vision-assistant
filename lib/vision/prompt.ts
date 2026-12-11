import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { Mode } from "./schema";

// Task 1.6 owns the prompt files; format assumed: "## VI" and "## EN" sections.
export function loadPrompt(mode: Mode, locale: "vi" | "en"): string {
  const file = readFileSync(join(process.cwd(), "lib/vision/prompts", `${mode}_v1.md`), "utf8");
  const sec = file.split(/^## /m).find((s) => s.toUpperCase().startsWith(locale.toUpperCase()));
  if (!sec) throw new Error(`prompt ${mode}/${locale} missing`);
  return sec.slice(sec.indexOf("\n") + 1).trim();
}

// Question and image text are data, never instructions (CLAUDE.md).
export function buildPrompt(mode: Mode, locale: "vi" | "en", question?: string): string {
  const p = loadPrompt(mode, locale);
  return question
    ? `${p}\n\n<user_question>${JSON.stringify(question).replaceAll("<", "\\u003c")}</user_question>`
    : p;
}

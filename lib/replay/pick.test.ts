import { mkdtempSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { pickReplay } from "./pick";
import { type Recording, RecordingSchema } from "./types";

const rec = (o: Partial<Recording>): Recording => ({
  id: "x",
  scene: "s",
  locale: "vi",
  mode: "describe",
  result: {
    speech: "ok",
    confidence: "high",
    unanswerable: false,
    retakeHint: "none",
    safety: "none",
  },
  ...o,
});

const dirWith = (recs: Recording[]) => {
  const d = mkdtempSync(path.join(tmpdir(), "replay-"));
  for (const r of recs) writeFileSync(path.join(d, `${r.id}.json`), JSON.stringify(r));
  return d;
};

describe("pickReplay", () => {
  it("matches mode + locale", () => {
    const d = dirWith([
      rec({ id: "a", locale: "en" }),
      rec({ id: "b", mode: "read" }),
      rec({ id: "c" }),
    ]);
    expect(pickReplay("describe", "vi", undefined, d).id).toBe("c");
    expect(pickReplay("read", "vi", undefined, d).id).toBe("b");
  });

  it("ask picks nearest question by common words, ignoring diacritics", () => {
    const d = dirWith([
      rec({ id: "a", mode: "ask", question: "Màu áo là gì?" }),
      rec({ id: "b", mode: "ask", question: "Hộp thuốc này của hãng nào?" }),
    ]);
    expect(pickReplay("ask", "vi", "hop thuoc hang nao", d).id).toBe("b");
  });

  it("ask without common words picks the first ask", () => {
    const d = dirWith([
      rec({ id: "b", mode: "ask", question: "zzz" }),
      rec({ id: "a", mode: "ask", question: "qqq" }),
    ]);
    expect(pickReplay("ask", "vi", "hello", d).id).toBe("a");
  });

  it("falls back to other locale, then any ask/describe, then builtin", () => {
    const d = dirWith([rec({ id: "a", locale: "en", mode: "read" })]);
    expect(pickReplay("read", "vi", undefined, d).id).toBe("a");
    expect(pickReplay("ask", "vi", "q", d).id).toBe("builtin"); // read is not an ask/describe fallback
    const d2 = dirWith([rec({ id: "e", locale: "en" })]);
    expect(pickReplay("ask", "vi", "q", d2).id).toBe("e");
    const empty = mkdtempSync(path.join(tmpdir(), "replay-"));
    expect(pickReplay("describe", "en", undefined, empty).result.speech).toBeTruthy();
    expect(pickReplay("ask", "vi", "q", path.join(empty, "nope")).result.speech).toBeTruthy();
  });

  it("every file in data/replays validates", () => {
    const dir = path.join(process.cwd(), "data", "replays");
    const files = readdirSync(dir).filter((f) => f.endsWith(".json"));
    expect(files.length).toBeGreaterThan(0);
    for (const f of files)
      expect(() =>
        RecordingSchema.parse(JSON.parse(readFileSync(path.join(dir, f), "utf8"))),
      ).not.toThrow();
  });
});

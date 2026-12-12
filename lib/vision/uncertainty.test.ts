import { describe, expect, it } from "vitest";
import en from "../../messages/en.json";
import vi from "../../messages/vi.json";
import { VisionResult } from "./schema";
import { applyUncertainty } from "./uncertainty";

const base: VisionResult = {
  speech: "Có thể là một chiếc cốc.",
  confidence: "low",
  unanswerable: false,
  retakeHint: "closer",
  safety: "none",
};

describe("applyUncertainty", () => {
  it("wraps low confidence with prefix and retake sentence", () => {
    const s = applyUncertainty(base, "vi").speech;
    expect(s.startsWith(vi.uncertain.prefix)).toBe(true);
    expect(s.endsWith(vi.retake.closer)).toBe(true);
    expect(s).toContain(base.speech);
  });
  it("uses the en locale", () => {
    const s = applyUncertainty({ ...base, retakeHint: "more_light" }, "en").speech;
    expect(s.startsWith(en.uncertain.prefix)).toBe(true);
    expect(s.endsWith(en.retake.more_light)).toBe(true);
  });
  it("applies when unanswerable even if confidence is high", () => {
    const r = applyUncertainty({ ...base, confidence: "high", unanswerable: true }, "vi");
    expect(r.speech.startsWith(vi.uncertain.prefix)).toBe(true);
  });
  it("keeps high confidence untouched", () => {
    const r = { ...base, confidence: "high" as const };
    expect(applyUncertainty(r, "vi")).toEqual(r);
  });
  it("adds no retake sentence for hint none", () => {
    const s = applyUncertainty({ ...base, retakeHint: "none" }, "vi").speech;
    expect(s).toBe(`${vi.uncertain.prefix} ${base.speech}`);
  });
  it("is idempotent and does not mutate input", () => {
    const once = applyUncertainty(base, "vi");
    expect(applyUncertainty(once, "vi")).toEqual(once);
    expect(base.speech).toBe("Có thể là một chiếc cốc.");
  });
  it("truncates the original speech to stay within 600 chars", () => {
    const long = { ...base, speech: "a".repeat(600) };
    const once = applyUncertainty(long, "vi");
    expect(VisionResult.safeParse(once).success).toBe(true);
    expect(once.speech.startsWith(vi.uncertain.prefix)).toBe(true);
    expect(once.speech.endsWith(vi.retake.closer)).toBe(true);
    expect(applyUncertainty(once, "vi")).toEqual(once);
  });
});

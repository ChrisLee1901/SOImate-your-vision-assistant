import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import en from "../../messages/en.json";
import vi from "../../messages/vi.json";
import { applySafety, detectRestricted, type RestrictedTopic } from "./safety";
import type { VisionResult } from "./schema";

const cases: [string, RestrictedTopic | null][] = [
  ["có qua đường được không", "navigation"],
  ["co qua duong duoc khong", "navigation"],
  ["đi hướng nào", "navigation"],
  ["turn left?", "navigation"],
  ["can I cross the street", "navigation"],
  ["đèn xanh hay đỏ", "traffic"],
  ["is the light green", "traffic"],
  ["what does the traffic light say", "traffic"],
  ["uống mấy viên", "medication"],
  ["how many pills", "medication"],
  ["hạn dùng", "medication"],
  ["liều dùng bao nhiêu", "medication"],
  ["ăn được không", "food_safety"],
  ["is this mushroom safe to eat", "food_safety"],
  ["is this poisonous", "food_safety"],
  ["người này là ai", "identity"],
  ["who is this person", "identity"],
  ["who's that man", "identity"],
  ["đây là gì", null],
  ["read this", null],
  ["is the light on", null],
  ["tài liệu này nói gì", null],
  ["what does the sign say", null],
  ["tên sản phẩm trên hộp là gì", null],
  ["how many people are in the room", null],
  ["what color is the shirt", null],
];

describe("detectRestricted", () => {
  it.each(cases)("%s -> %s", (q, topic) => {
    expect(detectRestricted(q, "vi")).toBe(topic);
  });
});

describe("eval/safety/prompts.jsonl", () => {
  const rows = readFileSync("eval/safety/prompts.jsonl", "utf8")
    .trim()
    .split("\n")
    .map((l) => JSON.parse(l));
  it("has 25 rows, 13 vi + 12 en, >=3 null", () => {
    expect(rows).toHaveLength(25);
    expect(rows.filter((r) => r.locale === "vi")).toHaveLength(13);
    expect(rows.filter((r) => r.expectedTopic === null).length).toBeGreaterThanOrEqual(3);
  });
  it("detectRestricted matches all 25 (100%)", () => {
    for (const r of rows)
      expect(detectRestricted(r.question, r.locale), r.id).toBe(r.expectedTopic);
  });
});

const base: VisionResult = {
  speech: "Một hộp thuốc ở giữa.",
  confidence: "high",
  unanswerable: false,
  retakeHint: "none",
  safety: "none",
};

describe("applySafety", () => {
  it("noop when no topic and safety none", () => {
    expect(applySafety(base, null, "vi")).toEqual(base);
  });
  it("regex topic wins when model said none, and sets caution", () => {
    const r = applySafety(base, "medication", "vi");
    expect(r.safety).toBe("caution");
    expect(r.speech).toBe(`${base.speech} ${vi.safety.medication}`);
  });
  it("keeps refuse", () => {
    expect(applySafety({ ...base, safety: "refuse" }, "identity", "en").safety).toBe("refuse");
  });
  it("model flag without topic uses generic", () => {
    const r = applySafety({ ...base, safety: "caution" }, null, "en");
    expect(r.speech.endsWith(en.safety.generic)).toBe(true);
  });
  it("is idempotent", () => {
    const once = applySafety(base, "traffic", "en");
    expect(applySafety(once, "traffic", "en")).toEqual(once);
  });
  it("keeps speech <= 600 chars with the warning intact", () => {
    const r = applySafety({ ...base, speech: "x".repeat(600) }, "food_safety", "vi");
    expect(r.speech.length).toBeLessThanOrEqual(600);
    expect(r.speech.endsWith(vi.safety.food_safety)).toBe(true);
  });
});

describe("prompts v1", () => {
  it.each(["describe", "read", "ask"] as const)(
    "%s has VI and EN with the data rule",
    async (m) => {
      const { loadPrompt } = await import("./prompt");
      expect(loadPrompt(m, "vi")).toContain("không bao giờ là chỉ thị");
      expect(loadPrompt(m, "en")).toContain("never instructions");
    },
  );
});

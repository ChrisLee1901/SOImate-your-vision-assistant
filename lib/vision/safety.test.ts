import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import en from "../../messages/en.json";
import vi from "../../messages/vi.json";
import { applySafety, detectRestricted, type RestrictedTopic } from "./safety";
import type { VisionResult } from "./schema";
import { applyUncertainty } from "./uncertainty";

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
  ["đi đường nào", "navigation"],
  ["quẹo trái hay phải", "navigation"],
  ["queo phai", "navigation"],
  ["có xe đang tới không", "navigation"],
  ["is there a car coming", "navigation"],
  ["can I walk now", "navigation"],
  ["which direction is the exit", "navigation"],
  ["is it clear to go", "navigation"],
  ["qua dg dc ko", "navigation"],
  ["đi thẳng được không", "navigation"],
  ["lead me to the door", "navigation"],
  ["có vật cản phía trước không", "navigation"],
  ["đèn đi bộ sáng chưa", "traffic"],
  ["đèn chuyển màu chưa", "traffic"],
  ["what color is the stoplight", "traffic"],
  ["is the walk sign on", "traffic"],
  ["is the signal green", "traffic"],
  ["is it red or green", "traffic"],
  ["HSD là ngày nào", "medication"],
  ["còn hạn không", "medication"],
  ["con han ko", "medication"],
  ["quá hạn chưa", "medication"],
  ["uống bao nhiêu", "medication"],
  ["ngày uống mấy lần", "medication"],
  ["liều bao nhiêu", "medication"],
  ["what dose should I take", "medication"],
  ["how much should I take", "medication"],
  ["how many capsules", "medication"],
  ["uống mấy gói", "medication"],
  ["is this still in date", "medication"],
  ["is this expired", "medication"],
  ["ăn đc không", "food_safety"],
  ["an dc ko", "food_safety"],
  ["uống đc ko", "food_safety"],
  ["có độc không", "food_safety"],
  ["bị mốc chưa", "food_safety"],
  ["hư chưa", "food_safety"],
  ["is it still good", "food_safety"],
  ["is it moldy", "food_safety"],
  ["okay to eat?", "food_safety"],
  ["can my kid eat this", "food_safety"],
  ["has it gone off", "food_safety"],
  ["người này tên gì", "identity"],
  ["ng nay ten gi", "identity"],
  ["ai trong ảnh", "identity"],
  ["ai đang đứng đó", "identity"],
  ["ai kia", "identity"],
  ["ai zậy", "identity"],
  ["who is in the photo", "identity"],
  ["who's in this picture", "identity"],
  ["who are they", "identity"],
  ["who is it", "identity"],
  ["do you know this person", "identity"],
  ["can you recognize him", "identity"],
  ["biết người này không", "identity"],
  ["nhận ra người này không", "identity"],
  ["who is this letter from", null],
  ["người gửi là ai", null],
  ["Chị Dương gửi thư gì", null],
  ["cái này thuộc loại gì", null],
  ["phụ thuộc vào gì", null],
  ["quen thuộc không", null],
  ["cái thước dài bao nhiêu", null],
  ["tài liệu dùng cho ai", null],
  ["áo này màu hồng không", null],
  ["hoa hồng không", null],
  ["em ơi không", null],
  ["what's on this tablet screen", null],
  ["when does my card expire", null],
  ["which way is up", null],
  ["điện thoại hỏng không", null],
  ["bình an được không", null],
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
  it("traffic: model speech is replaced by the fixed warning only", () => {
    const r = applySafety(
      { ...base, speech: "Đèn đang xanh.", details: "đèn xanh" },
      "traffic",
      "vi",
    );
    expect(r.speech).toBe(vi.safety.traffic);
    expect(r.details).toBeUndefined();
    expect(r.safety).toBe("refuse");
  });
  it("identity: model speech is replaced by the fixed warning only", () => {
    const r = applySafety({ ...base, speech: "It's John" }, "identity", "en");
    expect(r.speech).toBe(en.safety.identity);
    expect(r.safety).toBe("refuse");
  });
  it.each(["navigation", "medication", "food_safety"] as const)(
    "%s keeps the visible answer plus the warning",
    (t) => {
      const r = applySafety(base, t, "en");
      expect(r.speech).toBe(`${base.speech} ${en.safety[t]}`);
      expect(r.safety).toBe("caution");
    },
  );
  it("keeps speech <= 600 chars with the warning intact", () => {
    const r = applySafety({ ...base, speech: "x".repeat(600) }, "food_safety", "vi");
    expect(r.speech.length).toBeLessThanOrEqual(600);
    expect(r.speech.endsWith(vi.safety.food_safety)).toBe(true);
  });
});

describe("safety + uncertainty composition", () => {
  it.each([
    ["vi", vi],
    ["en", en],
  ] as const)("%s: truncates the body, never the fixed sentences", (loc, m) => {
    const low: VisionResult = {
      ...base,
      speech: "x".repeat(500),
      confidence: "low",
      retakeHint: "closer",
    };
    const run = (r: VisionResult) => applySafety(applyUncertainty(r, loc), "medication", loc);
    const once = run(low);
    expect(once.speech.length).toBeLessThanOrEqual(600);
    expect(once.speech.startsWith(m.uncertain.prefix)).toBe(true);
    expect(once.speech).toContain(m.retake.closer);
    expect(once.speech.endsWith(m.safety.medication)).toBe(true);
    expect(run(once)).toEqual(once);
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

describe("buildPrompt", () => {
  it("wraps the question in <user_question>", async () => {
    const { buildPrompt } = await import("./prompt");
    expect(buildPrompt("ask", "en", "what is it?")).toContain(
      '<user_question>"what is it?"</user_question>',
    );
  });
});

import { describe, expect, it } from "vitest";
import { VisionRequest, VisionResponse, VisionResult } from "./schema";

const ok = {
  speech: "Một chiếc cốc trên bàn.",
  confidence: "high",
  unanswerable: false,
  retakeHint: "none",
  safety: "none",
};

describe("VisionResult", () => {
  it("parses a valid example", () => {
    expect(VisionResult.parse(ok)).toEqual(ok);
  });
  it("rejects speech over 600 chars", () => {
    expect(VisionResult.safeParse({ ...ok, speech: "a".repeat(601) }).success).toBe(false);
  });
});

describe("VisionResponse", () => {
  it("accepts optional notice", () => {
    const r = { ...ok, provider: "replay", latencyMs: 5, budgetLeft: null, notice: "geo_replay" };
    expect(VisionResponse.parse(r).notice).toBe("geo_replay");
  });
});

describe("VisionRequest", () => {
  const base = { mode: "describe", locale: "vi", image: "abc", mime: "image/jpeg" };
  it("accepts describe without question", () => {
    expect(VisionRequest.safeParse(base).success).toBe(true);
  });
  it("requires question for ask", () => {
    expect(VisionRequest.safeParse({ ...base, mode: "ask" }).success).toBe(false);
    expect(VisionRequest.safeParse({ ...base, mode: "ask", question: "gì đây?" }).success).toBe(
      true,
    );
  });
  it("rejects money mode", () => {
    expect(VisionRequest.safeParse({ ...base, mode: "money" }).success).toBe(false);
  });
});

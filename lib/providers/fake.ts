import type { Mode, VisionResult } from "../vision/schema";
import type { VisionProvider } from "./types";

const base = {
  confidence: "high",
  unanswerable: false,
  retakeHint: "none",
  safety: "none",
} as const;

const fixed: Record<Exclude<Mode, "money">, VisionResult> = {
  describe: { ...base, speech: "A table with a bottle on it." },
  read: { ...base, speech: "The label reads: Fish sauce 500 ml.", text: "Fish sauce 500 ml" },
  ask: { ...base, speech: "Yes, there is a bottle." },
};

export const fakeProvider: VisionProvider = {
  id: "fake",
  async describe(req) {
    if (req.question?.includes("__FAIL__")) throw new Error("fake provider forced failure");
    return fixed[req.mode];
  },
};

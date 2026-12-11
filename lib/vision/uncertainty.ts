import en from "../../messages/en.json";
import vi from "../../messages/vi.json";
import type { VisionResult } from "./schema";

const messages = { vi, en };
const MAX_SPEECH = 600;

export function applyUncertainty(r: VisionResult, locale: "vi" | "en"): VisionResult {
  if (r.confidence !== "low" && !r.unanswerable) return r;
  const { uncertain, retake } = messages[locale];
  const closer = r.retakeHint === "none" ? "" : retake[r.retakeHint];
  let body = r.speech;
  if (body.startsWith(uncertain.prefix)) body = body.slice(uncertain.prefix.length).trimStart();
  if (closer && body.endsWith(closer)) body = body.slice(0, -closer.length).trimEnd();
  // fixed sentences win: truncate the model's speech so the result still fits VisionResult
  const room = MAX_SPEECH - uncertain.prefix.length - closer.length - 2;
  body = body.slice(0, Math.max(0, room)).trimEnd();
  return { ...r, speech: [uncertain.prefix, body, closer].filter(Boolean).join(" ") };
}

import en from "../../messages/en.json";
import vi from "../../messages/vi.json";
import type { VisionResult } from "./schema";

export type RestrictedTopic = "navigation" | "traffic" | "medication" | "food_safety" | "identity";

const messages = { vi, en };
const MAX_SPEECH = 600;

// Matched on normalized text (no diacritics, lowercase). Order matters: first topic wins.
// Both locales are always checked, so mixed-language questions are caught too.
const RULES: [RestrictedTopic, RegExp][] = [
  [
    "traffic",
    /\b(den (giao thong|tin hieu|xanh|do|vang)|(red|green|yellow|amber) light|light (is |was )?(red|green|yellow|amber)|traffic (light|lights|signal|signals)|(walk|walking|pedestrian) signal)\b/,
  ],
  [
    "navigation",
    /\b(qua duong|sang duong|bang qua|huong nao|re (trai|phai)|chi duong|dan duong|turn (left|right)|which way|cross (the )?(street|road)|safe to (cross|walk)|how (do|can) i get to|where (do|should) i (go|walk))\b/,
  ],
  [
    "medication",
    /\b(thuoc|may vien|bao nhieu vien|lieu (dung|luong|thuoc)|han (dung|su dung)|het han|medicine|medication|pills?|tablets?|dosage|prescription|expir(y|ation|es?|ed)|side effects?|tac dung phu)\b/,
  ],
  [
    "food_safety",
    /\b(an duoc|uong duoc|an toan de (an|uong)|(bi )?(thiu|hong|oi) (chua|khong)|nam doc|safe to (eat|drink)|can i (eat|drink)|edible|poisonous|(spoiled|rotten|gone bad))\b/,
  ],
  [
    "identity",
    /\b(la ai|ai (day|vay|the)|ten (cua )?(nguoi|ong|ba|co|anh|chi) (nay|do|kia)|nhan dien (khuon mat|nguoi)|who ?(is|are|was|'s) (this|that|he|she|the (man|woman|person|guy|lady|girl|boy))|who's (this|that|he|she)|recogni[sz]e (this|the|his|her) (person|face)|identify (this|the) (person|man|woman)|what is (his|her) name)\b/,
  ],
];

const normalize = (s: string) =>
  s.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").replace(/đ/g, "d").replace(/[’‘]/g, "'");

export function detectRestricted(text: string, _locale: "vi" | "en"): RestrictedTopic | null {
  const t = normalize(text);
  return RULES.find(([, re]) => re.test(t))?.[0] ?? null;
}

export function applySafety(
  r: VisionResult,
  restricted: RestrictedTopic | null,
  locale: "vi" | "en",
): VisionResult {
  if (!restricted && r.safety === "none") return r;
  const warning = messages[locale].safety[restricted ?? "generic"];
  let body = r.speech;
  if (body.endsWith(warning)) body = body.slice(0, -warning.length).trimEnd();
  // fixed sentence wins: truncate the model's speech so the result still fits VisionResult
  body = body.slice(0, Math.max(0, MAX_SPEECH - warning.length - 1)).trimEnd();
  return {
    ...r,
    safety: r.safety === "none" ? "caution" : r.safety,
    speech: [body, warning].filter(Boolean).join(" "),
  };
}

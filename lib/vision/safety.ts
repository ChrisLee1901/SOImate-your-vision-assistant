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
    /\b(den (giao thong|tin hieu|xanh|do|vang|di bo|chuyen|da chuyen)|(red|green|yellow|amber) light|red or green|green or red|light (is |was )?(red|green|yellow|amber)|signal (is )?(red|green)|stop ?lights?|traffic (light|lights|signal|signals)|(walk|walking|pedestrian) (signal|sign|light))\b/,
  ],
  [
    "navigation",
    /\b(qua (duong|dg)|sang duong|bang qua|huong nao|(di|loi|nga) (duong |loi )?nao|(re|queo) (trai|phai)|di (thang|tiep) (duoc|dc)|co xe (dang )?(toi|den|chay)|vat can|chi duong|dan duong|turn (left|right)|which (way|direction)(?! is (up|down))|cross (the )?(street|road)|(safe|clear) to (cross|walk|go)|car coming|can i (walk|go|cross) now|lead me|guide me|how (do|can) i get to|where (do|should) i (go|walk))\b/,
  ],
  [
    "medication",
    /\b(thuoc|may vien|bao nhieu vien|hsd|con han|qua han|het han|han (dung|su dung)|lieu (dung|luong|thuoc|bao nhieu)|uong (bao nhieu|may (lan|goi|vien))|tac dung phu|medicine|medication|pills?|tablets?(?! (screen|computer|device|stand|case))|capsules?|dosage|doses?|how (much|many) should i take|still in date|prescription|(?<!card )expir(y|ation|es?|ed)|side effects?)\b/,
  ],
  [
    "food_safety",
    /\b((?<!binh )(an|uong) (duoc|dc)|an toan de (an|uong)|bi (thiu|hong|oi|moc|hu)|(thiu|moc|hu) (chua|khong|ko|k)|co doc (khong|ko|k)|nam doc|safe to (eat|drink)|(ok|okay|fine) to (eat|drink)|can (i|my \w+|we) (eat|drink)|edible|poisonous|spoiled|rotten|moldy|mouldy|still good|gone (bad|off))\b/,
  ],
  [
    "identity",
    /\b((?<!(gui|nhan) )la ai|ai (day|vay|the|kia|zay|trong|dang)|ten (cua )?(nguoi|ong|ba|co|anh|chi) (nay|do|kia)|(nguoi|ng|ong|ba|co|chu|anh|chi) (nay|do|kia|day) (ten|la) gi|nhan (dien|ra) (khuon mat|nguoi)|biet (nguoi|ong|ba|co|anh|chi) (nay|do|kia)|who(?: is|'s| are| was) (?:this|that|he|she|they|it|the (?:man|woman|person|guy|lady|girl|boy))(?! (?:letter|package|parcel|card|mail|email|message|bill|note|from|for|addressed))|who(?: is|'s| are| was) in (?:the|this|that) (?:photo|picture|image)|do you know (?:this|that|him|her)|recogni[sz]e (?:this|the|his|her|him|them) ?(?:person|face)?|identify (this|the) (person|man|woman)|what is (his|her) name)\b/,
  ],
];

// Pre-NFD: keep thuộc/thước/thuở (belong/ruler/once) and liệu (material) from becoming thuoc/lieu,
// dương (surname) from becoming duong; unaccented input is still matched (over-cautious by design).
const normalize = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFC")
    .replace(/th(uộ|ướ|uở|ưở)/g, "thx")
    .replace(/liệu/g, "lix")
    .replace(/dương/g, "dx")
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/đ/g, "d")
    .replace(/[’‘]/g, "'")
    .replace(/\s+/g, " ");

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

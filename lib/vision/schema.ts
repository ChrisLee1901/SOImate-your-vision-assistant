import { z } from "zod";

export const Mode = z.enum(["describe", "read", "ask", "money"]);
export const Confidence = z.enum(["high", "medium", "low"]);
export const RetakeHint = z.enum([
  "closer",
  "farther",
  "more_light",
  "rotate",
  "hold_still",
  "none",
]);
export const Safety = z.enum(["none", "caution", "refuse"]);

export const VisionResult = z.object({
  speech: z.string().max(600),
  details: z.string().max(2000).optional(),
  text: z.string().max(4000).optional(),
  confidence: Confidence,
  unanswerable: z.boolean(),
  retakeHint: RetakeHint,
  safety: Safety,
});

export const ErrorCode = z.enum([
  "bot_blocked",
  "rate_limited",
  "budget_exhausted",
  "bad_image",
  "bad_audio",
  "too_large",
  "bad_request",
  "all_providers_failed",
]);

export const Notice = z.enum([
  "geo_replay",
  "budget_exhausted",
  "demo_only",
  "offline",
  "all_providers_failed",
]);

export const VisionResponse = VisionResult.extend({
  provider: z.enum(["gemini", "cloudflare", "openrouter", "replay", "device"]),
  latencyMs: z.number().int(),
  budgetLeft: z.number().int().nullable(),
  notice: Notice.optional(),
});

export const VisionRequest = z
  .object({
    mode: Mode.exclude(["money"]),
    locale: z.enum(["vi", "en"]),
    image: z.string().max(2_100_000),
    mime: z.enum(["image/jpeg", "image/webp"]),
    question: z.string().max(300).optional(),
  })
  .refine((r) => r.mode !== "ask" || !!r.question, {
    message: "question required for ask",
    path: ["question"],
  });

export type Mode = z.infer<typeof Mode>;
export type Confidence = z.infer<typeof Confidence>;
export type RetakeHint = z.infer<typeof RetakeHint>;
export type Safety = z.infer<typeof Safety>;
export type VisionResult = z.infer<typeof VisionResult>;
export type VisionResponse = z.infer<typeof VisionResponse>;
export type VisionRequest = z.infer<typeof VisionRequest>;
export type ErrorCode = z.infer<typeof ErrorCode>;
export type Notice = z.infer<typeof Notice>;

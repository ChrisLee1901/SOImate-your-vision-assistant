import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { generateText, type LanguageModel, Output } from "ai";
import { env } from "../env";
import { buildPrompt } from "../vision/prompt";
import { VisionResult } from "../vision/schema";
import type { VisionProvider } from "./types";

export const GEMINI_MODEL = "gemini-3.5-flash-lite";

// Default model is built lazily so a missing key fails per request (chain falls back), not at import.
export function createGemini(model?: LanguageModel): VisionProvider {
  return {
    id: "gemini",
    async describe(req, signal) {
      const { output } = await generateText({
        model: model ?? createGoogleGenerativeAI({ apiKey: env.GEMINI_API_KEY })(GEMINI_MODEL),
        output: Output.object({ schema: VisionResult }),
        messages: [
          {
            role: "user",
            content: [
              { type: "text", text: buildPrompt(req.mode, req.locale, req.question) },
              { type: "file", mediaType: req.mime, data: req.image },
            ],
          },
        ],
        providerOptions:
          req.mode === "read"
            ? { google: { mediaResolution: "MEDIA_RESOLUTION_HIGH" } }
            : undefined,
        abortSignal: signal,
        maxRetries: 0,
      });
      return output;
    },
  };
}

export const geminiProvider = createGemini();

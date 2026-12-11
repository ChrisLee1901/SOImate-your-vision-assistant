import { google } from "@ai-sdk/google";
import { generateText, type LanguageModel, Output } from "ai";
import { buildPrompt } from "../vision/prompt";
import { VisionResult } from "../vision/schema";
import type { VisionProvider } from "./types";

export const GEMINI_MODEL = "gemini-3.5-flash-lite";

export function createGemini(model: LanguageModel = google(GEMINI_MODEL)): VisionProvider {
  return {
    id: "gemini",
    async describe(req, signal) {
      const { output } = await generateText({
        model,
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

import { createOpenAICompatible } from "@ai-sdk/openai-compatible";
import { generateText } from "ai";
import { buildPrompt } from "../vision/prompt";
import { VisionResult } from "../vision/schema";
import type { ProviderId, VisionProvider } from "./types";

const JSON_RULE =
  "Reply with ONLY one JSON object with keys speech, details?, text?, confidence (high|medium|low), unanswerable (boolean), retakeHint (closer|farther|more_light|rotate|hold_still|none), safety (none|caution|refuse). No markdown.";

// shortcut: response_format is broken on Cloudflare Llama 4 Scout (docs/spikes.md); force JSON by prompt and parse, upgrade when the provider fixes it.
export function jsonChatProvider(
  id: ProviderId,
  cfg: { baseURL: () => string; apiKey: () => string | undefined; model: string },
): VisionProvider {
  return {
    id,
    async describe(req, signal) {
      const apiKey = cfg.apiKey();
      if (!apiKey) throw new Error(`${id}: missing credentials`);
      const model = createOpenAICompatible({ name: id, baseURL: cfg.baseURL(), apiKey })(cfg.model);
      const { text } = await generateText({
        model,
        messages: [
          {
            role: "user",
            content: [
              {
                type: "text",
                text: `${buildPrompt(req.mode, req.locale, req.question)}\n\n${JSON_RULE}`,
              },
              { type: "file", mediaType: req.mime, data: req.image },
            ],
          },
        ],
        abortSignal: signal,
        maxRetries: 0,
      });
      const json = text.replace(/^\s*```(?:json)?\s*/i, "").replace(/\s*```\s*$/, "");
      return VisionResult.parse(JSON.parse(json));
    },
  };
}

import { MockLanguageModelV4 } from "ai/test";
import { describe, expect, it, vi } from "vitest";
import type { VisionRequest } from "../vision/schema";
import { createGemini } from "./gemini";

const factory = vi.hoisted(() => vi.fn());
vi.mock("@ai-sdk/google", () => ({ createGoogleGenerativeAI: factory }));
vi.mock("../env", () => ({ env: { GEMINI_API_KEY: "test-key" } }));
vi.mock("../vision/prompt", () => ({ buildPrompt: () => "PROMPT" }));

const result = {
  speech: "A cup.",
  confidence: "high",
  unanswerable: false,
  retakeHint: "none",
  safety: "none",
};
const mk = (text: string) =>
  new MockLanguageModelV4({
    doGenerate: async () => ({
      content: [{ type: "text", text }],
      finishReason: { unified: "stop", raw: "stop" },
      usage: {
        inputTokens: { total: 1, noCache: 1, cacheRead: 0, cacheWrite: 0 },
        outputTokens: { total: 1, text: 1, reasoning: 0 },
      },
      warnings: [],
    }),
  });
const req: VisionRequest = { mode: "read", locale: "vi", image: "AAAA", mime: "image/jpeg" };

describe("gemini provider", () => {
  it("returns a validated VisionResult and sends a file part + high media resolution for read", async () => {
    const model = mk(JSON.stringify(result));
    const r = await createGemini(model).describe(req, new AbortController().signal);
    expect(r).toEqual(result);
    const call = model.doGenerateCalls[0];
    const parts = call.prompt[0].content as { type: string; mediaType?: string }[];
    expect(parts.some((p) => p.type === "file" && p.mediaType === "image/jpeg")).toBe(true);
    expect(call.providerOptions?.google).toMatchObject({
      mediaResolution: "MEDIA_RESOLUTION_HIGH",
    });
  });

  it("throws on schema-invalid output", async () => {
    const model = mk(JSON.stringify({ speech: "x" }));
    await expect(
      createGemini(model).describe({ ...req, mode: "describe" }, new AbortController().signal),
    ).rejects.toThrow();
  });

  it("builds the default model with env.GEMINI_API_KEY", async () => {
    factory.mockReturnValue(() => mk(JSON.stringify(result)));
    await createGemini().describe(req, new AbortController().signal);
    expect(factory).toHaveBeenCalledWith({ apiKey: "test-key" });
  });
});

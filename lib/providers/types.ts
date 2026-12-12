import type { VisionRequest, VisionResult } from "../vision/schema";

export type ProviderId = "gemini" | "cloudflare" | "openrouter" | "fake";

export interface VisionProvider {
  id: ProviderId;
  describe(req: VisionRequest, signal: AbortSignal): Promise<VisionResult>; // throws on error or parse failure
}

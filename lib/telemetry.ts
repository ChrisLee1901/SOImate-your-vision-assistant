import { createHash } from "node:crypto";
import type { VisionRequest } from "./vision/schema";

// Hard rule 3: only these fields ever leave the route. Never the image, question or audio.
export function traceMeta(req: VisionRequest) {
  const bytes = Buffer.from(req.image, "base64");
  return {
    sha256: createHash("sha256").update(bytes).digest("hex"),
    bytes: bytes.length,
    mode: req.mode,
    locale: req.locale,
  };
}

export type TraceMeta = ReturnType<typeof traceMeta>;
type Outcome = { provider: string; latencyMs: number; confidence: string; fallbackCount: number };

// shortcut: dev console only; swap for Langfuse in the tracing task.
export async function withTrace<T extends Outcome>(
  name: string,
  meta: TraceMeta,
  fn: () => Promise<T>,
): Promise<T> {
  const out = await fn();
  if (process.env.NODE_ENV !== "production") {
    const { provider, latencyMs, confidence, fallbackCount } = out;
    console.log(name, { ...meta, provider, latencyMs, confidence, fallbackCount });
  }
  return out;
}

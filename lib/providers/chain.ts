import { budget as realBudget } from "../budget";
import { env } from "../env";
import type { VisionRequest, VisionResult } from "../vision/schema";
import { cloudflareProvider } from "./cloudflare";
import { fakeProvider } from "./fake";
import { geminiProvider } from "./gemini";
import { openrouterProvider } from "./openrouter";
import type { ProviderId, VisionProvider } from "./types";

export const PROVIDER_TIMEOUT_MS = 12_000;
export const CHAIN_TIMEOUT_MS = 25_000;

export interface ChainDeps {
  budget: { take(p: ProviderId, kind: "vision"): Promise<boolean> };
  now: () => number;
}

export interface ChainResult {
  result: VisionResult | null;
  provider: ProviderId | null;
  latencyMs: number;
  fallbackCount: number; // providers actually attempted (budget granted) that failed before the outcome
  notice?: "budget_exhausted" | "all_providers_failed";
}

export function defaultProviders(): VisionProvider[] {
  return env.PROVIDERS === "fake"
    ? [fakeProvider]
    : [geminiProvider, cloudflareProvider, openrouterProvider];
}

// Aborts via setTimeout (fake-timer friendly) and races, so a provider that ignores the signal still times out.
async function withTimeout<T>(ms: number, run: (s: AbortSignal) => Promise<T>): Promise<T> {
  const ctl = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, rej) => {
    timer = setTimeout(() => {
      const e = new Error("provider timeout");
      ctl.abort(e);
      rej(e);
    }, ms);
  });
  try {
    return await Promise.race([run(ctl.signal), timeout]);
  } finally {
    clearTimeout(timer);
  }
}

export async function runChain(
  req: VisionRequest,
  providers: VisionProvider[] = defaultProviders(),
  deps: ChainDeps = { budget: realBudget, now: Date.now },
): Promise<ChainResult> {
  const start = deps.now();
  let attempted = 0;
  let fallbackCount = 0;
  for (const p of providers) {
    const left = CHAIN_TIMEOUT_MS - (deps.now() - start);
    if (left <= 0) break;
    const granted = await deps.budget.take(p.id, "vision").catch(() => false); // Redis failure: treat as not taken, never 500
    if (!granted) continue;
    attempted++;
    try {
      const result = await withTimeout(Math.min(PROVIDER_TIMEOUT_MS, left), (s) =>
        p.describe(req, s),
      );
      return { result, provider: p.id, latencyMs: deps.now() - start, fallbackCount };
    } catch (e) {
      // name + status only: SDK errors carry the request body (base64 image), never log message/cause
      if (process.env.NODE_ENV !== "production") {
        const err = e as { name?: string; statusCode?: number; status?: number };
        console.warn("[chain]", p.id, err?.name, err?.statusCode ?? err?.status);
      }
      fallbackCount++;
    }
  }
  return {
    result: null,
    provider: null,
    latencyMs: deps.now() - start,
    fallbackCount,
    notice: attempted === 0 ? "budget_exhausted" : "all_providers_failed",
  };
}

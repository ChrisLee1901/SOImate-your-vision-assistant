import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { VisionRequest, VisionResult } from "../vision/schema";
import { runChain } from "./chain";
import type { ProviderId, VisionProvider } from "./types";

const req: VisionRequest = { mode: "describe", locale: "en", image: "AAAA", mime: "image/jpeg" };
const ok = (speech: string): VisionResult => ({
  speech,
  confidence: "high",
  unanswerable: false,
  retakeHint: "none",
  safety: "none",
});
const prov = (
  id: ProviderId,
  fn: VisionProvider["describe"],
): VisionProvider & { calls: number } => {
  const p = {
    id,
    calls: 0,
    describe: (r: VisionRequest, s: AbortSignal) => {
      p.calls++;
      return fn(r, s);
    },
  };
  return p;
};
const deps = (allow: (p: ProviderId) => boolean | Promise<boolean> = () => true) => ({
  budget: { take: async (p: ProviderId) => allow(p) },
  now: Date.now,
});

describe("runChain", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("1: first provider ok, fallbackCount 0", async () => {
    const a = prov("gemini", async () => ok("a"));
    const r = await runChain(req, [a], deps());
    expect(r).toMatchObject({ provider: "gemini", fallbackCount: 0, result: { speech: "a" } });
  });

  it("2: first throws, second used, fallbackCount 1", async () => {
    const a = prov("gemini", async () => {
      throw new Error("boom");
    });
    const b = prov("cloudflare", async () => ok("b"));
    expect(await runChain(req, [a, b], deps())).toMatchObject({
      provider: "cloudflare",
      fallbackCount: 1,
    });
  });

  it("3: first times out after 12 s (even ignoring the signal), second used", async () => {
    const a = prov("gemini", () => new Promise<VisionResult>(() => {}));
    const b = prov("cloudflare", async () => ok("b"));
    const p = runChain(req, [a, b], deps());
    await vi.advanceTimersByTimeAsync(12_000);
    expect(await p).toMatchObject({ provider: "cloudflare", fallbackCount: 1 });
  });

  it("4: schema-invalid output from first, second used", async () => {
    const a = prov("gemini", async () => {
      throw new Error("schema");
    });
    const b = prov("openrouter", async () => ok("b"));
    expect(await runChain(req, [a, b], deps())).toMatchObject({
      provider: "openrouter",
      fallbackCount: 1,
    });
  });

  it("5: budget false skips the provider without calling it or counting a fallback", async () => {
    const a = prov("gemini", async () => ok("a"));
    const b = prov("cloudflare", async () => ok("b"));
    const r = await runChain(
      req,
      [a, b],
      deps((p) => p !== "gemini"),
    );
    expect(a.calls).toBe(0);
    expect(r).toMatchObject({ provider: "cloudflare", fallbackCount: 0 });
  });

  it("5b: a throwing budget.take counts as not taken", async () => {
    const a = prov("gemini", async () => ok("a"));
    const d = {
      budget: { take: async () => Promise.reject(new Error("redis down")) },
      now: Date.now,
    };
    expect(await runChain(req, [a], d)).toMatchObject({ result: null, notice: "budget_exhausted" });
    expect(a.calls).toBe(0);
  });

  it("6: all fail -> all_providers_failed; every take false -> budget_exhausted", async () => {
    const bad = () =>
      prov("gemini", async () => {
        throw new Error("x");
      });
    expect(await runChain(req, [bad(), bad()], deps())).toMatchObject({
      result: null,
      notice: "all_providers_failed",
      fallbackCount: 2,
    });
    expect(
      await runChain(
        req,
        [bad(), bad()],
        deps(() => false),
      ),
    ).toMatchObject({
      result: null,
      notice: "budget_exhausted",
    });
  });

  it("warns about failures without leaking the error message (base64 image)", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const b64 = "QUJDREVGRw".repeat(50);
    const a = prov("gemini", async () => {
      throw Object.assign(new Error(`request body ${b64}`), { statusCode: 429 });
    });
    await runChain(req, [a], deps());
    expect(warn).toHaveBeenCalledWith("[chain]", "gemini", "Error", 429);
    expect(JSON.stringify(warn.mock.calls)).not.toContain("QUJDREVGRw");
    warn.mockRestore();
  });
});

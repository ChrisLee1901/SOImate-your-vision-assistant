import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  verifyHuman: vi.fn(),
  limit: vi.fn(),
  runChain: vi.fn(),
  left: vi.fn(),
  withTrace: vi.fn(),
  traceMeta: vi.fn(),
  env: { DEMO_ONLY: false },
}));
vi.mock("@/lib/botid", () => ({ verifyHuman: m.verifyHuman }));
vi.mock("@/lib/ratelimit", () => ({ limit: m.limit }));
vi.mock("@/lib/budget", () => ({ visionLeft: m.left }));
vi.mock("@/lib/providers/chain", () => ({ runChain: m.runChain }));
vi.mock("@/lib/env", () => ({ env: m.env }));
vi.mock("@/lib/telemetry", async (orig) => {
  const real = await orig<typeof import("@/lib/telemetry")>();
  m.traceMeta.mockImplementation(real.traceMeta);
  m.withTrace.mockImplementation(real.withTrace);
  return { traceMeta: m.traceMeta, withTrace: m.withTrace };
});

import enMessages from "@/messages/vi.json";
import { POST } from "./route";

const IMG = Buffer.concat([
  Buffer.from([0xff, 0xd8, 0xff]),
  Buffer.from("SECRETPIXELS".repeat(20)),
]).toString("base64");
const good = { mode: "describe", locale: "en", image: IMG, mime: "image/jpeg" };
const result = {
  speech: "A table.",
  confidence: "high",
  unanswerable: false,
  retakeHint: "none",
  safety: "none",
};
const req = (body: unknown, headers: Record<string, string> = {}) =>
  new Request("http://x/api/vision", {
    method: "POST",
    headers: { "content-type": "application/json", "x-forwarded-for": "1.2.3.4", ...headers },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });

beforeEach(() => {
  vi.clearAllMocks();
  m.env.DEMO_ONLY = false;
  m.verifyHuman.mockResolvedValue(true);
  m.limit.mockResolvedValue(true);
  m.left.mockResolvedValue(30);
  m.runChain.mockResolvedValue({ result, provider: "gemini", latencyMs: 5, fallbackCount: 0 });
});

describe("validation", () => {
  it("bad body -> 400 bad_request", async () => {
    for (const b of ["not json", { mode: "describe" }]) {
      const r = await POST(req(b));
      expect(r.status).toBe(400);
      expect(await r.json()).toEqual({ error: "bad_request" });
    }
    expect(m.limit).toHaveBeenCalledTimes(2); // validation runs after ratelimit
  });
  it("wrong magic bytes -> 400 bad_image", async () => {
    const r = await POST(req({ ...good, image: Buffer.from("GIF89a....").toString("base64") }));
    expect(r.status).toBe(400);
    expect(await r.json()).toEqual({ error: "bad_image" });
  });
  it("webp magic accepted", async () => {
    const webp = Buffer.from("RIFF\0\0\0\0WEBPVP8 ").toString("base64");
    expect((await POST(req({ ...good, image: webp, mime: "image/webp" }))).status).toBe(200);
  });
  it("> 1.5 MB -> 413 too_large", async () => {
    const big = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff]), Buffer.alloc(1_500_000)]).toString(
      "base64",
    );
    const r = await POST(req({ ...good, image: big }));
    expect(r.status).toBe(413);
    expect(await r.json()).toEqual({ error: "too_large" });
  });
});

describe("gates", () => {
  it("botid denied -> 403 and nothing else runs", async () => {
    m.verifyHuman.mockResolvedValue(false);
    const r = await POST(req(good));
    expect(r.status).toBe(403);
    expect(await r.json()).toEqual({ error: "bot_blocked" });
    expect(m.limit).not.toHaveBeenCalled();
    expect(m.runChain).not.toHaveBeenCalled();
  });
  it("verifyHuman throws -> 403 in production, allowed in dev, never 500", async () => {
    m.verifyHuman.mockRejectedValue(new Error("botid down"));
    vi.stubEnv("NODE_ENV", "production");
    const r = await POST(req(good));
    expect(r.status).toBe(403);
    vi.stubEnv("NODE_ENV", "development");
    expect((await POST(req(good))).status).toBe(200);
    vi.unstubAllEnvs();
  });
  it("geo DE + restricted ask question still gets the fixed warning", async () => {
    const r = await POST(
      req(
        { ...good, mode: "ask", locale: "vi", question: "co qua duong duoc khong" },
        { "x-vercel-ip-country": "DE" },
      ),
    );
    const j = await r.json();
    expect(j.provider).toBe("replay");
    expect(j.safety).not.toBe("none");
    expect(j.speech).toContain(enMessages.safety.navigation);
  });
  it("limit denied -> 429, no chain", async () => {
    m.limit.mockResolvedValue(false);
    const r = await POST(req(good));
    expect(r.status).toBe(429);
    expect(await r.json()).toEqual({ error: "rate_limited" });
    expect(m.runChain).not.toHaveBeenCalled();
  });
  it("uses first x-forwarded-for entry", async () => {
    await POST(req(good, { "x-forwarded-for": "9.9.9.9, 1.1.1.1" }));
    expect(m.limit).toHaveBeenCalledWith("9.9.9.9");
  });
  it("geo DE -> replay geo_replay, chain not called", async () => {
    const r = await POST(req(good, { "x-vercel-ip-country": "DE" }));
    const j = await r.json();
    expect(r.status).toBe(200);
    expect(j.provider).toBe("replay");
    expect(j.notice).toBe("geo_replay");
    expect(r.headers.get("x-soi-provider")).toBe("replay");
    expect(m.runChain).not.toHaveBeenCalled();
  });
  it("DEMO_ONLY -> replay demo_only, chain not called", async () => {
    m.env.DEMO_ONLY = true;
    const j = await (await POST(req(good))).json();
    expect(j.provider).toBe("replay");
    expect(j.notice).toBe("demo_only");
    expect(m.runChain).not.toHaveBeenCalled();
  });
});

describe("live and fallback", () => {
  it("live OK has provider, latencyMs, budgetLeft, header", async () => {
    const r = await POST(req(good));
    const j = await r.json();
    expect(r.status).toBe(200);
    expect(j).toMatchObject({
      provider: "gemini",
      latencyMs: 5,
      budgetLeft: 30,
      speech: "A table.",
    });
    expect(r.headers.get("x-soi-provider")).toBe("gemini");
  });
  it("chain null -> replay with chain notice", async () => {
    m.runChain.mockResolvedValue({
      result: null,
      provider: null,
      latencyMs: 7,
      fallbackCount: 3,
      notice: "budget_exhausted",
    });
    const j = await (await POST(req(good))).json();
    expect(j.provider).toBe("replay");
    expect(j.notice).toBe("budget_exhausted");
  });
  it("chain null all_providers_failed -> replay with that notice", async () => {
    m.runChain.mockResolvedValue({
      result: null,
      provider: null,
      latencyMs: 7,
      fallbackCount: 3,
      notice: "all_providers_failed",
    });
    const j = await (await POST(req(good))).json();
    expect(j.provider).toBe("replay");
    expect(j.notice).toBe("all_providers_failed");
  });
  it("applies safety on restricted question even if model says none", async () => {
    const j = await (
      await POST(req({ ...good, mode: "ask", locale: "vi", question: "co qua duong duoc khong" }))
    ).json();
    expect(j.safety).not.toBe("none");
    expect(j.speech.length).toBeGreaterThan("A table.".length);
  });
  it("applies uncertainty prefix on low confidence", async () => {
    m.runChain.mockResolvedValue({
      result: { ...result, confidence: "low" },
      provider: "gemini",
      latencyMs: 1,
      fallbackCount: 0,
    });
    const j = await (await POST(req(good))).json();
    expect(j.speech).toMatch(/^I'm not sure/);
  });
});

describe("redis failures never 500", () => {
  it("limit throws -> replay, chain not called", async () => {
    m.limit.mockRejectedValue(new Error("redis down"));
    const r = await POST(req(good));
    expect(r.status).toBe(200);
    const body = await r.json();
    expect(body.provider).toBe("replay");
    expect(body.notice).toBe("all_providers_failed");
    expect(m.runChain).not.toHaveBeenCalled();
  });
  it("budgetLeft unavailable -> null", async () => {
    m.left.mockResolvedValue(null);
    const r = await POST(req(good));
    expect(r.status).toBe(200);
    expect((await r.json()).budgetLeft).toBeNull();
  });
  it("runChain throws -> replay all_providers_failed", async () => {
    m.runChain.mockRejectedValue(new Error("boom"));
    const j = await (await POST(req(good))).json();
    expect(j.provider).toBe("replay");
    expect(j.notice).toBe("all_providers_failed");
  });
});

describe("privacy", () => {
  it("never logs image or question, trace meta has only hash/size/mode/locale", async () => {
    const spies = (["log", "info", "warn", "error", "debug"] as const).map((k) =>
      vi.spyOn(console, k),
    );
    const question = "what is the SECRETQUESTION on the table";
    await POST(req({ ...good, mode: "ask", question }));
    const seen = JSON.stringify([
      ...spies.flatMap((s) => s.mock.calls),
      m.withTrace.mock.calls.map((c) => c.slice(0, 2)),
      m.traceMeta.mock.results.map((r) => r.value),
    ]);
    expect(seen).not.toContain(IMG.slice(0, 100));
    expect(seen).not.toContain("SECRETQUESTION");
    expect(Object.keys(m.traceMeta.mock.results[0].value).sort()).toEqual([
      "bytes",
      "locale",
      "mode",
      "sha256",
    ]);
    for (const s of spies) s.mockRestore();
  });
});

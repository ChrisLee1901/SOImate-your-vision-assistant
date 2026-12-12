import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  verifyHuman: vi.fn(),
  limit: vi.fn(),
  take: vi.fn(),
  generate: vi.fn(),
  ctor: vi.fn(),
  env: { DEMO_ONLY: false, GEMINI_API_KEY: "k" },
}));
vi.mock("@/lib/botid", () => ({ verifyHuman: m.verifyHuman }));
vi.mock("@/lib/ratelimit", () => ({ limit: m.limit }));
vi.mock("@/lib/budget", () => ({ budget: { take: m.take } }));
vi.mock("@/lib/env", () => ({ env: m.env }));
vi.mock("@google/genai", () => ({
  GoogleGenAI: class {
    models = { generateContent: m.generate };
    constructor(o: unknown) {
      m.ctor(o);
    }
  },
}));

import { POST } from "./route";

const WAV = Buffer.from("RIFF....WAVEdata");
const req = (body: unknown, headers: Record<string, string> = {}) =>
  new Request("http://x/api/tts", {
    method: "POST",
    headers: { "content-type": "application/json", "x-forwarded-for": "1.2.3.4", ...headers },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
const good = { text: "Đây là cái bàn.", locale: "vi" };

beforeEach(() => {
  vi.clearAllMocks();
  m.env.DEMO_ONLY = false;
  m.verifyHuman.mockResolvedValue(true);
  m.limit.mockResolvedValue(true);
  m.take.mockResolvedValue(true);
  m.generate.mockResolvedValue({
    candidates: [
      {
        content: {
          parts: [{ inlineData: { mimeType: "audio/wav", data: WAV.toString("base64") } }],
        },
      },
    ],
  });
});

const fallback = (r: Response) => {
  expect(r.status).toBe(204);
  expect(r.headers.get("x-soi-tts")).toBe("fallback");
};

describe("success", () => {
  it("returns WAV bytes, calls v1beta model with a voice, takes budget first", async () => {
    const r = await POST(req(good));
    expect(r.status).toBe(200);
    expect(r.headers.get("content-type")).toBe("audio/wav");
    expect(r.headers.get("cache-control")).toBe("private, max-age=0");
    expect(Buffer.from(await r.arrayBuffer()).equals(WAV)).toBe(true);
    expect(m.take).toHaveBeenCalledWith("gemini", "tts");
    expect(m.limit).toHaveBeenCalledWith("1.2.3.4", 2);
    expect(m.ctor).toHaveBeenCalledWith(
      expect.objectContaining({ httpOptions: { apiVersion: "v1beta" } }),
    );
    const arg = m.generate.mock.calls[0][0];
    expect(arg.model).toBe("gemini-3.8-flash-lite-tts");
    expect(arg.config.responseModalities).toEqual(["AUDIO"]);
    expect(arg.config.speechConfig.voiceConfig.prebuiltVoiceConfig.voiceName).toBeTruthy();
    expect(arg.config.abortSignal).toBeInstanceOf(AbortSignal);
  });
});

describe("gates", () => {
  it("bad body -> 400 bad_request (text too long, bad locale, not json)", async () => {
    for (const b of [
      "nope",
      { text: "x".repeat(601), locale: "vi" },
      { text: "a", locale: "fr" },
    ]) {
      const r = await POST(req(b));
      expect(r.status).toBe(400);
      expect(await r.json()).toEqual({ error: "bad_request" });
    }
    expect(m.generate).not.toHaveBeenCalled();
  });
  it("botid denied -> 403, nothing else", async () => {
    m.verifyHuman.mockResolvedValue(false);
    expect((await POST(req(good))).status).toBe(403);
    expect(m.limit).not.toHaveBeenCalled();
  });
  it("verifyHuman throws -> 403 prod, allowed dev", async () => {
    m.verifyHuman.mockRejectedValue(new Error("down"));
    vi.stubEnv("NODE_ENV", "production");
    expect((await POST(req(good))).status).toBe(403);
    vi.stubEnv("NODE_ENV", "development");
    expect((await POST(req(good))).status).toBe(200);
    vi.unstubAllEnvs();
  });
  it("limit denied -> 429", async () => {
    m.limit.mockResolvedValue(false);
    const r = await POST(req(good));
    expect(r.status).toBe(429);
    expect(await r.json()).toEqual({ error: "rate_limited" });
  });
  it("limit throws -> 204 fallback, gemini untouched", async () => {
    m.limit.mockRejectedValue(new Error("redis"));
    fallback(await POST(req(good)));
    expect(m.generate).not.toHaveBeenCalled();
  });
  it("geo DE -> 204 fallback, no budget, no gemini", async () => {
    fallback(await POST(req(good, { "x-vercel-ip-country": "DE" })));
    expect(m.take).not.toHaveBeenCalled();
    expect(m.generate).not.toHaveBeenCalled();
  });
  it("DEMO_ONLY -> 204 fallback", async () => {
    m.env.DEMO_ONLY = true;
    fallback(await POST(req(good)));
    expect(m.generate).not.toHaveBeenCalled();
  });
  it("budget exhausted -> 204 fallback, gemini untouched", async () => {
    m.take.mockResolvedValue(false);
    fallback(await POST(req(good)));
    expect(m.generate).not.toHaveBeenCalled();
  });
  it("budget throws -> 204 fallback", async () => {
    m.take.mockRejectedValue(new Error("redis"));
    fallback(await POST(req(good)));
    expect(m.generate).not.toHaveBeenCalled();
  });
});

describe("provider failure", () => {
  it("gemini throws -> 204 fallback, never 500", async () => {
    m.generate.mockRejectedValue(new Error("429"));
    fallback(await POST(req(good)));
  });
  it("no audio in response -> 204 fallback", async () => {
    m.generate.mockResolvedValue({ candidates: [{ content: { parts: [{ text: "hi" }] } }] });
    fallback(await POST(req(good)));
  });
  it("does not log the request text", async () => {
    m.generate.mockRejectedValue(new Error("boom"));
    const spies = (["log", "warn", "error"] as const).map((k) =>
      vi.spyOn(console, k).mockImplementation(() => {}),
    );
    await POST(req({ text: "SECRETTEXT", locale: "en" }));
    for (const s of spies) expect(JSON.stringify(s.mock.calls)).not.toContain("SECRETTEXT");
    for (const s of spies) s.mockRestore();
  });
});

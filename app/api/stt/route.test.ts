import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  verifyHuman: vi.fn(),
  limit: vi.fn(),
  take: vi.fn(),
  generate: vi.fn(),
  env: { DEMO_ONLY: false, GEMINI_API_KEY: "k" },
}));
vi.mock("@/lib/botid", () => ({ verifyHuman: m.verifyHuman }));
vi.mock("@/lib/ratelimit", () => ({ limit: m.limit }));
vi.mock("@/lib/budget", () => ({ budget: { take: m.take } }));
vi.mock("@/lib/env", () => ({ env: m.env }));
vi.mock("@google/genai", () => ({
  GoogleGenAI: class {
    models = { generateContent: m.generate };
  },
}));

import { POST } from "./route";

const WEBM = Buffer.from([0x1a, 0x45, 0xdf, 0xa3, 1, 2, 3, 4]);
const MP4 = Buffer.concat([Buffer.from([0, 0, 0, 0x20]), Buffer.from("ftypisom")]);
const WAV = Buffer.from("RIFF....WAVEfmt ");
const body = (bytes: Buffer, mime = "audio/webm", locale = "vi") => ({
  audio: bytes.toString("base64"),
  mime,
  locale,
});
const req = (b: unknown) =>
  new Request("http://x/api/stt", {
    method: "POST",
    headers: { "content-type": "application/json", "x-forwarded-for": "1.2.3.4" },
    body: typeof b === "string" ? b : JSON.stringify(b),
  });
const code = async (r: Response) => ((await r.json()) as { error: string }).error;

beforeEach(() => {
  vi.clearAllMocks();
  m.env.DEMO_ONLY = false;
  m.verifyHuman.mockResolvedValue(true);
  m.limit.mockResolvedValue(true);
  m.take.mockResolvedValue(true);
  m.generate.mockResolvedValue({ text: "  đây là món gì  " });
});

describe("success", () => {
  it("returns trimmed NFC text, takes budget before Gemini, sends audio + language hint", async () => {
    m.generate.mockResolvedValue({ text: "đây là mo\u0301n gi\u0300" });
    const r = await POST(req(body(WEBM, "audio/webm;codecs=opus")));
    expect(r.status).toBe(200);
    const { text } = (await r.json()) as { text: string };
    expect(text).toBe("đây là món gì".normalize("NFC"));
    expect(m.take).toHaveBeenCalledWith("gemini", "stt");
    expect(m.take.mock.invocationCallOrder[0]).toBeLessThan(m.generate.mock.invocationCallOrder[0]);
    const arg = m.generate.mock.calls[0][0];
    expect(arg.model).toBe("gemini-transcribe-1");
    const parts = arg.contents[0].parts;
    expect(parts[0].inlineData).toEqual({ mimeType: "audio/webm", data: WEBM.toString("base64") });
    expect(parts[1].text).toContain("Vietnamese");
    expect(arg.config.abortSignal).toBeInstanceOf(AbortSignal);
  });
  it("uses English hint and accepts mp4 and wav", async () => {
    for (const [b, mime] of [
      [MP4, "audio/mp4"],
      [WAV, "audio/wav"],
    ] as const) {
      expect((await POST(req(body(b, mime, "en")))).status).toBe(200);
    }
    expect(m.generate.mock.calls[0][0].contents[0].parts[1].text).toContain("English");
  });
});

describe("gates", () => {
  it("403 when blocked, nothing else runs", async () => {
    m.verifyHuman.mockResolvedValue(false);
    const r = await POST(req(body(WEBM)));
    expect(r.status).toBe(403);
    expect(await code(r)).toBe("bot_blocked");
    expect(m.limit).not.toHaveBeenCalled();
  });
  it("429 rate_limited, and also when the limiter throws", async () => {
    m.limit.mockResolvedValue(false);
    expect(await code(await POST(req(body(WEBM))))).toBe("rate_limited");
    m.limit.mockRejectedValue(new Error("redis"));
    const r = await POST(req(body(WEBM)));
    expect(r.status).toBe(429);
    expect(await code(r)).toBe("rate_limited");
  });
  it("400 bad_request on malformed body", async () => {
    expect(await code(await POST(req("nope")))).toBe("bad_request");
    expect(await code(await POST(req({ audio: "x", mime: "audio/webm", locale: "fr" })))).toBe(
      "bad_request",
    );
  });
  it("413 too_large above 300 KB decoded", async () => {
    const big = Buffer.concat([WEBM, Buffer.alloc(300 * 1024)]);
    const r = await POST(req(body(big)));
    expect(r.status).toBe(413);
    expect(await code(r)).toBe("too_large");
  });
  it("400 bad_audio on bad mime or magic bytes or mismatch", async () => {
    for (const b of [
      body(Buffer.from("not audio at all"), "audio/webm"),
      body(WEBM, "audio/ogg"),
      body(WAV, "audio/webm"),
    ]) {
      const r = await POST(req(b));
      expect(r.status).toBe(400);
      expect(await code(r)).toBe("bad_audio");
    }
    expect(m.take).not.toHaveBeenCalled();
  });
  it("429 budget_exhausted on geo, DEMO_ONLY, empty budget, budget error; never calls Gemini", async () => {
    const eea = new Request("http://x/api/stt", {
      method: "POST",
      headers: { "x-vercel-ip-country": "DE" },
      body: JSON.stringify(body(WEBM)),
    });
    expect(await code(await POST(eea))).toBe("budget_exhausted");
    m.env.DEMO_ONLY = true;
    expect((await POST(req(body(WEBM)))).status).toBe(429);
    m.env.DEMO_ONLY = false;
    m.take.mockResolvedValue(false);
    expect(await code(await POST(req(body(WEBM))))).toBe("budget_exhausted");
    m.take.mockRejectedValue(new Error("redis"));
    expect(await code(await POST(req(body(WEBM))))).toBe("budget_exhausted");
    expect(m.generate).not.toHaveBeenCalled();
  });
});

describe("provider failure", () => {
  it("502 all_providers_failed on throw or empty text", async () => {
    m.generate.mockRejectedValue(new Error("timeout"));
    let r = await POST(req(body(WEBM)));
    expect(r.status).toBe(502);
    expect(await code(r)).toBe("all_providers_failed");
    m.generate.mockResolvedValue({ text: "  " });
    r = await POST(req(body(WEBM)));
    expect(r.status).toBe(502);
  });
});

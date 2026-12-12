import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { speak, stopSpeaking } from "./tts-client";

type Listener = () => void;
let voices: { lang: string }[];
let listeners: Listener[];
const synth = {
  getVoices: vi.fn(() => voices),
  speak: vi.fn(),
  cancel: vi.fn(),
  addEventListener: vi.fn((_: string, l: Listener) => listeners.push(l)),
  removeEventListener: vi.fn(),
};
const audioInst = { play: vi.fn(async () => {}), pause: vi.fn() };
const AudioMock = vi.fn();
class AudioFake {
  constructor(src: string) {
    AudioMock(src);
    Object.assign(this, audioInst);
  }
}

beforeEach(() => {
  voices = [{ lang: "vi-VN" }];
  listeners = [];
  vi.clearAllMocks();
  vi.stubGlobal("speechSynthesis", synth);
  vi.stubGlobal(
    "SpeechSynthesisUtterance",
    class {
      voice?: unknown;
      constructor(public text: string) {}
    },
  );
  vi.stubGlobal("Audio", AudioFake);
  vi.stubGlobal("URL", { createObjectURL: () => "blob:x", revokeObjectURL: vi.fn() });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

const wav = () => new Response(new Uint8Array([1, 2, 3]), { status: 200 });

describe("speak", () => {
  it("screenreader -> silent, nothing called", async () => {
    const f = vi.fn();
    vi.stubGlobal("fetch", f);
    expect(await speak("xin chào", "vi", "screenreader")).toBe("silent");
    expect(f).not.toHaveBeenCalled();
    expect(synth.speak).not.toHaveBeenCalled();
  });
  it("app + wav -> Audio plays, posts text+locale", async () => {
    const f = vi.fn(async () => wav());
    vi.stubGlobal("fetch", f);
    expect(await speak("xin chào", "vi", "app")).toBe("played");
    expect(f).toHaveBeenCalledWith(
      "/api/tts",
      expect.objectContaining({ body: JSON.stringify({ text: "xin chào", locale: "vi" }) }),
    );
    expect(audioInst.play).toHaveBeenCalled();
    expect(synth.speak).not.toHaveBeenCalled();
  });
  it("204 -> speechSynthesis with matching voice", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(null, { status: 204 })),
    );
    expect(await speak("xin chào", "vi", "app")).toBe("played");
    expect(synth.speak).toHaveBeenCalledTimes(1);
    expect(AudioMock).not.toHaveBeenCalled();
  });
  it("fetch rejects (offline) -> speechSynthesis", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => Promise.reject(new TypeError("offline"))),
    );
    expect(await speak("hi", "vi", "app")).toBe("played");
    expect(synth.speak).toHaveBeenCalled();
  });
  it("audio.play rejects -> speechSynthesis", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => wav()),
    );
    audioInst.play.mockRejectedValueOnce(new Error("blocked"));
    expect(await speak("hi", "vi", "app")).toBe("played");
    expect(synth.speak).toHaveBeenCalled();
  });
  it("no voice for locale -> no_voice, never speaks", async () => {
    voices = [{ lang: "en-US" }];
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(null, { status: 204 })),
    );
    expect(await speak("xin chào", "vi", "app")).toBe("no_voice");
    expect(synth.speak).not.toHaveBeenCalled();
  });
  it("empty voice list waits for voiceschanged then speaks", async () => {
    voices = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(null, { status: 204 })),
    );
    const p = speak("xin chào", "vi", "app");
    await vi.waitFor(() => expect(listeners.length).toBe(1));
    voices = [{ lang: "vi-VN" }];
    for (const l of listeners) l();
    expect(await p).toBe("played");
  });
  it("empty voice list and no event -> no_voice after timeout", async () => {
    voices = [];
    vi.useFakeTimers();
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(null, { status: 204 })),
    );
    const p = speak("xin chào", "vi", "app");
    await vi.advanceTimersByTimeAsync(2000);
    expect(await p).toBe("no_voice");
  });
});

describe("stopSpeaking", () => {
  it("stops audio and speechSynthesis", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => wav()),
    );
    await speak("hi", "vi", "app");
    stopSpeaking();
    expect(audioInst.pause).toHaveBeenCalled();
    expect(synth.cancel).toHaveBeenCalled();
  });
});

describe("races and fallback memory", () => {
  it("two concurrent speak() calls: only the latest plays", async () => {
    let release: (r: Response) => void = () => {};
    const f = vi
      .fn()
      .mockImplementationOnce(() => new Promise<Response>((r) => (release = r)))
      .mockImplementationOnce(async () => wav());
    vi.stubGlobal("fetch", f);
    const first = speak("một", "vi", "app");
    expect(await speak("hai", "vi", "app")).toBe("played");
    release(wav());
    expect(await first).toBe("silent");
    expect(AudioMock).toHaveBeenCalledTimes(1);
  });
  it("stopSpeaking() while fetch is pending: nothing plays afterwards", async () => {
    let release: (r: Response) => void = () => {};
    vi.stubGlobal(
      "fetch",
      vi.fn(() => new Promise<Response>((r) => (release = r))),
    );
    const p = speak("hi", "vi", "app");
    stopSpeaking();
    release(wav());
    expect(await p).toBe("silent");
    expect(AudioMock).not.toHaveBeenCalled();
    expect(synth.speak).not.toHaveBeenCalled();
  });
  it("after x-soi-tts: fallback or 429, goes straight to the device voice", async () => {
    const freshImport = async () => {
      const stub = globalThis.URL;
      vi.unstubAllGlobals(); // vite needs the real URL while importing
      vi.resetModules();
      const mod = await import("./tts-client");
      vi.stubGlobal("URL", stub);
      vi.stubGlobal("speechSynthesis", synth);
      vi.stubGlobal("SpeechSynthesisUtterance", class {});
      return mod;
    };
    const fresh = await freshImport();
    const f = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(null, { status: 204, headers: { "x-soi-tts": "fallback" } }),
      );
    vi.stubGlobal("fetch", f);
    await fresh.speak("a", "vi", "app");
    await fresh.speak("b", "vi", "app");
    expect(f).toHaveBeenCalledTimes(1);
    expect(synth.speak).toHaveBeenCalledTimes(2);

    const fresh2 = await freshImport();
    const g = vi.fn().mockResolvedValue(new Response(null, { status: 429 }));
    vi.stubGlobal("fetch", g);
    await fresh2.speak("a", "vi", "app");
    await fresh2.speak("b", "vi", "app");
    expect(g).toHaveBeenCalledTimes(1);
  });
});

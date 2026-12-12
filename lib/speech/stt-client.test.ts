import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { listen, stopListening } from "./stt-client";

class FakeSR {
  static last: FakeSR;
  static script: (r: FakeSR) => void = () => {};
  lang = "";
  interimResults = true;
  onresult?: (e: unknown) => void;
  onerror?: (e: { error: string }) => void;
  onend?: () => void;
  stop = vi.fn(() => this.onend?.());
  abort = vi.fn(() => this.onend?.());
  start() {
    FakeSR.last = this;
    FakeSR.script(this);
  }
}
const say = (r: FakeSR, t: string) => {
  r.onresult?.({ resultIndex: 0, results: [[{ transcript: t }]] });
  r.onend?.();
};

class FakeMR {
  static last: FakeMR;
  static isTypeSupported = vi.fn((_: string) => true);
  state = "inactive";
  mimeType: string;
  ondataavailable?: (e: { data: Blob }) => void;
  onstop?: () => void;
  constructor(
    public stream: unknown,
    o?: { mimeType: string },
  ) {
    this.mimeType = o?.mimeType ?? "";
    FakeMR.last = this;
  }
  start() {
    this.state = "recording";
  }
  stop() {
    this.state = "inactive";
    this.ondataavailable?.({ data: new Blob([new Uint8Array([0x1a, 0x45, 0xdf, 0xa3])]) });
    this.onstop?.();
  }
}

const track = { stop: vi.fn() };
const fetchMock = vi.fn();
const setSR = (on: boolean) => vi.stubGlobal("SpeechRecognition", on ? FakeSR : undefined);

beforeEach(() => {
  vi.useFakeTimers();
  vi.clearAllMocks();
  FakeSR.script = () => {};
  setSR(true);
  vi.stubGlobal("MediaRecorder", FakeMR);
  FakeMR.isTypeSupported.mockReturnValue(true);
  vi.stubGlobal("navigator", {
    mediaDevices: { getUserMedia: vi.fn().mockResolvedValue({ getTracks: () => [track] }) },
  });
  fetchMock.mockResolvedValue(Response.json({ text: "đây là mo\u0301n gì" }));
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("Web Speech", () => {
  it("resolves NFC text with vi-VN, interimResults false, state callbacks", async () => {
    FakeSR.script = (r) => say(r, "đây là mo\u0301n gì");
    const states: string[] = [];
    const t = await listen("vi", { onState: (s) => states.push(s) });
    expect(t).toBe("đây là món gì");
    expect(FakeSR.last.lang).toBe("vi-VN");
    expect(FakeSR.last.interimResults).toBe(false);
    expect(states).toEqual(["listening", "stopped"]);
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it("uses en-US", async () => {
    FakeSR.script = (r) => say(r, "hi");
    await listen("en");
    expect(FakeSR.last.lang).toBe("en-US");
  });
  it("auto-stops after 15 s", async () => {
    const p = listen("vi");
    await vi.advanceTimersByTimeAsync(15_000);
    expect(await p).toBe("");
    expect(FakeSR.last.stop).toHaveBeenCalled();
  });
  it("stopListening ends early and keeps the result", async () => {
    FakeSR.script = (r) =>
      r.onresult?.({ resultIndex: 0, results: [[{ transcript: "xin chào" }]] });
    const p = listen("vi");
    stopListening();
    expect(await p).toBe("xin chào");
  });
  it("other errors reject with the code", async () => {
    FakeSR.script = (r) => {
      r.onerror?.({ error: "network" });
      r.onend?.();
    };
    await expect(listen("vi")).rejects.toThrow("network");
  });
});

describe("fallback to MediaRecorder + /api/stt", () => {
  for (const code of ["not-allowed", "language-not-supported", "service-not-allowed"]) {
    it(`on ${code}`, async () => {
      FakeSR.script = (r) => {
        r.onerror?.({ error: code });
        r.onend?.();
      };
      const p = listen("vi");
      await vi.advanceTimersByTimeAsync(0);
      stopListening();
      expect(await p).toBe("đây là món gì");
      const [url, init] = fetchMock.mock.calls[0];
      expect(url).toBe("/api/stt");
      const sent = JSON.parse(init.body);
      expect(sent.locale).toBe("vi");
      expect(sent.mime).toBe("audio/webm;codecs=opus");
      expect(atob(sent.audio).charCodeAt(0)).toBe(0x1a);
      expect(track.stop).toHaveBeenCalled();
    });
  }
  it("without Web Speech, prefers mp4 when webm is unsupported, stops after 15 s", async () => {
    setSR(false);
    FakeMR.isTypeSupported.mockImplementation((m: string) => m === "audio/mp4");
    const p = listen("en");
    await vi.advanceTimersByTimeAsync(15_000);
    await p;
    expect(FakeMR.last.mimeType).toBe("audio/mp4");
  });
  it("rejects with the server error code (429 budget_exhausted)", async () => {
    setSR(false);
    fetchMock.mockResolvedValue(Response.json({ error: "budget_exhausted" }, { status: 429 }));
    const p = listen("vi");
    const assertion = expect(p).rejects.toThrow("budget_exhausted");
    await vi.advanceTimersByTimeAsync(0);
    stopListening();
    await assertion;
    expect(track.stop).toHaveBeenCalled();
  });
});

describe("cancel", () => {
  it("rejects AbortError in Web Speech", async () => {
    const c = new AbortController();
    const p = listen("vi", { signal: c.signal });
    const assertion = expect(p).rejects.toMatchObject({ name: "AbortError" });
    c.abort();
    await assertion;
  });
  it("rejects AbortError in recorder, stops tracks, no upload", async () => {
    setSR(false);
    const c = new AbortController();
    const p = listen("vi", { signal: c.signal });
    const assertion = expect(p).rejects.toMatchObject({ name: "AbortError" });
    await vi.advanceTimersByTimeAsync(0);
    c.abort();
    await assertion;
    expect(track.stop).toHaveBeenCalled();
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it("abort while getUserMedia is pending rejects AbortError and releases the stream", async () => {
    setSR(false);
    let grant: (s: unknown) => void = () => {};
    vi.stubGlobal("navigator", {
      mediaDevices: { getUserMedia: () => new Promise((r) => (grant = r)) },
    });
    const c = new AbortController();
    const p = listen("vi", { signal: c.signal });
    const assertion = expect(p).rejects.toMatchObject({ name: "AbortError" });
    c.abort();
    grant({ getTracks: () => [track] });
    await assertion;
    expect(track.stop).toHaveBeenCalled();
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it("MediaRecorder constructor throwing releases the stream and rejects", async () => {
    setSR(false);
    vi.stubGlobal(
      "MediaRecorder",
      class {
        static isTypeSupported = () => true;
        constructor() {
          throw new Error("boom");
        }
      },
    );
    await expect(listen("vi")).rejects.toThrow("boom");
    expect(track.stop).toHaveBeenCalled();
  });
  it("recorder error rejects instead of hanging", async () => {
    setSR(false);
    const p = listen("vi");
    const assertion = expect(p).rejects.toThrow("recorder_error");
    await vi.advanceTimersByTimeAsync(0);
    (FakeMR.last as unknown as { onerror: () => void }).onerror();
    await assertion;
    expect(track.stop).toHaveBeenCalled();
  });
  it("abort during upload rejects AbortError (signal passed to fetch)", async () => {
    setSR(false);
    fetchMock.mockImplementation(
      (_u: string, init: { signal: AbortSignal }) =>
        new Promise((_, rej) =>
          init.signal.addEventListener("abort", () => rej(new DOMException("x", "AbortError"))),
        ),
    );
    const c = new AbortController();
    const p = listen("vi", { signal: c.signal });
    const assertion = expect(p).rejects.toMatchObject({ name: "AbortError" });
    await vi.advanceTimersByTimeAsync(0);
    stopListening();
    await vi.advanceTimersByTimeAsync(0);
    c.abort();
    await assertion;
  });
  it("rec.start() throwing cleans up and rethrows", async () => {
    setSR(false);
    const states: string[] = [];
    const orig = FakeMR.prototype.start;
    FakeMR.prototype.start = () => {
      throw new Error("start failed");
    };
    try {
      await expect(listen("vi", { onState: (s) => states.push(s) })).rejects.toThrow(
        "start failed",
      );
    } finally {
      FakeMR.prototype.start = orig;
    }
    expect(track.stop).toHaveBeenCalled();
    expect(states).toEqual(["listening", "stopped"]);
    stopListening(); // must be a no-op: stopCurrent cleared
  });
  it("blob type falls back to the requested mime when rec.mimeType is empty", async () => {
    setSR(false);
    const orig = FakeMR.prototype.stop;
    FakeMR.prototype.stop = function (this: FakeMR) {
      this.mimeType = "";
      orig.call(this);
    };
    try {
      const p = listen("vi");
      await vi.advanceTimersByTimeAsync(15_000);
      await p;
    } finally {
      FakeMR.prototype.stop = orig;
    }
    expect(JSON.parse(fetchMock.mock.calls[0][1].body).mime).toBe("audio/webm;codecs=opus");
  });
  it("already aborted rejects immediately", async () => {
    await expect(listen("vi", { signal: AbortSignal.abort() })).rejects.toMatchObject({
      name: "AbortError",
    });
  });
});

import { describe, expect, it } from "vitest";
import { audioPath, limitArg, pending, replayAudioPath, SYSTEM_SENTENCES } from "./system-audio";

describe("system audio list", () => {
  it("has same ids for vi and en, about 12, vi NFC", () => {
    const ids = Object.keys(SYSTEM_SENTENCES.vi);
    expect(ids.sort()).toEqual(Object.keys(SYSTEM_SENTENCES.en).sort());
    expect(ids.length).toBe(12);
    for (const s of Object.values(SYSTEM_SENTENCES.vi)) expect(s).toBe(s.normalize("NFC"));
  });
  it("builds paths", () => {
    expect(audioPath("vi", "looking")).toBe("public/audio/vi/looking.wav");
  });
  it("pending skips existing files and honors limit", () => {
    const all = pending(() => false, 100);
    expect(all.length).toBe(24);
    const skip = pending((p) => p === "public/audio/vi/looking.wav", 100);
    expect(skip.length).toBe(23);
    expect(pending(() => false, 3).length).toBe(3);
  });
});

describe("helpers", () => {
  it("replayAudioPath strips the scene prefix", () => {
    expect(replayAudioPath("s01", "s01-ask-vi-2")).toBe("public/replay/s01/ask-vi-2.wav");
  });
  it("limitArg", () => {
    expect(limitArg(["--limit", "3"])).toBe(3);
    expect(limitArg([])).toBe(8);
    expect(limitArg(["--limit", "x"])).toBe(8);
  });
});

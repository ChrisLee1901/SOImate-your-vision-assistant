import { describe, expect, it } from "vitest";
import { speakVnd } from "./speak-vnd";

describe("speakVnd", () => {
  it("spec examples", () => {
    expect(speakVnd(50000, "vi")).toBe("năm mươi nghìn đồng");
    expect(speakVnd(500000, "en")).toBe("five hundred thousand dong");
    expect(speakVnd(1000, "vi")).toBe("một nghìn đồng");
  });
  it("covers all 9 denominations in both locales, NFC", () => {
    for (const a of [1000, 2000, 5000, 10000, 20000, 50000, 100000, 200000, 500000]) {
      for (const l of ["vi", "en"] as const) {
        const s = speakVnd(a, l);
        expect(s).not.toBe("");
        expect(s).toBe(s.normalize("NFC"));
      }
    }
  });
  it("unknown amount -> empty string", () => {
    expect(speakVnd(3000, "vi")).toBe("");
  });
});

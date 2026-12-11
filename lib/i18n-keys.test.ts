import { describe, expect, it } from "vitest";
import en from "../messages/en.json";
import vi from "../messages/vi.json";

const keys = (o: object, p = ""): string[] =>
  Object.entries(o).flatMap(([k, v]) =>
    typeof v === "object" && v !== null ? keys(v, `${p}${k}.`) : [`${p}${k}`],
  );

describe("messages", () => {
  it("vi and en have the same keys", () => {
    expect(keys(vi).sort()).toEqual(keys(en).sort());
  });
  it("vi strings are NFC", () => {
    for (const s of JSON.stringify(vi)) expect(s).toBe(s.normalize("NFC"));
    expect(JSON.stringify(vi)).toBe(JSON.stringify(vi).normalize("NFC"));
  });
});

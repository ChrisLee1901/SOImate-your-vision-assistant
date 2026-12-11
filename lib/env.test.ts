import { describe, expect, it } from "vitest";
import { parseEnv } from "./env";

describe("parseEnv", () => {
  it("parses DEMO_ONLY=1 as true", () => {
    expect(parseEnv({ DEMO_ONLY: "1" }).DEMO_ONLY).toBe(true);
  });
  it("defaults", () => {
    const e = parseEnv({});
    expect(e.DEMO_ONLY).toBe(false);
    expect(e.PROVIDERS).toBe("live");
  });
  it("accepts PROVIDERS=fake", () => {
    expect(parseEnv({ PROVIDERS: "fake" }).PROVIDERS).toBe("fake");
  });
  it("rejects PROVIDERS=x naming the key", () => {
    expect(() => parseEnv({ PROVIDERS: "x" })).toThrow(/PROVIDERS/);
  });
});

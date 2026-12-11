import { describe, expect, it } from "vitest";
import { geoMode } from "./geo";

describe("geoMode", () => {
  it.each(["DE", "CH", "GB", "NO"])("%s -> replay", (c) => {
    expect(geoMode(c)).toBe("replay");
  });
  it.each(["VN", "US", undefined])("%s -> live", (c) => {
    expect(geoMode(c)).toBe("live");
  });
});

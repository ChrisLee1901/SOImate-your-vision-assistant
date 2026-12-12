import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getReadout, setReadout } from "./readout";

function stubStorage(store: Record<string, string> = {}) {
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => store[k] ?? null,
    setItem: (k: string, v: string) => {
      store[k] = v;
    },
  });
  return store;
}

describe("readout", () => {
  beforeEach(() => stubStorage());
  afterEach(() => vi.unstubAllGlobals());

  it("defaults to null (not asked yet)", () => {
    expect(getReadout()).toBeNull();
  });

  it("round-trips both values", () => {
    setReadout("app");
    expect(getReadout()).toBe("app");
    setReadout("screenreader");
    expect(getReadout()).toBe("screenreader");
  });

  it("treats an invalid stored value as null", () => {
    stubStorage({ "soi:readout": "loud" });
    expect(getReadout()).toBeNull();
  });

  it("is null and does not throw when storage is missing or throws", () => {
    vi.unstubAllGlobals();
    expect(getReadout()).toBeNull();
    expect(() => setReadout("app")).not.toThrow();
    vi.stubGlobal("localStorage", {
      getItem: () => {
        throw new Error("denied");
      },
      setItem: () => {
        throw new Error("denied");
      },
    });
    expect(getReadout()).toBeNull();
    expect(() => setReadout("app")).not.toThrow();
  });
});

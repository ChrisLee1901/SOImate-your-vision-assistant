import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const store = new Map<string, number>();
const ttl = new Map<string, number>();
const fake = {
  incr: async (k: string) => {
    store.set(k, (store.get(k) ?? 0) + 1);
    return store.get(k) as number;
  },
  decr: async (k: string) => {
    store.set(k, (store.get(k) ?? 0) - 1);
    return store.get(k) as number;
  },
  get: async (k: string) => store.get(k) ?? null,
  expire: async (k: string, s: number) => {
    ttl.set(k, s);
    return 1;
  },
};
let redis: typeof fake | null = fake;
vi.mock("./redis", () => ({ getRedis: () => redis }));

import { budget, pacificDay, visionLeft } from "./budget";
import { env } from "./env";

beforeEach(() => {
  store.clear();
  ttl.clear();
  redis = fake;
  env.BUDGET_GEMINI_VISION = 2;
});
afterEach(() => vi.unstubAllEnvs());

describe("pacificDay", () => {
  it("07:59Z is still the previous Pacific day", () => {
    expect(pacificDay(new Date("2026-12-12T07:59:00Z"))).toBe("2026-12-11");
  });
  it("08:00Z starts the new Pacific day", () => {
    expect(pacificDay(new Date("2026-12-12T08:00:00Z"))).toBe("2026-12-12");
  });
});

describe("budget.take", () => {
  it("allows up to the cap, then refuses and rolls the counter back", async () => {
    expect(await budget.take("gemini", "vision")).toBe(true);
    expect(await budget.take("gemini", "vision")).toBe(true);
    expect(await budget.take("gemini", "vision")).toBe(false);
    expect([...store.values()]).toEqual([2]);
    expect(await budget.left("gemini", "vision")).toBe(0);
    const key = [...store.keys()][0];
    expect(key).toMatch(/^soi:budget:gemini:vision:\d{4}-\d{2}-\d{2}$/);
    expect(ttl.get(key)).toBe(48 * 3600);
  });
  it("fake provider has no cap", async () => {
    expect(await budget.take("fake", "vision")).toBe(true);
    expect(await budget.left("fake", "vision")).toBeNull();
  });
  it("missing redis: production fails closed", async () => {
    redis = null;
    vi.stubEnv("NODE_ENV", "production");
    expect(await budget.take("gemini", "vision")).toBe(false);
  });
  it("missing redis: dev allows", async () => {
    redis = null;
    vi.stubEnv("NODE_ENV", "development");
    vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(await budget.take("gemini", "vision")).toBe(true);
  });
});

describe("visionLeft", () => {
  it("sums capped providers, null when Redis is missing or throws", async () => {
    env.BUDGET_GEMINI_VISION = 5;
    env.BUDGET_CF_VISION = 3;
    env.BUDGET_OR_VISION = 2;
    expect(await visionLeft()).toBe(10);
    fake.get = async () => {
      throw new Error("down");
    };
    expect(await visionLeft()).toBeNull();
    redis = null;
    expect(await visionLeft()).toBeNull();
  });
});

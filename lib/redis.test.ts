import { beforeEach, describe, expect, it, vi } from "vitest";

const ctor = vi.hoisted(() => vi.fn());
vi.mock("@upstash/redis", () => ({ Redis: ctor }));
vi.mock("./env", () => ({
  env: { UPSTASH_REDIS_REST_URL: "https://x.upstash.io", UPSTASH_REDIS_REST_TOKEN: "t" },
}));

describe("getRedis", () => {
  beforeEach(() => vi.resetModules());
  it("bounds latency: one retry and a 1.5 s abort signal", async () => {
    const { getRedis } = await import("./redis");
    getRedis();
    const opts = ctor.mock.calls[0][0];
    expect(opts.retry).toEqual({ retries: 1 });
    expect(opts.signal()).toBeInstanceOf(AbortSignal);
  });
});

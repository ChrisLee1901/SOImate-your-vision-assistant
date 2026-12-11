import createNextIntlPlugin from "next-intl/plugin";

// LAN origins let a phone on the same Wi-Fi hydrate the dev server (device spike, `pnpm dev:https`).
export default createNextIntlPlugin("./i18n/request.ts")({
  allowedDevOrigins: ["192.168.*.*", "172.16.*.*", "10.*.*.*"],
  // providers and pickReplay read these with fs at runtime; tracing cannot see them.
  outputFileTracingIncludes: { "/api/vision": ["./data/replays/**", "./lib/vision/prompts/**"] },
});

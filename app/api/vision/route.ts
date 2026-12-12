import { verifyHuman } from "@/lib/botid";
import { visionLeft as budgetLeft } from "@/lib/budget";
import { env } from "@/lib/env";
import { geoMode } from "@/lib/geo";
import { runChain } from "@/lib/providers/chain";
import { limit } from "@/lib/ratelimit";
import { pickReplay } from "@/lib/replay/pick";
import { traceMeta, withTrace } from "@/lib/telemetry";
import { applySafety, detectRestricted } from "@/lib/vision/safety";
import {
  type ErrorCode,
  type Notice,
  VisionRequest,
  type VisionResponse,
  type VisionResult,
} from "@/lib/vision/schema";
import { applyUncertainty } from "@/lib/vision/uncertainty";

export const runtime = "nodejs";
export const maxDuration = 30;

const MAX_BYTES = 1_500_000;

const fail = (error: ErrorCode, status: number) => Response.json({ error }, { status });

function reply(
  body: VisionResult,
  provider: VisionResponse["provider"],
  latencyMs: number,
  budgetLeft: number | null,
  notice?: Notice,
) {
  const res: VisionResponse = {
    ...body,
    provider,
    latencyMs,
    budgetLeft,
    ...(notice && { notice }),
  };
  return Response.json(res, { headers: { "x-soi-provider": provider } });
}

function isImage(b: Buffer) {
  const jpeg = b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;
  const webp =
    b.subarray(0, 4).toString("latin1") === "RIFF" &&
    b.subarray(8, 12).toString("latin1") === "WEBP";
  return jpeg || webp;
}

export async function POST(req: Request) {
  // Order (hard rule 4): botid, ratelimit, cheap validation, geo, DEMO_ONLY, chain, replay.
  // Validation sits after ratelimit so malformed floods still count against the IP.
  // verifyHuman throws (BotID outage): fail closed as a bot in production, allow in dev.
  const human = await verifyHuman(req).catch(() => process.env.NODE_ENV !== "production");
  if (!human) return fail("bot_blocked", 403);

  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  // limiter error (Redis down) -> fail closed to replay: protects the free tiers, user still gets an answer.
  let allowed: boolean | "error";
  try {
    allowed = await limit(ip);
  } catch {
    allowed = "error";
  }
  if (allowed === false) return fail("rate_limited", 429);

  const parsed = VisionRequest.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return fail("bad_request", 400);
  const r = parsed.data;
  const bytes = Buffer.from(r.image, "base64");
  if (!isImage(bytes)) return fail("bad_image", 400);
  if (bytes.length > MAX_BYTES) return fail("too_large", 413);

  const question = r.mode === "ask" ? r.question : undefined;
  const restricted = detectRestricted(question ?? "", r.locale);
  const post = (x: VisionResult) =>
    applySafety(applyUncertainty(x, r.locale), restricted, r.locale);
  const replay = async (latencyMs: number, notice?: Notice) =>
    reply(
      post(pickReplay(r.mode, r.locale, question).result),
      "replay",
      latencyMs,
      await budgetLeft(),
      notice,
    );

  if (allowed === "error") return replay(0, "all_providers_failed");
  if (geoMode(req.headers.get("x-vercel-ip-country") ?? undefined) === "replay")
    return replay(0, "geo_replay");
  if (env.DEMO_ONLY) return replay(0, "demo_only");

  try {
    const out = await withTrace("vision", traceMeta(r), async () => {
      const c = await runChain(r);
      return { ...c, confidence: c.result?.confidence ?? "none", provider: c.provider ?? "replay" };
    });
    if (!out.result || !out.provider) return replay(out.latencyMs, out.notice);
    return reply(
      post(out.result),
      out.provider as VisionResponse["provider"],
      out.latencyMs,
      await budgetLeft(),
    );
  } catch {
    return replay(0, "all_providers_failed");
  }
}

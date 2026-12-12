import { z } from "zod";
import { verifyHuman } from "@/lib/botid";
import { budget } from "@/lib/budget";
import { env } from "@/lib/env";
import { geoMode } from "@/lib/geo";
import { limit } from "@/lib/ratelimit";
import { synthesize } from "@/lib/speech/gemini-tts";

export const runtime = "nodejs";
export const maxDuration = 30;

const Body = z.object({ text: z.string().min(1).max(600), locale: z.enum(["vi", "en"]) });

// No replay body for audio: every non-success is 204 and the client falls back to speechSynthesis.
const fallback = () => new Response(null, { status: 204, headers: { "x-soi-tts": "fallback" } });
const err = (error: string, status: number) => Response.json({ error }, { status });

export async function POST(req: Request) {
  // Same gate order as /api/vision (hard rule 4); the text is never logged.
  const human = await verifyHuman(req).catch(() => process.env.NODE_ENV !== "production");
  if (!human) return err("bot_blocked", 403);

  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  let allowed: boolean;
  try {
    allowed = await limit(ip, 2);
  } catch {
    return fallback();
  }
  if (!allowed) return err("rate_limited", 429);

  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return err("bad_request", 400);
  const { text, locale } = parsed.data;

  if (geoMode(req.headers.get("x-vercel-ip-country") ?? undefined) === "replay") return fallback();
  if (env.DEMO_ONLY) return fallback();
  try {
    if (!(await budget.take("gemini", "tts"))) return fallback();
    const wav = await synthesize(text, locale);
    if (!wav) return fallback();
    return new Response(new Uint8Array(wav), {
      headers: { "content-type": "audio/wav", "cache-control": "private, max-age=0" },
    });
  } catch {
    return fallback();
  }
}

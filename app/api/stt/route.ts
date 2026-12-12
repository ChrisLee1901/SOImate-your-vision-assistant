import { z } from "zod";
import { verifyHuman } from "@/lib/botid";
import { budget } from "@/lib/budget";
import { env } from "@/lib/env";
import { geoMode } from "@/lib/geo";
import { limit } from "@/lib/ratelimit";
import { transcribe } from "@/lib/speech/gemini-stt";

export const runtime = "nodejs";
export const maxDuration = 30;

const MAX_BYTES = 300 * 1024;
const Body = z.object({
  audio: z
    .string()
    .min(1)
    .max(MAX_BYTES * 2),
  mime: z.string().max(100),
  locale: z.enum(["vi", "en"]),
});

const err = (error: string, status: number) => Response.json({ error }, { status });

// Mime must agree with the bytes (MediaRecorder sends e.g. "audio/webm;codecs=opus").
const MAGIC: Record<string, (b: Buffer) => boolean> = {
  "audio/webm": (b) => b.subarray(0, 4).equals(Buffer.from([0x1a, 0x45, 0xdf, 0xa3])),
  "audio/mp4": (b) => b.subarray(4, 8).toString("latin1") === "ftyp",
  "audio/wav": (b) => b.subarray(0, 4).toString("latin1") === "RIFF",
};

export async function POST(req: Request) {
  // Same gate order as /api/vision (hard rule 4). Neither audio nor transcript is ever logged.
  const human = await verifyHuman(req).catch(() => process.env.NODE_ENV !== "production");
  if (!human) return err("bot_blocked", 403);

  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  // Limiter down: fail closed with 429; the client falls back to the text box.
  const allowed = await limit(ip, 2).catch(() => false);
  if (!allowed) return err("rate_limited", 429);

  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return err("bad_request", 400);
  const { audio, locale } = parsed.data;
  const mime = parsed.data.mime.split(";")[0].trim().toLowerCase();

  const bytes = Buffer.from(audio, "base64");
  if (bytes.length > MAX_BYTES) return err("too_large", 413);
  if (!MAGIC[mime]?.(bytes)) return err("bad_audio", 400);

  // No replay for STT: geo, demo and empty budget all send the client to the text box.
  if (geoMode(req.headers.get("x-vercel-ip-country") ?? undefined) === "replay") {
    return err("budget_exhausted", 429);
  }
  if (env.DEMO_ONLY) return err("budget_exhausted", 429);
  if (!(await budget.take("gemini", "stt").catch(() => false))) {
    return err("budget_exhausted", 429);
  }
  try {
    const text = await transcribe(audio, mime, locale);
    return text ? Response.json({ text }) : err("all_providers_failed", 502);
  } catch {
    return err("all_providers_failed", 502);
  }
}

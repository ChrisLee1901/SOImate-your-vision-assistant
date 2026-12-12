import { GoogleGenAI } from "@google/genai";
import { env } from "../env";

const VOICE = { vi: "Kore", en: "Puck" } as const;

/** WAV bytes from Gemini TTS, or null when the response has no audio. Throws on API error or timeout. */
export async function synthesize(text: string, locale: "vi" | "en"): Promise<Buffer | null> {
  const ai = new GoogleGenAI({ apiKey: env.GEMINI_API_KEY, httpOptions: { apiVersion: "v1beta" } });
  const r = await ai.models.generateContent({
    model: "gemini-3.8-flash-lite-tts",
    contents: text,
    config: {
      responseModalities: ["AUDIO"],
      speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: VOICE[locale] } } },
      abortSignal: AbortSignal.timeout(8000),
    },
  });
  const data = r.candidates?.[0]?.content?.parts?.find((p) => p.inlineData?.data)?.inlineData?.data;
  // inlineData is already a WAV (docs/spikes.md), no header wrapping.
  return data ? Buffer.from(data, "base64") : null;
}

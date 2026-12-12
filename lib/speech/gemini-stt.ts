import { GoogleGenAI } from "@google/genai";
import { env } from "../env";

const HINT = {
  vi: "Transcribe this Vietnamese audio. Keep diacritics. Return only the transcript.",
  en: "Transcribe this English audio. Return only the transcript.",
} as const;

/** Transcript from Gemini, "" when empty. Throws on API error or timeout. */
export async function transcribe(
  audioBase64: string,
  mimeType: string,
  locale: "vi" | "en",
): Promise<string> {
  const ai = new GoogleGenAI({ apiKey: env.GEMINI_API_KEY, httpOptions: { apiVersion: "v1beta" } });
  const r = await ai.models.generateContent({
    model: "gemini-transcribe-1",
    contents: [
      {
        role: "user",
        parts: [{ inlineData: { mimeType, data: audioBase64 } }, { text: HINT[locale] }],
      },
    ],
    config: { abortSignal: AbortSignal.timeout(8000) },
  });
  return (r.text ?? "").trim().normalize("NFC");
}

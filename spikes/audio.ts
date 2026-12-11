// Throwaway TTS/STT smoke (Task 0.2). Run: node --env-file=.env.local --import tsx spikes/audio.ts
import { readFileSync, writeFileSync } from "node:fs";
import { GoogleGenAI } from "@google/genai";

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { apiVersion: "v1beta" },
}); // SDK default v1 => 404/400 for these models;
const text =
  "Trước mặt bạn có một chai nước mắm bốn mươi độ đạm, dung tích năm trăm mililít, giá bốn mươi lăm nghìn đồng.";
const cfg = {
  responseModalities: ["AUDIO"],
  speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: "Kore" } } },
};
const model = "gemini-3.8-flash-lite-tts";

const t0 = performance.now();
try {
  const r = await ai.models.generateContent({
    model,
    contents: [{ parts: [{ text }] }],
    config: cfg,
  });
  const total = Math.round(performance.now() - t0);
  const b64 = r.candidates?.[0]?.content?.parts?.[0]?.inlineData;
  const pcm = Buffer.from(b64?.data ?? "", "base64");
  writeFileSync("spikes/out/tts.wav", pcm); // model already returns audio/wav
  console.log("TTS generateContent ok total", total, "ms bytes", pcm.length, "mime", b64?.mimeType);
} catch (e) {
  console.log("TTS generateContent error", String((e as Error).message).slice(0, 400));
}

// streaming: time to first chunk
try {
  const t1 = performance.now();
  let first = 0;
  let bytes = 0;
  const s = await ai.models.generateContentStream({
    model,
    contents: [{ parts: [{ text }] }],
    config: cfg,
  });
  for await (const c of s) {
    if (!first) first = Math.round(performance.now() - t1);
    bytes += Buffer.from(
      c.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data ?? "",
      "base64",
    ).length;
  }
  console.log(
    "TTS stream ok first",
    first,
    "ms total",
    Math.round(performance.now() - t1),
    "ms bytes",
    bytes,
  );
} catch (e) {
  console.log("TTS stream error", String((e as Error).message).slice(0, 400));
}

// STT: send the synthesized WAV (no ffmpeg for webm/opus)
const audio = readFileSync("spikes/out/tts.wav").toString("base64");
for (const m of ["gemini-transcribe-1", "gemini-3.5-transcribe"]) {
  const t2 = performance.now();
  try {
    const r = await ai.models.generateContent({
      model: m,
      contents: [
        {
          parts: [
            { text: "Transcribe this Vietnamese audio. Keep diacritics." },
            { inlineData: { mimeType: "audio/wav", data: audio } },
          ],
        },
      ],
    });
    console.log("STT", m, "ok", Math.round(performance.now() - t2), "ms:", r.text);
  } catch (e) {
    console.log("STT", m, "error", String((e as Error).message).slice(0, 400));
  }
}
console.log("ground truth:", text);

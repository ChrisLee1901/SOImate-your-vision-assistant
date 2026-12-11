const e = process.env;
const text = "Trước mặt bạn có một chai nước mắm bốn mươi độ đạm.";
const call = async (label, body) => {
  const t = performance.now();
  const r = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash-lite-tts:generateContent`,
    {
      method: "POST",
      headers: { "x-goog-api-key": e.GEMINI_API_KEY, "Content-Type": "application/json" },
      body: JSON.stringify(body),
    },
  );
  const j = await r.json();
  console.log(
    label,
    r.status,
    Math.round(performance.now() - t),
    "ms",
    JSON.stringify(j)
      .replace(/"data":"[^"]{50,}"/g, '"data":"<b64>"')
      .slice(0, 500),
  );
};
await call("A generationConfig.speechConfig", {
  contents: [{ parts: [{ text }] }],
  generationConfig: {
    responseModalities: ["AUDIO"],
    speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: "Kore" } } },
  },
});
await call("B no voice", {
  contents: [{ parts: [{ text }] }],
  generationConfig: { responseModalities: ["AUDIO"] },
});

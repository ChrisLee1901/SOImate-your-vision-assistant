import { readFileSync } from "node:fs";

const e = process.env;
const url = `data:image/jpeg;base64,${readFileSync("spikes/fixtures/label-vn.jpg").toString("base64")}`;
const msg = (t) => [
  {
    role: "user",
    content: [
      { type: "text", text: t },
      { type: "image_url", image_url: { url } },
    ],
  },
];
const P =
  'Đọc toàn bộ chữ trong ảnh, giữ dấu. Trả về duy nhất JSON: {"speech": "<toàn bộ chữ>", "confidence": "high|medium|low", "unanswerable": false}';
let t = performance.now();
let r = await fetch(
  `https://api.cloudflare.com/client/v4/accounts/${e.CLOUDFLARE_ACCOUNT_ID}/ai/v1/chat/completions`,
  {
    method: "POST",
    headers: {
      Authorization: `Bearer ${e.CLOUDFLARE_API_TOKEN}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ model: "@cf/meta/llama-4-scout-17b-16e-instruct", messages: msg(P) }),
  },
);
console.log(
  "CF prompt-JSON",
  r.status,
  Math.round(performance.now() - t),
  "ms",
  (await r.text()).slice(0, 600).replace(/\s+/g, " "),
);
t = performance.now();
r = await fetch("https://openrouter.ai/api/v1/chat/completions", {
  method: "POST",
  headers: { Authorization: `Bearer ${e.OPENROUTER_API_KEY}`, "Content-Type": "application/json" },
  body: JSON.stringify({
    model: "google/gemma-4-26b-a4b-it:free",
    messages: msg("Đọc toàn bộ chữ, giữ dấu"),
  }),
});
console.log(
  "OR gemma-4-26b",
  r.status,
  Math.round(performance.now() - t),
  "ms",
  (await r.text()).slice(0, 300).replace(/\s+/g, " "),
);

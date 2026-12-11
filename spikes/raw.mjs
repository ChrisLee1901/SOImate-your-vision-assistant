import { readFileSync } from "node:fs";

const e = process.env;
const b64 = readFileSync("spikes/fixtures/label-vn.jpg").toString("base64");
const url = `data:image/jpeg;base64,${b64}`;
const body = (model, extra = {}) =>
  JSON.stringify({
    model,
    ...extra,
    messages: [
      {
        role: "user",
        content: [
          { type: "text", text: "Đọc toàn bộ chữ, giữ dấu" },
          { type: "image_url", image_url: { url } },
        ],
      },
    ],
  });
const show = async (name, r) => {
  const t = await r.text();
  console.log(name, r.status, t.slice(0, 700).replace(/\s+/g, " "));
};
// OpenRouter plain (no schema)
let t = performance.now();
await show(
  "OR plain",
  await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${e.OPENROUTER_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: body("google/gemma-4-31b-it:free"),
  }),
);
console.log("ms", Math.round(performance.now() - t));
// CF plain via openai-compat
t = performance.now();
await show(
  "CF plain",
  await fetch(
    `https://api.cloudflare.com/client/v4/accounts/${e.CLOUDFLARE_ACCOUNT_ID}/ai/v1/chat/completions`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${e.CLOUDFLARE_API_TOKEN}`,
        "Content-Type": "application/json",
      },
      body: body("@cf/meta/llama-4-scout-17b-16e-instruct"),
    },
  ),
);
console.log("ms", Math.round(performance.now() - t));

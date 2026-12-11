const e = process.env;
const g = await fetch(
  `https://generativelanguage.googleapis.com/v1beta/models?pageSize=200&key=${e.GEMINI_API_KEY}`,
);
const gj = await g.json();
console.log(
  "GEMINI",
  g.status,
  (gj.models || [])
    .map(
      (m) =>
        m.name.replace("models/", "") + "[" + (m.supportedGenerationMethods || []).join(",") + "]",
    )
    .filter((x) => /flash|pro|tts|transcr|hydrogen|audio|live/i.test(x))
    .join("\n"),
  gj.error?.message,
);
const c = await fetch(
  `https://api.cloudflare.com/client/v4/accounts/${e.CLOUDFLARE_ACCOUNT_ID}/ai/models/search?per_page=100&task=Image-to-Text`,
  { headers: { Authorization: `Bearer ${e.CLOUDFLARE_API_TOKEN}` } },
);
const cj = await c.json();
console.log(
  "CF",
  c.status,
  JSON.stringify((cj.result || []).map((m) => m.name)),
  JSON.stringify(cj.errors),
);
const c2 = await fetch(
  `https://api.cloudflare.com/client/v4/accounts/${e.CLOUDFLARE_ACCOUNT_ID}/ai/models/search?per_page=100&search=llama`,
  { headers: { Authorization: `Bearer ${e.CLOUDFLARE_API_TOKEN}` } },
);
console.log("CFllama", JSON.stringify(((await c2.json()).result || []).map((m) => m.name)));
const o = await fetch("https://openrouter.ai/api/v1/models");
const oj = await o.json();
console.log(
  "OR",
  (oj.data || [])
    .filter(
      (m) => m.id.endsWith(":free") && (m.architecture?.input_modalities || []).includes("image"),
    )
    .map((m) => m.id)
    .join("\n"),
);

# Multimodal portfolio project research (verified 2026-12-12)

Legend: **[V]** = verified on the cited page today. **[3P]** = third-party or forum source, not confirmed officially. **[J]** = my judgment. **[U]** = could not verify.

Important context: the model landscape moved a lot in 2026 (Gemini 4 / 3.8, AI SDK 7, GitHub Models retired, Vercel WebSockets, HF free credits removed). Several things the student may "know" from 2025 are now wrong. They are called out below.

---

## 0. TL;DR

- **Build: "an AI speaking coach for Vietnamese learners of English"** (TOEIC/IELTS speaking practice). Users record an answer. The app transcribes it with word timings, grades it against a rubric with quoted evidence, checks "describe-a-picture" answers against the actual image, explains feedback in Vietnamese, plays a spoken model answer, and has a realtime "examiner" voice mode. Every modality is load-bearing rather than bolted on. It has a clean ground-truth eval story (WER on Vietnamese-accented speech, score agreement against human-rated data). One person can demo it in 60 seconds, and it fits the free tiers.
- **Runner-up: a realtime VI↔EN↔JA meeting interpreter plus bilingual minutes** (an FPT offshore/Japan context). It has more wow factor but more fragility: one preview model, a small free TPM, and the demo needs two people.
- **Primary free stack (Dec 2026):** Gemini API free tier for STT (Gemini Transcribe 1), grading LLM (Flash-Lite), TTS (3.8 Flash TTS, which supports Vietnamese) and realtime (Gemini 4 Live / Live Translate via ephemeral tokens from the browser). Groq Whisper and Cloudflare Workers AI serve as fallbacks. Cloudflare FLUX generates images, because Gemini image models have **no free tier**. Upstash, Vercel Blob and Langfuse Hobby handle state and observability.
- **Kaggle:** use it for offline evals, batch jobs and an optional "self-hosted mode" (VieNeu-TTS GGUF, Whisper). Do not make it the primary for an always-on demo.
- **Big gotchas:**
  - Gemini free tier data is used to improve Google products.
  - The free tier may not be used to serve EEA/UK/CH users (2025 terms), so geo-gate those users to replay mode.
  - Vercel Hobby is non-commercial only.
  - Hobby cannot connect repos owned by a GitHub org.
  - The Upstash free plan allows **1 database**, so reuse the Én DB with a key prefix.

---

## 1. Free / near-free model access, Dec 2026

### 1.1 Text LLMs

| Provider | Free terms (Dec 2026) | Training on your data? | Source |
|---|---|---|---|
| **Google Gemini API** | Free tier exists for Gemini 4 Hydrogen, 3.8 Flash, 3.6 Flash, 3.5/3.1 Flash-Lite, 3 Flash Preview, 2.5 Flash-Lite, Gemma 4 and embeddings. Gemini 4 Carbon/Neon and 3.1 Pro have **no** free tier [V]. Google **no longer prints per-model free limits** in the docs; they are shown per project in AI Studio [V]. Reported: 3.8/3.6 Flash **5 RPM / 20 RPD**, Flash-Lite **10 RPM / 500 RPD** [3P]. Gemma 4 reported at ~15 RPM / 1,500 RPD [3P]. Limits are **per project, not per key**, and RPD resets at midnight Pacific [V]. | **Yes** on the free tier ("Used to improve our products: Yes"); no on paid [V]. | [pricing](https://aistudio.google.com/docs/pricing), [rate limits](https://aistudio.google.com/docs/rate-limits), [forum 20 RPD](https://discuss.ai.google.dev/t/gemini-3-8-flash-free-tier-20-rpd-is-too-limited-for-practical-evaluation/180609), [scriptbyai](https://www.scriptbyai.com/gemini-api-free-tier-limits/) |
| **Groq** | The models page now lists only gpt-oss-120b/20b, qwen3.8-27b, Llama 3.x (enterprise), Whisper and Orpheus. **No vision models are listed** (Llama 4 Scout/Maverick are gone) [V]. Published table: gpt-oss 30 RPM / 1K RPD / 8K TPM / 200K TPD. The page labels it "base limits for the Developer plan", so free limits may be equal or lower [V/U]. | Not checked [U] | [models](https://console.groq.com/docs/models), [rate limits](https://console.groq.com/docs/rate-limits) |
| **Cerebras** | **No permanent free tier any more.** You get a $5 credit after adding a verified payment method, and it expires in 30 days [V]. | [U] | [rate limits](https://inference-docs.cerebras.ai/support/rate-limits) |
| **OpenRouter `:free`** | 20 RPM. **50 RPD** if you have bought less than $10 of credits all-time, **1,000 RPD** at $10 or more [V]. Free VLMs include `google/gemma-4-31b-it:free`, `gemma-4-26b-a4b-it:free`, `nvidia/nemotron-3.5-super-vl:free` and `nemotron-3-nano-omni-30b-a3b-reasoning:free` [V]. | Provider-dependent; free endpoints often log prompts [U] | [limits](https://openrouter.ai/docs/api/reference/limits), [free image models](https://openrouter.ai/models?max_price=0&input_modalities=image) |
| **Mistral "Experiment" plan** | Free and "restrictive". Numbers are shown only in the console [3P]. The AI SDK lists Mistral for transcription and speech, so Voxtral might be usable for free [U]. | **Yes, may be used for training**, with an opt-out toggle [3P via help center] | [help center](https://help.mistral.ai/en/articles/455206-how-can-i-try-the-api-for-free-with-the-experiment-plan) |
| **GitHub Models** | **Retired 30 July 2026.** The playground, API and BYOK are gone [V]. Do not plan on it. | n/a | [docs](https://docs.github.com/en/github-models/use-github-models/prototyping-with-ai-models), [changelog](https://github.blog/changelog/2026-07-30-github-models-is-now-retired/) |
| **Cloudflare Workers AI** | **10,000 neurons/day free** on both the Free and Paid plans, reset at 00:00 UTC. Paid usage is $0.011 per 1k neurons [V]. Llama 4 Scout costs 24,545 neurons per M input tokens and 77,273 per M output [V]. Vision-capable models include llama-3.2-11b-vision, llama-4-scout, mistral-small-3.1, qwen3.8-27b, moondream3.1 and others [V]. | [U] | [pricing](https://developers.cloudflare.com/workers-ai/platform/pricing/), [models](https://developers.cloudflare.com/workers-ai/models/) |
| **Vercel AI Gateway** | A free tier with a **subset of models** and lower per-model rate limits. Buying credits moves you to the paid tier and ends the monthly free credit [V]. The **$5/month** figure appears in search snippets and forum posts, but the current page (updated 2026-11-13) no longer prints an amount [3P]. **BYOK now requires the paid tier (purchased credits)** [V]. | ZDR/no-training controls need Pro or purchased credits [V] | [pricing](https://vercel.com/docs/ai-gateway/pricing) |

### 1.2 Speech-to-text

| Option | Free terms | Vietnamese | Source |
|---|---|---|---|
| **Gemini Transcribe 1** (`gemini-transcribe-1`) | Free tier **30 RPM / 100K TPM / 300 RPD** [V]. Handles up to 8 h per request and diarization of up to 8 speakers on recordings up to 15 min. External URLs are capped at 15 MB; use the Files API for bigger files [V]. Live variant: `gemini-transcribe-live-1` (50K TPM free) [V]. | **Yes (vi-VN)** [V] | [rate limits](https://aistudio.google.com/docs/rate-limits), [transcribe docs](https://aistudio.google.com/docs/transcribe.md.txt) |
| **Groq Whisper large-v3 / v3-turbo** | Table: 20 RPM, 2K RPD, 7.2K audio-seconds/hour, **28.8K audio-seconds/day (480 min)** [V, labelled "Developer plan"; free may be the same, 3P sources say so]. Max file 100 MB (one 3P source says 25 MB on free). Billed with a 10 s minimum per request [3P]. | Whisper is multilingual (VI quality is mediocre) [J] | [rate limits](https://console.groq.com/docs/rate-limits), [models](https://console.groq.com/docs/models) |
| **Cloudflare Whisper large-v3-turbo** | 46.63 neurons per audio minute, so **~214 min/day** inside the free 10k neurons [V + arithmetic]. Deepgram nova-3 and flux are also on CF [V]. | Multilingual Whisper | [CF pricing](https://developers.cloudflare.com/workers-ai/platform/pricing/) |
| **Deepgram** | **$200 credit, no card, "does not expire"** [V]. Nova-3 streaming costs $0.0048/min (promo) and PAYG allows 150 concurrent streams [V]. | The page doesn't list VI [U] | [pricing](https://www.deepgram.com/pricing) |
| **AssemblyAI** | Reportedly a $50 credit (about 185–333 h) with 5 concurrent streams on free [3P] | [U] | [3P summary](https://www.costbench.com/software/ai-transcription-apis/assemblyai/free-plan/) |
| **ElevenLabs Scribe** | The free plan includes roughly 4.5 h batch STT (the page's own figures conflict) [V-ish] | [U] | [pricing](https://elevenlabs.io/pricing/api) |
| **In-browser Whisper / Moonshine (transformers.js)** | $0 server cost. Moonshine is 27M (tiny) / 61M (base) parameters, MIT-licensed, uses WebGPU with a WASM fallback [3P/HF]. | Moonshine is **English-only** (community DE fine-tunes exist). Whisper-base/small cover VI but weakly [J] | [moonshine-web](https://huggingface.co/spaces/webml-community/moonshine-web/blob/main/README.md?code=true) |
| **Web Speech API (SpeechRecognition)** | Free, but Chrome sends the audio to Google's servers, and Firefox has no support [J, not re-verified] | VI works in Chrome [J] | — |

### 1.3 Text-to-speech

| Option | Free terms | Vietnamese | Source |
|---|---|---|---|
| **Gemini 3.8 Flash TTS / 3.8 Flash-Lite TTS** | Free tier: "Input and output (audio) free" [V]. RPD is not published [U]. 30 prebuilt voices plus a large voice library; 2-speaker dialogue in one request; 24 kHz PCM/WAV; streaming supported [V]. | **Yes**, Vietnamese listed for both models [V] | [pricing](https://aistudio.google.com/docs/pricing), [speech-generation](https://aistudio.google.com/docs/speech-generation) |
| **ElevenLabs Free** | 10K chars (~10 min) on v4/v3/Multilingual v2, or 20K chars on Turbo. Voice Library voices can't be used via the API on free [V]. Commercial use/attribution is not stated [U] (historically non-commercial with attribution). | v3 covers "70+ languages"; VI not confirmed on the page [U] | [pricing](https://elevenlabs.io/pricing/api) |
| **Groq Orpheus** | `canopylabs/orpheus-v1-english` and an Arabic variant; 10 RPM / 100 RPD / 3.6K TPD [V]. PlayAI is gone [V]. | **No** (EN/AR only) | [models](https://console.groq.com/docs/models) |
| **Cloudflare MeloTTS / Aura** | MeloTTS costs 18.63 neurons/min (~500 min/day free); Aura-1 costs 1,363.64 neurons per 1K chars (~7K chars/day) [V]. Aura-2 is en/es only [V]. | MeloTTS: the CF page only shows `en`/`fr` examples. Upstream supports EN/ES/FR/ZH/JA/KO, **not VI** [J/U] | [CF pricing](https://developers.cloudflare.com/workers-ai/platform/pricing/), [MeloTTS](https://developers.cloudflare.com/workers-ai/models/melotts/) |
| **Kokoro-82M (kokoro-js)** | $0, runs in the browser. q8 ONNX is 92 MB, fp16 163 MB, fp32 326 MB. Apache-2.0 [V]. | **No**: the 28 voices are all US/UK English [V] | [HF model](https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX) |
| **MMS-TTS-vie in browser** (`Xenova/mms-tts-vie`) | $0. ONNX is 114 MB (fp32) / 58 MB (fp16) [3P/HF]. | **Yes**, but **CC-BY-NC-4.0** and robotic quality [3P] | [facebook/mms-tts-vie](https://huggingface.co/facebook/mms-tts-vie) |
| **VieNeu-TTS** (self-host) | 0.3B and 0.5B models in PyTorch and **GGUF Q4/Q8 for CPU**, voice cloning from 3–5 s of reference audio. 0.5B is Apache-2.0; 0.3B is CC-BY-NC [3P/PyPI]. | **Yes**, a native VI model | [HF](https://huggingface.co/pnnbao-ump/vieneu-tts), [PyPI](https://pypi.org/project/vieneu/1.1.2/) |
| **Browser `speechSynthesis`** | Free and offline | Depends on OS voices: Windows/Android usually have a VI voice [J] | — |

### 1.4 Vision (image understanding)

- **Gemini Flash / Flash-Lite / Gemma 4 (free tier)** take image input. The free RPD limits above apply [V pricing, 3P limits].
- **Groq:** no vision models listed any more [V].
- **Cloudflare:** Llama 4 Scout, Mistral Small 3.1, qwen3.8-27b, Moondream 3.1 and others. A request with about 1.5K input and 300 output tokens costs about 60 neurons, so **~160 requests/day** fit in the free 10k [V prices + arithmetic].
- **OpenRouter free VLMs:** Gemma 4 31B/26B and Nemotron VL. 50 RPD without the $10 top-up [V].
- **In-browser** (Florence-2, SmolVLM, Moondream via transformers.js v4): viable on desktop WebGPU and a strong signal for the CV [J]. Transformers.js v4 shipped on 2026-02-09 with a new C++ WebGPU runtime (about 200 architectures, models above 8B supported, offline WASM cache) [V]. Release notes add Safari 26+ WebGPU support in v4.3 [3P].

### 1.5 Image generation / editing

| Option | Free terms | Source |
|---|---|---|
| **Gemini image models** (Nano Banana 3 / 2.1, 3.1 Flash Image, 2.5 Flash Image, 3 Pro Image) | **Not available on the free tier.** Nano Banana 3 shows "Not supported" for free RPM/RPD [V]. A forum answer says Imagen also needs billing [3P]. | [pricing](https://aistudio.google.com/docs/pricing), [rate limits](https://aistudio.google.com/docs/rate-limits), [forum](https://discuss.ai.google.dev/t/free-tier-api-image-generation/177423) |
| **Cloudflare FLUX.1-schnell** | 4.80 neurons per 512² tile plus 9.60 per step. A 1024², 4-step image is about 58 neurons (~$0.0006), so **~170 images/day free** [V prices + my arithmetic]. Also flux-2-klein-4b/9b, flux-2-dev, SDXL-lightning and SD-1.5 inpainting (useful for editing) [V]. | [pricing](https://developers.cloudflare.com/workers-ai/platform/pricing/), [models](https://developers.cloudflare.com/workers-ai/models/) |
| **Hugging Face Inference Providers** | **Free users now get $0 monthly credits** (this used to be $0.10). PRO gets $2 [V]. | [HF pricing](https://huggingface.co/docs/inference-providers/pricing) |
| **HF ZeroGPU Spaces** | Free accounts (older than 30 days, verified email) can host **2 ZeroGPU Spaces**. Visitor quota is 2 min/day anonymous and 5 min/day for free accounts, on half an RTX Pro 6000 (48 GB). Gradio only [V]. Good for a self-hosted showcase but not an always-on API [J]. | [ZeroGPU docs](https://huggingface.co/docs/hub/spaces-zerogpu) |
| **Pollinations** | Anonymous access is about 1 request per 5–15 s, with possible watermarks and a credit ("Pollen") system. No official docs found [3P/U]. Not recommended as primary. | [3P](https://fmhynotes.pages.dev/pollinations-limits) |
| **Together FLUX.1-schnell-Free** | Launched in 2024 as a 3-month promotion; current status unclear [U] | [Together](https://together.ai/models/flux-1-schnell) |
| **fal / Replicate** | Small trial credits; not verified [U] | — |

### 1.6 Realtime voice-to-voice

- **Gemini 4 Live / 3.8 Live / 3.1 Flash Live Preview / 2.5 Flash Native Audio:** "Input and output free" on the free tier [V]. Gemini 4 Live allows **65K TPM** free; RPM/RPD are "not set" [V].
  - Input is 16 kHz PCM and output 24 kHz PCM. Video input is JPEG frames at up to 1 FPS. It supports 70 languages [V].
  - Browser-direct connection with **ephemeral tokens** works only on `v1beta`. Defaults: `new_session_expire_time` 1 min, `expire_time` 30 min, `uses: 1`. You can lock the config and system prompt server-side [V].
  - Connections reset about every 10 minutes and need session resumption [V].
  - Free-tier concurrency is undocumented [U]. Audio-only sessions are capped at 15 min and audio+video at 2 min (Firebase docs, possibly older) [3P].
  - Sources: [ephemeral tokens](https://aistudio.google.com/docs/live-api/ephemeral-tokens), [Live API](https://aistudio.google.com/docs/live-api.md.txt), [Firebase limits](https://firebase.google.com/docs/ai-logic/live-api/limits-and-specs)
- **Gemini 4 Live Translate:** free, **20K TPM** [V]. Supports **vi and ja** [V]. Audio input only. Sessions run up to 60 min, close after 120 s of inactivity, and work with ephemeral tokens [V]. Source: [live-translate](https://aistudio.google.com/docs/live-api/live-translate.md.txt).
- **OpenAI Realtime:** audio costs about $32 per M input tokens and $64 per M output [3P snippets of the official page]. No free tier, so it doesn't fit this budget.
- **LiveKit Cloud Build (free):** 1,000 agent-session minutes, 5 concurrent agent sessions, 1 deployed agent, 5,000 WebRTC participant minutes, 50 GB bandwidth and $2.50 of inference credits. Cold-start prevention is not included [V]. Source: [pricing](https://livekit.com/pricing).
- **Pipecat:** OSS, but you must host the Python agent somewhere, so it doesn't fit Vercel-only hosting [J].
- **From Vercel:** Vercel Functions **now support WebSockets on all plans**, including Next.js via `upgradeWebSocket()` from `@vercel/functions` ≥3.10. Connections close at the function max duration, which is **300 s on Hobby**, and they bill as function time [V] ([docs](https://vercel.com/docs/functions/websockets)). **[J] Don't proxy audio through Vercel.** Have the browser connect straight to Gemini Live with an ephemeral token minted by a short, rate-limited Vercel route. That costs zero Vercel compute during the call and avoids the 5-minute cap.

### 1.7 Video understanding (optional)

- Gemini samples at 1 FPS, about 100 tokens/s at low resolution. A 1M context fits roughly 3 h of video [V].
- The Files API accepts **2 GB per file on the free tier**. YouTube URLs work for public videos only, up to 8 h/day on free [V].
- The page contradicts itself on the inline limit (20 MB in the text vs 100 MB in the table) [V].
- Gemini Omni 1.2 Flash (video) has no free tier [V].
- Sources: [video docs](https://aistudio.google.com/docs/video-understanding), [pricing](https://aistudio.google.com/docs/pricing)

### 1.8 Terms and caveats that matter for a public demo

- **Gemini free tier = training data.** Disclose this in a privacy notice next to the mic and upload buttons [V pricing].
- **EEA/UK/CH:** the 2025 Gemini API Additional Terms say you may use **only Paid Services** when making API clients available to users there [V for the 2025 archive; current text U] ([terms archive](https://ai.google.dev/gemini-api/terms-archive/terms_09_25_25)). [J] Read `x-vercel-ip-country` and serve **replay mode** to those countries. Recruiters notice that kind of maturity.
- **Vietnam is on the Gemini API available-regions list** [3P/partial], though some VN-hosted VPSs got "location not supported" errors [3P] ([forum](https://discuss.ai.google.dev/t/issue-accessing-gemini-api-from-vietnam-based-vps/77810)). Server calls from Vercel `iad1` are unaffected. Live API calls go from the user's browser, so test them from VN.

---

## 2. Vercel Hobby (Dec 2026) and AI SDK

| Limit | Value | Source |
|---|---|---|
| Function max duration (Fluid) | **300 s default and max** | [limits](https://vercel.com/docs/limits), [functions limits](https://vercel.com/docs/functions/limitations) |
| Memory/CPU | 2 GB / 1 vCPU (default and max) | same |
| Request body | **4.5 MB**. 20 MiB is in beta but needs the 4 GB Performance tier (Pro only), so Hobby stays at 4.5 MB | [functions limits](https://vercel.com/docs/functions/limitations) |
| Response body | 4.5 MB, except **streamed** responses | same |
| Workaround for uploads | **Client uploads to Vercel Blob**: the function only issues a token. Client uploads incur no data-transfer charge | same, [Blob pricing](https://vercel.com/docs/vercel-blob/usage-and-pricing) |
| Bundle size | 250 MB, or "large functions" up to 5 GB (beta) | functions limits |
| Monthly allotments | 100 GB Fast Data Transfer, 10 GB Fast Origin Transfer, 1M function invocations, **4 Active CPU-hours**, **360 GB-hours provisioned memory**, 1M CDN requests, 5K image transformations, 50K Web Analytics events, 50K Workflow events | [Hobby plan](https://vercel.com/docs/plans/hobby) |
| What happens if exceeded | Vercel **can pause the Hobby team for 30 days**, and it **doesn't resume on its own** | [fair use](https://vercel.com/docs/limits/fair-use-guidelines) |
| Vercel Blob (Hobby) | 1 GB-month storage, 10K simple ops, 2K advanced ops, 10 GB transfer; locked for 30 days if exceeded | [Blob pricing](https://vercel.com/docs/vercel-blob/usage-and-pricing) |
| Edge Config → "Global Config" | 100K reads / 100 writes per month | [Hobby plan](https://vercel.com/docs/plans/hobby) |
| Deployments | 100/day, 1 concurrent build, 45 min max build, 2 build vCPU / 8 GB | [limits](https://vercel.com/docs/limits), [Hobby plan](https://vercel.com/docs/plans/hobby) |
| Cron | Listed as "100*" per project. Hobby frequency rules are on the cron usage page (historically once per day) [U] | [limits](https://vercel.com/docs/limits) |
| Runtime logs | 1 hour | [Hobby plan](https://vercel.com/docs/plans/hobby) |
| WAF | 3 custom rules, 10 IP blocks; DDoS mitigation and Attack Mode included | same |
| BotID | **Basic is free on all plans.** Deep Analysis is Pro only, at $1 per 1K calls | [BotID](https://vercel.com/docs/botid) |
| WebSockets | Available on all plans, capped at max duration | [WebSockets](https://vercel.com/docs/functions/websockets) |
| Instant Rollback | On Hobby, only to the **immediately previous** production deployment | [instant rollback](https://vercel.com/docs/instant-rollback) |
| Git | **Hobby can't connect repos owned by a GitHub organization**, so keep the repo under the personal account | [limits](https://vercel.com/docs/limits) |
| Commercial use | "Hobby teams are restricted to non-commercial personal use only" [3P quote of the fair-use page / ToS]. A portfolio demo is fine; adding payments is not [J] | [search summary of ToS](https://vercel.com/terms) |
| Active CPU | Waiting on I/O (model calls) **does not count** as Active CPU [V]. So: no server-side ffmpeg; transcode in the browser [J] | [functions limits](https://vercel.com/docs/functions/limitations) |

**AI SDK: the current major is v7** (7.0.0 on 2026-06-25; patch ~7.0.17x) [V changelog + 3P] ([AI SDK 7](https://vercel.com/blog/ai-sdk-7)). Migrate with `npx @ai-sdk/codemod v7`.

- `transcribe` is **stable now** (no `experimental_`), plus `streamTranscription` for live audio. Providers include Groq, Deepgram, AssemblyAI, ElevenLabs, Mistral, OpenAI, Fal, Google **Vertex** and more. **The Gemini API (AI Studio) provider is not in the transcription list**, so call Gemini Transcribe through `@google/genai`, or through `generateText` with an audio file part [V] ([transcription](https://ai-sdk.dev/docs/ai-sdk-core/transcription)).
- `generateSpeech` is **stable**, and the **Google** provider is listed for it. `experimental_streamSpeech` is experimental [V] ([speech](https://ai-sdk.dev/docs/ai-sdk-core/speech)).
- `generateImage` works with Google (Nano Banana models, paid), Fal, Together, Replicate, BFL and others. **Cloudflare isn't listed**, so call the Workers AI REST API directly. Image-output LLMs return `files` from `generateText` [V] ([image generation](https://ai-sdk.dev/docs/ai-sdk-core/image-generation)).
- AI SDK 7 also adds "Harnesses" (`HarnessAgent`) [V] ([intro](https://ai-sdk.dev/docs/introduction)). `useChat` with multimodal file parts is still the UI layer [J; not re-read for v7].

---

## 3. Kaggle self-hosting: still sensible? (opinion)

Facts:

- About 30 GPU-hours per week. The quota "floats" and is shown in account settings [3P].
- Sessions run 9–12 h. Sources conflict, and a Sept 2026 docs snapshot says 12 h for GPU [3P].
- Hardware is T4×2 or P100 [3P]. The docs page itself didn't render for me [U].
- Kaggle ToS on running public tunnels/servers: **not verified** [U]. Treat it as a grey zone.

My view [J]:

- **Don't make Kaggle the primary for an always-on demo.** At most ~4 h/day, cold starts of minutes, ngrok URL churn and ToS risk mean recruiters will hit a dead link. The student already showed this pattern in Én, so repeating it adds no new CV signal.
- **Do use Kaggle where it adds new signal:**
  1. **Offline eval runs.** Batch WER on L2-ARCTIC Vietnamese speakers with Whisper variants, and score-agreement runs, which would otherwise burn free API RPD.
  2. **Training or fine-tuning something small.** For example a pronunciation or fluency regressor on speechocean762 features, or a LoRA, exported to ONNX for the browser. "I trained this" is a strong signal.
  3. **Optional "self-hosted mode" toggle.** VieNeu-TTS GGUF (llama.cpp-style, which matches his prior skill) plus faster-whisper on T4, reachable via tunnel. The UI shows green when online and otherwise falls back.
- **The pattern he proposed is right:** hosted free API as primary → secondary free provider → Kaggle "self-hosted mode" (optional) → **recorded replay** (always works, $0).
- **What runs on a T4:** Whisper-large-v3-turbo with faster-whisper is fast, Kokoro and VieNeu easily, SDXL-Turbo OK, FLUX-schnell only quantized and slowly. Qwen3-Omni 30B-A3B needs about Q4 to fit in 2×T4 and is slow, so it's not demo-grade [J; not benchmarked].
- **Alternative showcase host:** an HF ZeroGPU Space (2 free Spaces, Gradio). It is more stable than Kaggle for a "see my self-hosted model" link, but has tiny visitor quotas [V].

---

## 4. In-browser / on-device ML (late 2026)

- **transformers.js v4** (Feb 2026): new C++ WebGPU runtime built with the ONNX Runtime team; about 200 architectures; runs in Node, Bun and Deno too; models above 8B; `env.useWasmCache` gives offline use; `ModelRegistry` reports download size and cache status [V] ([blog](https://huggingface.co/blog/transformersjs-v4)). v4.3 adds Safari 26+ WebGPU [3P].
- **WebGPU support** (web.dev, 2025-11-25) [V] ([web.dev](https://web.dev/blog/webgpu-supported-major-browsers)):
  - Chrome/Edge 113+ on Windows, macOS and ChromeOS. Android Chrome 121+ needs Android 12+ with Qualcomm/ARM GPUs. **Linux is in progress.**
  - Firefox 141+ on Windows, and 145+ on macOS Tahoe ARM64. **Linux, Android and Intel Mac are in progress.**
  - Safari 26 on macOS, iOS, iPadOS and visionOS.
  - I could not confirm whether the gaps closed during 2026 [U]. **Always ship a WASM or cloud fallback** [J].
- **WebLLM** is still at 0.2.8x and alive, but transformers.js v4 now covers most use cases [3P].
- **Download sizes to budget:**

  | Model | Size |
  |---|---|
  | Kokoro q8 | 92 MB [V] |
  | MMS-TTS-vie fp16 | 58 MB [3P] |
  | Moonshine tiny/base | tens of MB (exact size unknown) [U] |
  | Whisper-base q8 | ~80 MB [J] |
  | SmolVLM-256M / Florence-2-base | ~200–300 MB [J] |
  | Silero VAD | ~2 MB [J] |

- **CV value [J]:** high when it is *purposeful*. Good examples: VAD and mic metering in the browser so silence never reaches the API (saves quota); an offline/privacy mode; Kokoro or speechSynthesis as the zero-cost TTS fallback. It is weak when it is just a gimmick. It is a real way to make "zero server cost per user" true for some features.
- **MediaPipe** (face, hand and pose landmarks, selfie segmentation) is mature for real-time camera features [J; not re-verified for 2026].

---

## 5. GitHub Actions CI/CD for Next.js on Vercel (2026)

Facts:

- **Public repos: standard GitHub-hosted runners are free.** Larger runners are billed even for public repos [V] ([GitHub billing](https://docs.github.com/en/billing/concepts/product-billing/github-actions)).
- CodeQL default setup is free on public repos [V] ([CodeQL setup types](https://docs.github.com/en/code-security/concepts/code-scanning/setup-types)).
- **Vercel + Actions with `vercel pull` → `vercel build` → `vercel deploy --prebuilt [--prod]`** needs `VERCEL_TOKEN`, `VERCEL_ORG_ID` and `VERCEL_PROJECT_ID`, and `git.deploymentEnabled: false` to avoid double deploys. **No OIDC for the deploy token.** OIDC "Trusted Sources" exists for bypassing Deployment Protection [V] ([Vercel KB](https://vercel.com/kb/guide/how-can-i-use-github-actions-with-vercel)).
- **Deployment Checks** can import GitHub Actions results and hold production promotion until they pass. Hobby availability isn't stated [V/U] ([docs](https://vercel.com/docs/deployment-checks)).
- E2E against the preview uses the `deployment_status` event, `target_url`, and the `x-vercel-protection-bypass` header with the "Protection Bypass for Automation" secret stored as a GH secret [3P + Vercel KB] ([KB](https://vercel.com/kb/guide/how-can-i-run-end-to-end-tests-after-my-vercel-preview-deployment)).

**Recommendation [J]:** keep the **Vercel Git integration** for deploys. You get automatic PR preview URLs and comments for free. Gate with **branch protection** (required checks) plus Deployment Checks if Hobby has them. Mention `--prebuilt` in the README as the "deploy only after tests" alternative. Pipeline:

```
PR opened/updated (ci.yml, ubuntu-latest, Node LTS, pnpm cache)
 ├─ lint+format: Biome (one fast tool)  |  typecheck: tsc --noEmit
 ├─ unit: Vitest (route handlers with provider SDKs mocked; rate-limit + budget logic; audio utils)
 ├─ evals-offline: Vitest/promptfoo against RECORDED fixtures (VCR pattern) -> 0 API calls
 │    (schema validity, rubric parsing, regression on cached model outputs, snapshot of scores)
 ├─ build: next build (catches server/client boundary errors)
 └─ CodeQL (default setup) + dependency-review-action
Vercel posts preview URL ──> e2e.yml on deployment_status(success, Preview)
 ├─ Playwright (Chromium; fake mic via --use-fake-device-for-media-stream with a WAV fixture)
 │    runs app in DEMO/REPLAY mode via header/cookie so no live quota is used
 ├─ @axe-core/playwright a11y assertions (0 serious/critical)
 └─ Lighthouse CI (perf/a11y budgets; comment scores on PR)
main merge -> Vercel production deploy -> smoke e2e on prod (1 test, live mode, 1 call)
nightly (schedule) + workflow_dispatch:
 └─ evals-live: 30-60 item golden set against real providers, hard budget cap, SEPARATE
    Google project/key so CI never eats demo quota; results JSON committed to /evals + rendered page
Dependabot (npm + github-actions, weekly, grouped) or Renovate; release-please optional
Rollback: Vercel Instant Rollback (Hobby: previous deploy only) or `vercel promote <url>`;
          feature flag "DEMO_ONLY=true" env as kill switch
```

Notes:

- On promptfoo: OpenAI announced its acquisition on 2026-03-09 and pledged to keep it open source [V announcement] ([OpenAI](https://openai.com/index/openai-to-acquire-promptfoo/)). [J] A **plain Vitest golden-set harness** is enough, and it is more legible to interviewers. Evalite was not verified for 2026 [U].
- Scheduled workflows in public repos are auto-disabled after about 60 days without repo activity [J; GitHub behaviour, not re-verified].

---

## 6. CV value: what AI-engineer hiring managers look for

Evidence:

- **Louis Bouchard, "What I look for when hiring AI engineers"** (Mar 2026, updated Aug 2026) [V] ([post](https://www.louisbouchard.ai/what-i-look-for-when-hiring-ai-engineers/)):
  - "Evals are the unit tests of AI engineering."
  - He wants "One polished project with evaluation, deployment, monitoring, and an honest README."
  - Expectations: a verified test set, **at least two approaches compared**, quality **and cost** numbers, error analysis, and the ability to justify model and architecture choices.
  - Red flags: no baseline, imprecise claims, broken repos. "Clone each public project into a fresh environment and follow your own README."
- Blog consensus: an eval directory with a results table is the top differentiator. Deployed beats notebook. Avoid generic chatbots [3P, varying quality] ([DataTalks wiki](https://datatalks.club/wiki/ai-engineering-portfolio-projects), [dev.to](https://dev.to/rishi_kora/what-ai-hiring-managers-actually-evaluate-the-2026-rubric-2d5k)). The circulating "#1 signal in surveys" stat is unsourced, so ignore it.
- HN "Who is hiring" 2026 posts ask for portfolio links, and some junior roles want "AI-native" engineers [3P].

Checklist for this project [J]:

1. **Evals page** in the app (`/evals`): WER by model on VN-accented English; score agreement (QWK/Pearson) against human labels; grounding hallucination rate; p50/p95 latency; $/attempt at list price even when using a free tier.
2. **Comparison of at least two approaches:** Gemini Transcribe vs Groq Whisper vs in-browser Whisper; cascaded vs Live.
3. **Observability:** Langfuse traces linked from each result ("view trace", like Én's public trace viewer but per modality). Langfuse Hobby: 50K units/month, 30-day retention, 2 users, LLM-as-judge and datasets included, no card [V] ([pricing](https://langfuse.com/pricing)).
4. **Cost and abuse engineering, visible in the UI:** "today's budget: 63/150 attempts left" and a graceful **demo/replay mode**.
5. **Accessibility:** keyboard-only recording, live captions, `aria-live` transcript, reduced motion, axe in CI. Rare in AI demos, so it gets noticed.
6. **README:** a 30-s GIF, an architecture diagram, an eval table, a "failure modes" section, and "Run locally in 3 commands" (tested from a fresh clone).

---

## 7. Project ideas

Scores out of 10: T = trend, CV = CV value, F = feasibility on free tiers, $ = cost safety.

### A. Speaking coach for Vietnamese learners ("Nói chuẩn"), recommended

- **Pitch:** a TOEIC/IELTS speaking practice app that hears you, sees the picture you're describing, grades you with quoted evidence, explains feedback in Vietnamese, and lets you rehearse with a live AI examiner.
- **Modalities:** mic STT with word timings, image (generated prompt pictures plus vision grounding), LLM rubric grading (structured output), TTS model answers (EN, plus VI explanations), realtime voice (Live), in-browser VAD/metering and an optional offline STT.
- **Flow:**
  1. Pick a task: Read-aloud / Describe-a-picture / IELTS Part 2 cue card.
  2. Record 45–120 s. VAD trims silence in the browser.
  3. The transcript appears with a word heatmap (fillers, long pauses, WPM, low-confidence words) synced to playback.
  4. Rubric feedback: each criterion has a band, a quoted span from your answer and a VI explanation. Picture tasks get a grounding check: "you said two dogs; the image shows one cat".
  5. Hear a model answer (TTS) and shadow it, or switch to **Examiner mode** (Gemini Live, interruptible).
- **Architecture:**
  - Next.js 15/16 on Vercel Hobby. Audio is Opus/webm encoded in the browser (2 min is about 1 MB, under 4.5 MB; anything longer goes via a Blob client upload).
  - `/api/transcribe` → Gemini Transcribe 1 (300 RPD), falling back to Groq Whisper-turbo (~480 min/day), then CF Whisper (~214 min/day).
  - `/api/grade` → Gemini Flash-Lite (~500 RPD), falling back to Gemma 4 / OpenRouter Gemma 4 free. Zod schema with retries.
  - The picture bank is pre-generated by a **GitHub Actions nightly job** calling CF FLUX-schnell (about 20 images/night), stored in Blob along with vision-extracted "ground-truth object lists". The live path never calls image generation, so it is cost-safe.
  - `/api/tts` → Gemini 3.8 Flash TTS, cached by hash in Blob. Falls back to Kokoro (EN) / speechSynthesis (VI).
  - `/api/live-token` mints a 1-use ephemeral token with locked config and a short TTL. The browser connects to Gemini 4 Live directly.
  - Upstash Redis (key prefix inside the existing DB) holds rate limits, the daily budget, anonymous attempt history (TTL 30 d) and share links. Langfuse handles traces.
- **Wow:** live examiner mode, plus a transcript you can click to replay any word, plus picture-grounded feedback.
- **Evals:**
  - STT WER on **L2-ARCTIC Vietnamese speakers** (4 speakers, CC BY-NC) [V] ([L2-ARCTIC](https://psi.engr.tamu.edu/l2-arctic-corpus/)), plus 20–30 self-recorded clips.
  - Fluency/accuracy score agreement against **speechocean762** human scores (5,000 utterances, 5 expert raters, CC BY 4.0) [V] ([OpenSLR](https://www.openslr.org/101)).
  - Grading consistency: the same answer graded 5 times, measuring variance.
  - Grounding false-claim rate.
- **Main risk:** scoring validity. LLM band scores drift and run generous, and true pronunciation assessment needs phoneme-level models. Mitigate by calling it "practice feedback, not an official band", showing the agreement numbers honestly, and optionally training a tiny regressor on Kaggle. Other risks: the category is crowded (ELSA, Speak, Duolingo); Gemini free-tier data use; EEA gating.
- **Build time:** 6–8 weeks solo (MVP of cascaded record → feedback in 3 weeks; Live mode +1 week; evals/CI/polish +2–3).
- **Scores:** T 8 · CV 9 · F 8 · $ 8

### B. Realtime VI↔EN↔JA meeting interpreter + bilingual minutes, runner-up

- **Pitch:** speak Vietnamese, your Japanese or English client hears their language in under a second, and you get bilingual minutes with action items and whiteboard photos at the end.
- **Modalities:** realtime S2S translation, STT with diarization, LLM summarization, vision (whiteboard/slide photo → text), TTS readback.
- **Flow:**
  1. Create a room and pick a language pair.
  2. Each side speaks. The listener hears the translation with live bilingual captions.
  3. Snap a whiteboard photo.
  4. End the meeting to get minutes and action items in both languages.
  5. Share the link.
- **Architecture:** browser ↔ **Gemini 4 Live Translate** (vi/ja supported, free 20K TPM, 60-min sessions) via ephemeral token. The recording goes to a Blob client upload → Gemini Transcribe 1 (diarization ≤8 speakers / ≤15 min) → Flash-Lite minutes. Redis holds rooms and share links.
- **Wow:** live interpretation in the browser on a $0 stack, aimed at FPT's Japan-facing work.
- **Evals:** chrF/COMET on FLORES-200 vie↔eng/jpn (TTS-synthesized source audio plus a few real recordings), glossary term accuracy, latency to first translated audio.
- **Risks:**
  - One preview-class model with no free fallback.
  - 20K TPM may support only one or two concurrent sessions [J].
  - A recruiter needs two people to feel the demo, so a recorded replay is mandatory.
  - Meeting privacy, and the Gemini free tier uses the data.
- **Build time:** 5–7 weeks.
- **Scores:** T 9 · CV 8 · F 7 · $ 6

### C. "Mắt": visual assistant for low-vision users (VI/EN)

- **Pitch:** a phone PWA. Point the camera to hear what's there, have text read aloud, or recognize VND banknotes, with an offline mode.
- **Modalities:** vision (cloud plus in-browser SmolVLM/Florence-2), OCR, TTS (Gemini VI / speechSynthesis), voice questions, realtime (Live video at 1 FPS).
- **Flow:** open → tap or say "what's in front of me" → spoken description → follow-up question by voice → "read this" for OCR.
- **Wow:** a banknote classifier trained on Kaggle and running on-device; works offline.
- **Evals:** classifier accuracy, caption hallucination rate, latency, a WCAG audit.
- **Risks:** safety (must not be used for navigation or medication decisions), hard to test with real users, uneven mobile WebGPU.
- **Build time:** 6–8 weeks.
- **Scores:** T 7 · CV 9 · F 6 · $ 9

### D. Lecture-to-podcast study companion (VI-first)

- **Pitch:** upload a lecture recording and slide photos to get a transcript, notes, flashcards, a quiz and a 2-host Vietnamese audio recap.
- **Modalities:** long-audio STT, vision OCR, LLM, **2-speaker TTS** (Gemini supports 2 speakers in one request [V]).
- **Wow:** a NotebookLM-style audio overview in Vietnamese.
- **Evals:** VI WER, summary faithfulness (LLM-judge plus human spot checks).
- **Risks:** overlaps project 1 (document Q&A/RAG feel), long-audio jobs against the 300 s function limit (needs Workflows or chunking), a crowded "NotebookLM clone" space, Flash's 20 RPD.
- **Build time:** 5–6 weeks.
- **Scores:** T 7 · CV 7 · F 7 · $ 7

### E. Product-photo studio for small online sellers (Shopee/TikTok Shop)

- **Pitch:** turn a phone photo of a product into studio shots plus a Vietnamese listing and voice-over.
- **Modalities:** in-browser background removal, FLUX background generation or inpainting (CF), vision → copy, TTS, in-browser 9:16 video assembly (WebCodecs).
- **Wow:** a finished TikTok-style clip in a minute.
- **Risks:** abuse and NSFW image generation (needs moderation); generative edits can alter the product, so composite the original cutout; image generation is the scarcest free quota (~170/day); the commercial framing clashes with Hobby's non-commercial terms.
- **Build time:** 5–7 weeks.
- **Scores:** T 8 · CV 7 · F 7 · $ 6

**Recommendation:** **A**, with B's Live API skills reused in A's Examiner mode. A uses every modality for a reason, has public human-labelled eval data, works solo in 60 s, degrades gracefully to replay, and is relevant to Vietnam without being a travel/agent rerun. **Runner-up: B**, if he wants maximum wow and is willing to accept vendor fragility.

---

## 8. Abuse and cost safety for a public free-tier demo

1. **Gate every paid-ish route** (`/api/transcribe`, `/grade`, `/tts`, `/live-token`) with **Vercel BotID Basic** (free on Hobby) [V], then **Upstash Ratelimit** per IP with a sliding window of e.g. 5 attempts per 10 min and 20 per day. Use the AI SDK rate-limit guide pattern [3P] ([AI SDK guide](https://ai-sdk.dev/v5/docs/advanced/rate-limiting)). Turnstile is an alternative (free, up to 20 widgets) [3P] ([plans](https://developers.cloudflare.com/turnstile/plans)).
2. **Global daily budget:** a Redis counter keyed `budget:YYYY-MM-DD` (Pacific-time day for Gemini) per provider. Check it before the call, `INCR` after. Set it **below** the provider RPD (e.g. 250 of 300 for Transcribe). When it hits the cap, switch to the next provider, then to **replay mode** with cached sample responses and a friendly banner. Upstash free gives 500K commands/month, 250 MB and **one database** [V] ([pricing](https://upstash.com/pricing/redis)). Each attempt costs about 4–6 commands, so that's fine.
3. **Ephemeral Live tokens:** `uses: 1`, `new_session_expire_time` of 1 min, a short `expire_time` (e.g. 10 min), locked config and system prompt [V]. One token per BotID-verified, rate-limited user. Cap session length client-side and server-side.
4. **Upload validation:** check MIME **and** magic bytes. Limits: audio ≤2 min / ≤5 MB; images ≤4 MB, re-encoded and EXIF-stripped in the browser. The Blob client-upload token must enforce `allowedContentTypes`, a max size and a random pathname. Set TTLs on Blobs to stay under 1 GB [V Blob TTL ops].
5. **Prompt injection via images or audio:** treat transcripts and image text as **data**, delimited inside the prompt. Use structured output (Zod) so the model can't emit actions; there are no tools with side effects. Use a separate "grounding" call that only lists objects. Optionally run Llama Prompt Guard 2 on Groq (free table: 30 RPM / 14.4K RPD [V]) on OCR'd text and transcripts.
6. **Content moderation:** image generation runs only in the nightly job (no user prompts on the live path), which eliminates the main abuse vector. Free-text input is limited to the answer being graded.
7. **Hobby pause protection:** keep functions short (all I/O-bound) and do no server-side media processing, because 4 Active CPU-hours/month is the tight one. Add a `DEMO_ONLY` env kill switch, and use WAF Attack Mode if attacked [V].
8. **Legal/ethics:** a privacy notice (Gemini free tier trains on data), no storage of raw audio beyond 30 days, an EEA/UK/CH geo-gate to replay, and a "not an official score" disclaimer.

---

## 9. Not verified / open questions

- Exact free RPD for Gemini 3.8 Flash, Flash-Lite, Gemma 4, TTS and Live concurrency. **Check AI Studio's rate-limit page on day 1.**
- Whether the Groq rate-limit table is Free or Developer.
- The current AI Gateway free credit amount.
- Whether Deployment Checks are available on Hobby.
- Hobby cron frequency.
- Kaggle current quota/session numbers and its ToS on tunnels.
- ElevenLabs free commercial and attribution terms; VI support in ElevenLabs and Deepgram.
- Current text of the Gemini EEA "paid-only" clause.
- Whether the WebGPU Linux/Firefox-Android gaps closed in 2026.
- Evalite status.
- Note: many model names here (Gemini 4, 3.8 Flash, qwen3.8) postdate my training. I report them exactly as the pages state.

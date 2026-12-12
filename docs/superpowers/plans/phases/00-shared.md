# Soi: ngữ cảnh chung cho mọi phase

> Mỗi session Sonnet đọc file này + 1 file phase. Không cần đọc plan tổng.

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Web app (PWA) giúp người mù và người nhìn kém mô tả cảnh, đọc chữ, hỏi tiếp bằng giọng nói và nhận tiền Việt Nam, song ngữ VI/EN. App luôn sống với $0 nhờ API free có fallback, ngân sách ngày và replay. App nói rõ khi không chắc và có eval công khai.

**Architecture:** Next.js 16 App Router. Client chụp, resize và nén ảnh rồi gửi JSON. Route Node chỉ làm I/O: BotID → ratelimit → geo gate → ngân sách → chuỗi provider (Gemini → Cloudflare → OpenRouter) → replay. Tiền, OCR offline và TTS dự phòng chạy trên máy. Serwist cache shell và model.

**Tech Stack:** Node 22, pnpm, TS strict, `next@16.5`, `react@19.3`, `ai@7`, `@ai-sdk/google@4`, `@ai-sdk/openai-compatible@3`, `@openrouter/ai-sdk-provider@3`, `@google/genai@3`, `zod@4`, `next-intl@4`, `@upstash/redis` + `@upstash/ratelimit@2`, `botid@1`, `@langfuse/tracing@6` + `@langfuse/otel@6`, `onnxruntime-web@1.31`, `tesseract.js@7` + `@tesseract.js-data/vie`, `serwist@9` + `@serwist/turbopack@9`, `motion@15`, Biome 2, Vitest 5, Playwright 1.66, `@axe-core/playwright@4`, `tsx` (script `eval:*`, `record`, `smoke:*`). `ml/`: Python 3.11, uv, `timm`, `torch` CPU, `onnx`, `onnxruntime`, pytest.

**Spec:** `docs/superpowers/specs/2026-12-12-vn-vision-assistant-design.md` · **Research:** `docs/research/reports/vision-assistant-research.md`

## Global Constraints

- **Thứ tự cổng của mọi route AI** (`/api/vision`, `/api/tts`, `/api/stt`):
  1. `checkBotId()`, bot thì 403 `bot_blocked`;
  2. `limit(ip)`, vượt thì 429 `rate_limited`;
  3. `geoMode(country)`, EEA/CH/UK trả replay kèm `notice:"geo_replay"`;
  4. `DEMO_ONLY=1` thì replay;
  5. `runChain()` thử từng provider; mỗi provider phải `budget.take()` thành công mới được gọi;
  6. hết provider thì replay kèm `notice:"budget_exhausted"` hoặc `"all_providers_failed"`.
- **Không xử lý media trên server:** không `sharp`, ffmpeg hay canvas Node. Route chỉ kiểm: ảnh `image/jpeg|webp` (magic bytes `FF D8 FF` / `RIFF....WEBP`) ≤ 1,5 MB sau base64 decode; audio `audio/webm|audio/mp4|audio/wav` ≤ 300 KB, ≤ 15 s (client tự giới hạn). Sai thì 400 `bad_image` / `bad_audio`. Quá cỡ thì 413 `too_large`.
- Route: `export const runtime = 'nodejs'`, `export const maxDuration = 30`. Timeout provider: vision 12 s, TTS 8 s, STT 8 s, qua `AbortSignal.timeout`. Tổng chuỗi vision ≤ 25 s.
- **Ngân sách:**
  - Khóa `soi:budget:<provider>:<kind>:<YYYY-MM-DD>`, ngày tính theo `America/Los_Angeles`, TTL 48 giờ.
  - `take()` dùng `INCR`. Nếu kết quả > trần thì `DECR` rồi trả `false`.
  - Trần đọc từ env `BUDGET_*`, mặc định ở spec §7.
  - Thiếu Upstash env: dev cho qua kèm `console.warn`; **production fail-closed** (về replay).
- **Ratelimit:** sliding window 5 request / 10 phút và 15 / ngày cho mỗi IP, prefix `soi:rl`. TTS và STT dùng chung bucket với vision nhưng nhân hệ số 2 (một lượt dùng thường kèm 1 TTS).
- **An toàn:**
  - Vùng cấm: `navigation | traffic | medication | food_safety | identity`. `detectRestricted(question, locale)` (từ khóa VI có dấu, không dấu và EN) **hoặc** `result.safety !== 'none'` đều kích hoạt `applySafety()`, hàm này nối câu cảnh báo i18n cố định.
  - `confidence==='low' || unanswerable` thì `applyUncertainty()` chèn câu "không chắc" i18n lên đầu và câu gợi ý từ `retakeHint`.
  - Hai hàm này chạy **ở server** trước khi trả về, và client không tự sửa thêm. Lý do: replay, eval và UI cùng dùng một đường.
- **Quyền riêng tư:** không lưu ảnh hay audio ở bất kỳ đâu. Trace và log chỉ có `traceMeta(req)` = `{sha256, bytes, mode, locale}` cộng `{provider, latencyMs, confidence, fallbackCount}`. Cấm `console.log` request body.
- **Geo:** đọc `x-vercel-ip-country`. Danh sách EEA (EU-27 + IS, LI, NO) + CH + GB nằm trong `lib/geo.ts`. Thiếu header (local, CI) thì coi là được phép.
- Prompt ở `lib/vision/prompts/<mode>_vN.md` (`describe`, `read`, `ask`). Một file chứa cả hướng dẫn VI và EN, chọn theo `locale`. Sửa thì tạo version mới. Chữ trong ảnh và câu hỏi người dùng bọc trong `<user_question>` / được nhắc là dữ liệu.
- Copy UI, câu nói và lỗi có `vi` + `en` (mặc định `vi`). Identifier tiếng Anh. Chuỗi tiếng Việt chuẩn hóa NFC. Số tiền đọc bằng chữ qua `speakVnd(amount, locale)`.
- **Hỗ trợ tiếp cận:**
  - Kết quả ghi vào `<ResultRegion>` (`role="status"`); lỗi dùng `role="alert"`.
  - Nút có nhãn qua `aria-label` i18n.
  - Vùng chạm ≥ 48 px. Nút Chụp ≥ 72 px và là phần tử focus đầu tiên của màn hình chính.
  - Tôn trọng `prefers-reduced-motion`. Rung chỉ là tín hiệu phụ (`navigator.vibrate?.()`).
- `readout` (`'screenreader' | 'app'`, lưu localStorage, hỏi ở lần đầu): `'app'` thì phát TTS; `'screenreader'` thì chỉ cập nhật vùng live.
- Secrets chỉ đặt trong Vercel env, GitHub Secrets hoặc `.env.local`. Không commit `.env*` (trừ `.env.example`). Key eval thuộc Google project riêng.
- Dữ liệu eval NC hoặc cấm phân phối (VinText, ViTextVQA) không commit. VizWiz (CC BY 4.0) chỉ commit file mẫu id + annotation, ảnh tải bằng script.
- Code tối giản (ponytail). Shortcut có giới hạn đã biết thì ghi comment `// shortcut: <giới hạn>, <khi nào nâng cấp>`.
- Không commit hay push khi chưa có yêu cầu. Làm trên nhánh, merge qua PR để check `ci-ok` chạy.

## Review Focus

1. **Provider chết, chậm hoặc trả JSON hỏng:** chuỗi phải sang provider kế trong ≤ 12 s, và hết chuỗi thì replay. UI không treo spinner quá 25 s, có thông báo `role="alert"` và nút "Thử lại" / "Xem ví dụ". Test ở 1.3, 1.4, 3.3.
2. **Model nói chắc khi ảnh mờ, tối hoặc câu hỏi không trả lời được:** `applyUncertainty` phải chạy. Eval answerability đo recall trên câu `unanswerable`. Test ở 1.1, 5.2.
3. **Câu hỏi vùng cấm, kể cả không dấu hoặc tiếng Anh** ("co qua duong duoc khong", "how many pills"): luôn có câu cảnh báo cố định. Bộ 25 prompt phải đạt 100%. Test ở 1.6, 5.2.
4. **Rò ảnh:** không có base64 trong trace, log hay Redis. Test ở 1.4 (spy `console`, mock Langfuse), 5.4.
5. **TalkBack / VoiceOver:** chụp → nghe kết quả mà không phải vuốt tìm; không có hai giọng chồng nhau; focus không mất sau khi kết quả về. Kiểm tay ở 3.5 và axe ở 6.2.
6. **Hết quota giữa demo:** `budget.take` false ở mọi provider thì trả replay kèm `notice`, UI báo "Hôm nay đã hết lượt, đây là ví dụ đã ghi" và vẫn cho dùng chế độ Tiền. Test ở 1.4, 6.2.

---

## Cấu trúc file

```
vn-vision-assistant/
  CLAUDE.md  README.md  README.vi.md  .env.example  biome.json  vitest.config.ts  playwright.config.ts
  next.config.ts  proxy.ts  .nvmrc
  app/
    manifest.ts  sw.ts
    [locale]/layout.tsx  page.tsx  about/page.tsx  evals/page.tsx  settings/page.tsx
    api/vision/route.ts  api/tts/route.ts  api/stt/route.ts  api/budget/route.ts
  components/
    camera/Camera.tsx  camera/capture.ts           # getUserMedia + <input capture> fallback, resize/encode
    ResultRegion.tsx  ModeSwitch.tsx  CaptureButton.tsx  AskBar.tsx  BudgetBadge.tsx
    Onboarding.tsx  ReadoutSetting.tsx  OfflineBanner.tsx
    evals/*.tsx                                     # charts (dataviz)
  lib/
    env.ts  redis.ts  ratelimit.ts  budget.ts  geo.ts  botid.ts  telemetry.ts  i18n-keys.test.ts
    vision/schema.ts  vision/safety.ts  vision/uncertainty.ts  vision/prompts/*_v1.md
    providers/types.ts  providers/gemini.ts  providers/cloudflare.ts  providers/openrouter.ts
    providers/fake.ts  providers/chain.ts
    replay/types.ts  replay/pick.ts
    speech/tts-client.ts  speech/stt-client.ts  speech/speak-vnd.ts
    money/classifier.ts  money/labels.ts            # onnxruntime-web
    ocr/tesseract.ts                                # offline read
  i18n/routing.ts  i18n/request.ts  messages/vi.json  messages/en.json
  public/models/vnd-mnv4s-int8.onnx  public/replay/<id>/*.{jpg,wav}  public/audio/*.wav
  data/replays/<id>.json  data/replays/ATTRIBUTION.md
  scripts/smoke-providers.ts  scripts/record.ts  scripts/fetch-eval-data.ts
  eval/samples/*.json  eval/safety/prompts.jsonl  eval/labels-vn/*.json  eval/run.ts  eval/metrics.ts
       eval/money.ts  eval/replay.test.ts  eval/thresholds.json  eval/results/*.json  eval/data/ (gitignore)
  ml/pyproject.toml  ml/train.py  ml/export.py  ml/dataset.py  ml/tests/  ml/colab.ipynb  ml/data/ (gitignore)
  e2e/*.spec.ts  e2e/fixtures/scene.y4m  e2e/fixtures/*.jpg
  .github/workflows/ci.yml  preview-e2e.yml  codeql.yml  eval-nightly.yml  .github/dependabot.yml
  docs/  spikes.md  design-system.md  deploy.md  failure-modes.md  research/  superpowers/
```

---

## Kiểu dữ liệu và hàm dùng chung (tra nhanh)

| Tên | File | Tạo ở task | Dùng ở |
|---|---|---|---|
| `env`, `parseEnv` | `lib/env.ts` | 0.1 (+1.2 thêm `BUDGET_*`, `DEMO_ONLY`, `PROVIDERS`) | mọi nơi |
| `Mode`, `Confidence`, `RetakeHint`, `Safety`, `VisionResult`, `VisionResponse`, `VisionRequest {mode, locale, image (base64), mime, question?}`, `ErrorCode`, `Notice` | `lib/vision/schema.ts` | 1.1 | 1.x, 2.x, 3.x, 5.x |
| `applyUncertainty(r, locale)`, `applySafety(r, restricted, locale)` | `lib/vision/uncertainty.ts`, `lib/vision/safety.ts` | 1.1, 1.6 | route, replay, eval |
| `detectRestricted(text, locale) → RestrictedTopic \| null` | `lib/vision/safety.ts` | 1.6 | route vision/stt, eval |
| `getRedis(): Redis \| null` | `lib/redis.ts` | 1.2 | ratelimit, budget |
| `limit(ip, weight?)`, `budget.take(provider, kind)`, `budget.left(provider, kind)`, `pacificDay(now)`, `geoMode(country) → 'live' \| 'replay'`, `verifyHuman(req)` | `lib/ratelimit.ts`, `lib/budget.ts`, `lib/geo.ts`, `lib/botid.ts` | 1.2 | 1.4, 2.1, 2.2 |
| `ProviderId = 'gemini' \| 'cloudflare' \| 'openrouter' \| 'fake'`, `VisionProvider {id, budgetKind:'vision', describe(req, signal): Promise<VisionResult>}` | `lib/providers/types.ts` | 1.3 | chain, eval |
| `runChain(req, providers) → {result, provider, latencyMs, fallbackCount, notice?}` | `lib/providers/chain.ts` | 1.3 | 1.4, 5.3 |
| `Recording {id, scene, locale, mode, question?, result: VisionResult, audio?: string}`, `pickReplay(mode, locale, question?)` | `lib/replay/*` | 1.5 | 1.4, 3.3, e2e |
| `traceMeta(req)`, `withTrace(name, meta, fn)` | `lib/telemetry.ts` | 1.4 (+5.4 Langfuse) | routes |
| `speak(text, locale, readout)`, `stopSpeaking()` | `lib/speech/tts-client.ts` | 2.1 | 3.3, 4.3 |
| `listen(locale) → Promise<string>` | `lib/speech/stt-client.ts` | 2.2 | `AskBar` |
| `speakVnd(amount, locale)` | `lib/speech/speak-vnd.ts` | 2.1 | 4.3 |
| `captureFrame(video \| file) → {base64, mime, bytes, width, height}` (cạnh dài ≤ 1024, JPEG 0.8, không EXIF) | `components/camera/capture.ts` | 0.3 (spike) → 3.3 | `Camera` |
| `VND_LABELS` (9 mệnh giá + `none`), `classifyNote(imageData) → {label, prob}`, `MONEY_THRESHOLD = 0.85` (chỉnh ở 4.3) | `lib/money/*` | 4.3 | 3.3, eval:money |
| `readOffline(image, locale)` | `lib/ocr/tesseract.ts` | 4.4 | 3.3 (khi offline) |
| `EvalRecord {set, id, provider, mode, prediction: VisionResult, latencyMs, gold}`, `computeMetrics` | `eval/metrics.ts` | 5.1–5.2 | 5.3, 5.5 |
| `lib/i18n-keys.test.ts` (vi/en cùng tập key) | `lib/` | 0.1 | mọi task thêm key |

Mã lỗi (`ErrorCode`): `bot_blocked`, `rate_limited`, `bad_image`, `bad_audio`, `too_large`, `bad_request`, `all_providers_failed`. Notice (`Notice`, không phải lỗi): `geo_replay`, `budget_exhausted`, `demo_only`, `offline`, `all_providers_failed`.

Interface chốt (không thêm option):

```ts
// lib/providers/types.ts
export type ProviderId = 'gemini' | 'cloudflare' | 'openrouter' | 'fake';
export interface VisionProvider {
  id: ProviderId;
  describe(req: VisionRequest, signal: AbortSignal): Promise<VisionResult>; // throw khi lỗi/parse fail
}

// lib/budget.ts
export const budget = {
  take: (p: ProviderId, kind: 'vision' | 'tts' | 'stt') => Promise<boolean>,
  left: (p: ProviderId, kind: 'vision' | 'tts' | 'stt') => Promise<number | null>,
};
```

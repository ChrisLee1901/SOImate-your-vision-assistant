# Phase 0: Nền móng và spike

> Plan tổng: `../2026-12-12-vn-vision-assistant.md` · Ràng buộc chung, kiểu dữ liệu: `00-shared.md` · Spec: `../../specs/2026-12-12-vn-vision-assistant-design.md`

**Mục tiêu phase:** Có repo, CI xanh, và trả lời bằng số đo ba câu hỏi rủi ro nhất: model id và quota free nào gọi được thật; Cloudflare/OpenRouter có nhận ảnh không; camera và giọng vi-VN chạy được trên điện thoại thật không.

**Phụ thuộc:** —

**Song song:** 0.1 ∥ 0.2 ∥ 0.3 (ba worktree). 0.2 và 0.3 là script hoặc trang throwaway, không import `lib/`.

**Phase xong khi:** CI có `ci-ok` xanh; `docs/spikes.md` có bảng provider (model id, latency, RPD thấy trong AI Studio, nhận ảnh được không) và bảng thiết bị (camera, giọng, STT).

| Task | Nội dung | Ai làm |
|---|---|---|
| 0.1 | Scaffold repo + i18n + CI skeleton | 🤖 Sonnet; 👤 Bạn tạo GitHub repo cá nhân (Step 8). |
| 0.2 | Smoke test provider (Gemini vision/TTS/Transcribe, CF Llama 4 Scout, OpenRouter Gemma 4) | 🤖 Sonnet viết script; 👤 Bạn tạo key và đọc RPD trong AI Studio (Step 1, 4). |
| 0.3 | Spike camera + giọng trên điện thoại thật | 🤖 Sonnet viết trang spike; 👤 Bạn test trên Android + iPhone (Step 3). |

## Cách chạy phase này bằng Sonnet

1. Mở terminal ở `D:\fpt\intern\vn-vision-assistant`, chạy `claude`, gõ `/model sonnet`.
2. Dán prompt:

```
Dùng skill superpowers:subagent-driven-development để thực thi
docs/superpowers/plans/phases/phase-0-nen-mong.md.
Chỉ đọc: CLAUDE.md, docs/superpowers/plans/phases/00-shared.md và file phase này.
Chỉ mở spec/research khi một task ghi rõ cần.
Làm trên nhánh `phase-0` (hoặc nhánh `task-<id>` nếu chạy song song bằng worktree).
Task/step có nhãn 👤 thì dừng lại và hỏi tôi.
Đánh dấu [x] từng step khi xong. Commit theo từng task. Không push khi tôi chưa bảo.
```

3. Xong phase: `/clear` rồi sang phase kế. Repo đã có `graphify-out/` thì chạy `/graphify . --update`.

---

### Task 0.1: Scaffold repo + i18n + CI skeleton

- **Goal:** Repo Next.js 16 + next-intl VI/EN + Biome/Vitest/Playwright + CI xanh.
- **Xong khi:** `pnpm lint && pnpm typecheck && pnpm test && pnpm build && pnpm e2e` pass; `ci.yml` có job `ci-ok`.
- **Ai làm:** 🤖 Sonnet; 👤 Bạn tạo GitHub repo (Step 8).

**Files:**
- Create: `package.json`, `tsconfig.json`, `biome.json`, `vitest.config.ts`, `playwright.config.ts`, `next.config.ts`, `.gitignore` (gồm `eval/data/`, `ml/data/`, `ml/out/`, `.env*` trừ `.env.example`), `.env.example`, `.nvmrc` (`22`), `app/[locale]/layout.tsx`, `app/[locale]/page.tsx`, `i18n/routing.ts`, `i18n/request.ts`, `proxy.ts`, `messages/{vi,en}.json`, `lib/env.ts`, `.github/workflows/ci.yml`
- Test: `lib/env.test.ts`, `lib/i18n-keys.test.ts`, `e2e/home.spec.ts`

**Interfaces:**
- Produces: `env` (zod): `GEMINI_API_KEY?`, `CLOUDFLARE_ACCOUNT_ID?`, `CLOUDFLARE_API_TOKEN?`, `OPENROUTER_API_KEY?`, `UPSTASH_REDIS_REST_URL?`, `UPSTASH_REDIS_REST_TOKEN?`, `LANGFUSE_*?`, `DEMO_ONLY: boolean`, `PROVIDERS: 'live' | 'fake'` (mặc định `live`), `NEXT_PUBLIC_SITE_URL`. Scripts: `dev`, `dev:https` (`next dev --experimental-https`), `build`, `start`, `lint` (`biome check .`), `typecheck`, `test`, `e2e`, `eval:replay`, `eval:live`, `eval:money`, `smoke:providers`, `record`.

- [x] **Step 1:** `git init -b main`. Chạy `pnpm create next-app@16.5 . --ts --app --no-eslint --no-src-dir --import-alias "@/*"`, cài `@biomejs/biome`, `vitest`, `@playwright/test`, `next-intl@4`, `zod@4`. Đặt `"type": "module"` và `"engines": {"node": ">=22"}`.
- [x] **Step 2:** Viết `lib/env.test.ts`: `parseEnv({DEMO_ONLY:"1"}).DEMO_ONLY === true`; `parseEnv({PROVIDERS:"fake"})` pass; `parseEnv({PROVIDERS:"x"})` throw kèm message chứa `PROVIDERS`. Chạy test, kỳ vọng FAIL. Implement `parseEnv`, chạy lại, kỳ vọng PASS.
- [x] **Step 3:** Dựng next-intl: `defineRouting({locales:['vi','en'], defaultLocale:'vi'})`, middleware trong `proxy.ts`, `<html lang>` theo locale, key `home.title`. Viết `lib/i18n-keys.test.ts`: hai file messages có cùng tập key (đệ quy).
- [x] **Step 4:** `e2e/home.spec.ts`: `/` chuyển về `/vi` và thấy `home.title`; `/en` thấy bản tiếng Anh; `html[lang]` đúng.
- [x] **Step 5:** `ci.yml`: job `web` chạy `pnpm install --frozen-lockfile`, `lint`, `typecheck`, `test`, `build`, `playwright install --with-deps chromium`, `e2e` (với `next start`, `PROVIDERS=fake`). Job `ci-ok` có `needs: [web]` và `if: always()`, fail nếu có job không `success`. Cache pnpm. Đặt `permissions: contents: read`.
- [x] **Step 6:** Tạo `docs/spikes.md` gồm 2 bảng trống (Provider, Thiết bị) để 0.2 và 0.3 điền.
- [x] **Step 7:** Chạy cục bộ toàn bộ lệnh ở "Xong khi". Kỳ vọng: pass.
- [ ] **👤 Step 8:** Hỏi người dùng tên repo GitHub (phải thuộc tài khoản cá nhân, vì Vercel Hobby không kết nối repo org). Commit `chore: scaffold next 16 + i18n + ci`.

### Task 0.2: Smoke test provider (∥ 0.1)

- **Goal:** Biết chắc model id, cách gửi ảnh, latency và quota của từng provider trước khi viết `lib/providers`.
- **Xong khi:** `docs/spikes.md` có bảng: provider, model id, ảnh OK?, JSON schema OK?, latency p50 trên 5 lần, RPD thấy trong AI Studio/console, ghi chú tiếng Việt (dấu đúng?).
- **Ai làm:** 🤖 Sonnet; 👤 Bạn tạo key (Step 1) và đọc RPD (Step 4).

**Files:**
- Create: `spikes/providers.ts` (throwaway, xóa sau khi xong), `spikes/fixtures/{scene,label-vn,note-50k}.jpg` (ảnh giấy phép mở lấy từ Wikimedia/Openverse, không có mặt người), cập nhật `docs/spikes.md`

- [ ] **👤 Step 1:** Tạo 2 Google Cloud project trong AI Studio: `soi-demo` (key `GEMINI_API_KEY`) và `soi-eval` (key `GEMINI_API_KEY_EVAL`). Tạo Cloudflare API token quyền Workers AI. Tạo key OpenRouter. Đặt cả vào `.env.local`. Chụp 3 ảnh fixture.
- [ ] **Step 2:** Script dùng AI SDK 7 `generateObject` với schema zod rút gọn `{speech, confidence, unanswerable}` và gửi ảnh `label-vn.jpg` (prompt: "Đọc toàn bộ chữ, giữ dấu") tới:
  1. `@ai-sdk/google`, model `gemini-3.5-flash-lite`, rồi `gemini-4-hydrogen`;
  2. Cloudflare `@cf/meta/llama-4-scout-17b-16e-instruct` (thử `workers-ai-provider`, không được thì gọi REST);
  3. OpenRouter `google/gemma-4-31b-it:free`.

  Mỗi model chạy 5 lần, in latency và output.
- [ ] **Step 3:** Thử TTS bằng `@google/genai`: `gemini-3.8-flash-lite-tts`, câu tiếng Việt 20 từ, ghi WAV và đo thời gian tới byte đầu (nếu stream được) và tổng. Thử `gemini-transcribe-1` với một file webm/opus 5 s tiếng Việt. Ghi cách gọi đúng (Interactions API hay `generateContent`) vào `docs/spikes.md`.
- [ ] **👤 Step 4:** Mở AI Studio → Rate limits của project `soi-demo`, ghi RPM/RPD free của các model đã thử vào `docs/spikes.md`. Nghe file WAV và chấm độ tự nhiên 1–5.
- [ ] **Step 5:** Kết luận trong `docs/spikes.md`: model vision chính, thứ tự fallback, giá trị mặc định `BUDGET_*` (≈ 80% RPD thấy được), cách gọi TTS/STT, provider nào làm hỏng dấu tiếng Việt. Xóa `spikes/` (giữ ảnh fixture, chuyển sang `e2e/fixtures/`). Commit `docs: provider smoke results`.

### Task 0.3: Spike camera + giọng trên điện thoại thật (∥ 0.1)

- **Goal:** Biết các API trình duyệt nào dùng được trên Android Chrome và iOS Safari (cả tab lẫn standalone) trước khi thiết kế UX.
- **Xong khi:** Bảng Thiết bị trong `docs/spikes.md` có đủ ô cho tối thiểu 1 Android + 1 iPhone, và kết luận cho Task 2.x, 3.3.
- **Ai làm:** 🤖 Sonnet viết trang; 👤 Bạn test trên máy (Step 3).

**Files:**
- Create: `app/[locale]/spike/page.tsx` (xóa sau phase 0), `components/camera/capture.ts` (giữ lại, dùng ở 3.3)
- Test: `components/camera/capture.test.ts`

- [x] **Step 1:** Viết `captureFrame()` và test với canvas giả: ảnh 4000×3000 ra cạnh dài 1024; output là JPEG; `bytes` ≤ 400 KB với ảnh test. EXIF mất vì vẽ lại qua canvas, ghi điều này vào comment.
- [x] **Step 2:** Trang spike có các nút:
  - (a) `getUserMedia({video:{facingMode:'environment'}})` + chụp;
  - (b) `<input type="file" accept="image/*" capture="environment">`;
  - (c) liệt kê `speechSynthesis.getVoices()` lọc `vi`, rồi đọc "Năm mươi nghìn đồng";
  - (d) `SpeechRecognition` / `webkitSpeechRecognition` với `lang='vi-VN'`, in transcript;
  - (e) `navigator.vibrate?.(50)`;
  - (f) một vùng `role="status"` cập nhật sau 1 s, để nghe TalkBack/VoiceOver có đọc không.
- [ ] **👤 Step 3 (máy thật):** Chạy `pnpm dev:https`, mở bằng IP LAN trên Android Chrome và iPhone Safari, sau đó "Add to Home Screen" và thử lại ở standalone. Ghi mỗi ô: chạy / lỗi gì / hỏi quyền lại không. Bật TalkBack hoặc VoiceOver khi test (f).
- [ ] **Step 4:** Ghi kết luận: camera mặc định (getUserMedia hay input), giọng vi có trên máy nào, Web Speech vi-VN dùng được ở đâu, iOS standalone có dùng được không. Task 2.x và 3.3 đọc kết luận này. Xóa trang spike. Commit `docs: device spike camera + speech`.

---

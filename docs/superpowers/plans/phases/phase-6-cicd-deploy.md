# Phase 6: CI/CD + deploy + hardening

> Plan tổng: `../2026-12-12-vn-vision-assistant.md` · Ràng buộc chung, kiểu dữ liệu: `00-shared.md` · Spec §11

**Mục tiêu phase:** Production trên Vercel Hobby. PR có check bắt buộc (`ci-ok`), e2e với camera giả, axe, preview e2e + Lighthouse, CodeQL, Dependabot, header bảo mật và kill switch đã diễn tập.

**Phụ thuộc:** 0.1; 6.2 cần 3.3; 6.3 cần 6.1 + 6.2.

**Song song:** 6.1 làm được từ tuần 2. 6.2–6.4 ∥ Phase 5.

**Phase xong khi:** Production chạy (replay khi thiếu key); một PR thử có `ci-ok` + `preview-e2e`; đã bật `DEMO_ONLY=1` thử rồi tắt; branch protection bật.

| Task | Nội dung | Ai làm |
|---|---|---|
| 6.1 | Vercel project + env + BotID | 👤 Bạn tạo và đặt env; 🤖 Sonnet viết `docs/deploy.md` |
| 6.2 | CI: e2e camera giả + axe + eval:replay trong `ci-ok` | 🤖 Sonnet |
| 6.3 | Preview e2e + Lighthouse CI | 🤖 Sonnet; 👤 Bạn bật bypass và branch protection |
| 6.4 | Header bảo mật, CSP, CodeQL, Dependabot, kill switch | 🤖 Sonnet; 👤 Bạn bật secret scanning và diễn tập kill switch |

## Ghi chú từ Phase 1 (finding đã chốt)

- CI lint chạy trên LF. Trên Windows (autocrlf) hãy chạy `pnpm biome format --write --line-ending=lf <file>` trước khi push, nếu không `web` fail ở `pnpm lint` (PR #2 từng fail vì lý do này).
- BotID: README nói không cần `withBotId` trên Vercel, chỉ cần `instrumentation-client.ts` (`initBotId`). Chưa thử trên Vercel thật. Playwright trên preview sẽ bị BotID coi là bot: cần cơ chế bypass (header hoặc `developmentOptions`) hoặc chạy preview với `PROVIDERS=fake`.
- OpenRouter chưa chạy thật lần nào (model `:free` thường 429): chạy `pnpm smoke:providers`. Cloudflare base URL và việc gửi ảnh qua `@ai-sdk/openai-compatible` mới được chứng minh qua recording.
- `outputFileTracingIncludes` cho `/api/vision` (data/replays, lib/vision/prompts) đã kiểm bằng `pnpm build`: `route.js.nft.json` có 80 file replay và 3 prompt. Kiểm lại nếu đổi route hoặc thêm đường replay/prompt.
- Thiếu `GEMINI_API_KEY` thì mỗi request vẫn tốn một đơn vị `budget.take` trước khi provider lỗi. Upstash client đã có timeout 1,5 s và retry 1 lần.

## Cách chạy phase này bằng Sonnet

1. Mở terminal ở `D:\fpt\intern\vn-vision-assistant`, chạy `claude`, gõ `/model sonnet`.
2. Dán prompt:

```
Dùng skill superpowers:subagent-driven-development để thực thi
docs/superpowers/plans/phases/phase-6-cicd-deploy.md.
Chỉ đọc: CLAUDE.md, docs/superpowers/plans/phases/00-shared.md và file phase này.
Làm trên nhánh `phase-6` (hoặc `task-<id>` nếu song song bằng worktree).
Task/step có nhãn 👤 thì dừng lại và hỏi tôi.
Trước khi báo xong phase, dùng superpowers:verification-before-completion.
Đánh dấu [x] từng step khi xong. Commit theo từng task. Không push khi tôi chưa bảo.
```

3. Xong phase: chạy `/security-review` trên nhánh, rồi `/clear`.

---

### Task 6.1: Vercel project + env

- **Goal:** App sống trên domain `*.vercel.app` với env đầy đủ.
- **Xong khi:** Production `/vi` mở được; chụp bằng ảnh mẫu ra kết quả; `docs/deploy.md` xong.

**Files:**
- Create: `docs/deploy.md`

- [ ] **👤 Step 1:** Push repo lên GitHub cá nhân, import vào Vercel (Git integration, Next.js, Node 22, region mặc định).
- [ ] **👤 Step 2:** Đặt env (Production + Preview): `GEMINI_API_KEY` (Sensitive, project `soi-demo`), `CLOUDFLARE_*`, `OPENROUTER_API_KEY`, `UPSTASH_*` (DB của Én), `LANGFUSE_*`, `NEXT_PUBLIC_SITE_URL`, `BUDGET_*` theo `docs/spikes.md`. Preview đặt `DEMO_ONLY=1` (preview không bao giờ ăn quota). Bật BotID trong dashboard nếu gói yêu cầu.
- [ ] **Step 3:** Ghi `docs/deploy.md`: env, cách xoay key, cách bật kill switch, cách xem ngân sách trong Upstash (`soi:budget:*`), rollback (Instant Rollback chỉ về bản ngay trước trên Hobby). Commit `docs: deploy guide`.

### Task 6.2: CI đầy đủ

- **Goal:** `ci-ok` chặn mọi hồi quy chức năng, tiếp cận và an toàn mà không cần API thật.
- **Xong khi:** `ci.yml` có các job `web`, `ml` và `ci-ok`; chạy dưới 10 phút.

**Files:**
- Modify: `.github/workflows/ci.yml`, `playwright.config.ts`

- [ ] **Step 1:** Job `web`: thêm `pnpm eval:replay`, e2e chạy với `PROVIDERS=fake` và launch args camera giả (`--use-fake-ui-for-media-stream`, `--use-fake-device-for-media-stream`, `--use-file-for-fake-video-capture=e2e/fixtures/scene.y4m`), và `e2e/a11y.spec.ts`. Lỗi thì upload trace Playwright làm artifact.
- [ ] **Step 2:** Job `ml`: `astral-sh/setup-uv`, `uv run --project ml pytest ml/tests -q` (smoke dùng ảnh giả, torch CPU). Dùng `paths` filter để chỉ chạy khi đổi `ml/**`, và cho `ci-ok` chấp nhận `skipped`.
- [ ] **Step 3:** Thêm e2e `budget.spec.ts`: fake provider với cờ env `FAKE_BUDGET=0` thì UI báo hết lượt và vẫn dùng được mode Tiền. Chạy toàn bộ, kỳ vọng PASS. Commit `ci: fake-camera e2e, axe, replay eval, ml tests`.

### Task 6.3: Preview e2e + Lighthouse

- **Goal:** Mỗi preview deploy được smoke test trên Vercel thật, ở replay mode.
- **Xong khi:** PR thử có status `preview-e2e`; Lighthouse a11y ≥ 95, PWA installable.

**Files:**
- Create: `.github/workflows/preview-e2e.yml`, `e2e/smoke.preview.spec.ts`, `lighthouserc.json`

- [ ] **Step 1:** Workflow chạy trên `deployment_status` (state `success`, environment Preview), lấy `target_url`. Playwright project `preview` gửi header `x-vercel-protection-bypass` + `x-vercel-set-bypass-cookie: true`. Permissions tối thiểu.
- [ ] **Step 2:** `smoke.preview.spec.ts`: `/vi` 200; Onboarding hiện; "Thử ảnh mẫu" ra kết quả replay có nhãn "Ví dụ đã ghi"; `/vi/evals` có ≥ 1 bảng; `/manifest.webmanifest` hợp lệ.
- [ ] **Step 3:** `treosh/lighthouse-ci-action` trên `/vi` và `/vi/evals` (mobile): assert `categories.accessibility ≥ 0.95`, `performance ≥ 0.8` (cảnh báo, không fail).
- [ ] **👤 Step 4:** Bật Deployment Protection cho Preview, tạo "Protection Bypass for Automation", lưu GitHub secret `VERCEL_AUTOMATION_BYPASS_SECRET`. Mở PR thử. Bật branch protection `main`: required `ci-ok` (thêm `preview-e2e` nếu ổn định), cấm push thẳng. Commit `ci: preview e2e + lighthouse`.

### Task 6.4: Hardening + kill switch

- **Goal:** Header an toàn, quét bảo mật tự động, và một công tắc tắt AI trong 1 phút.
- **Xong khi:** `e2e/headers.spec.ts` pass; CodeQL chạy; đã diễn tập `DEMO_ONLY`.

**Files:**
- Create: `.github/workflows/codeql.yml`, `.github/dependabot.yml`, `e2e/headers.spec.ts`
- Modify: `next.config.ts`

- [ ] **Step 1:** Test header trên `/vi`:
  - `Content-Security-Policy` có `default-src 'self'`, `connect-src 'self'` (mọi API gọi qua route của mình), `img-src 'self' blob: data:`, `media-src 'self' blob:`, `worker-src 'self' blob:`, `script-src` có `'wasm-unsafe-eval'` (onnxruntime và tesseract cần);
  - `Permissions-Policy: camera=(self), microphone=(self), geolocation=()`;
  - `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`.

  Chạy, kỳ vọng FAIL. Thêm headers, chạy lại, kỳ vọng PASS. Kiểm camera, mic, model và Tesseract vẫn chạy trong e2e.
- [ ] **Step 2:** CodeQL (javascript-typescript, python) và Dependabot (npm, github-actions, pip trong `ml/`; hằng tuần; gom minor/patch).
- [ ] **👤 Step 3:** Bật secret scanning + push protection. Diễn tập: đặt `DEMO_ONLY=1` trên Production → redeploy → xác nhận replay → tắt. Ghi thời gian vào `docs/deploy.md`. Commit `chore: security headers, codeql, dependabot, kill switch drill`.

---

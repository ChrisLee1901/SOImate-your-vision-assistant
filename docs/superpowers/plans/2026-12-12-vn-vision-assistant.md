# Soi (VN Vision Assistant): Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Web app (PWA) giúp người mù và người nhìn kém mô tả cảnh, đọc chữ, hỏi tiếp bằng giọng nói và nhận tiền Việt Nam, song ngữ VI/EN. App luôn sống với $0 nhờ API free có chuỗi fallback, ngân sách ngày và replay. App nói rõ khi không chắc và có eval công khai trên dữ liệu VizWiz.

**Architecture:** Next.js 16 App Router là runtime duy nhất. Client chụp ảnh, resize và nén (không xử lý media trên server), gửi JSON tới các route Node I/O-bound. Mỗi route đi qua BotID → ratelimit → geo gate → ngân sách → chuỗi provider (Gemini → Cloudflare → OpenRouter) → replay. Bộ nhận tiền (MobileNetV4-small ONNX int8), OCR offline (Tesseract.js `vie`) và TTS dự phòng (`speechSynthesis`) chạy trên máy. Service worker (Serwist) cache shell và model.

**Tech Stack** (npm registry kiểm ngày 2026-12-12): Node 22, pnpm, TypeScript strict, `next@16.5`, `react@19.3`, `ai@7` (7.1.x), `@ai-sdk/google@4`, `@ai-sdk/openai-compatible@3`, `@openrouter/ai-sdk-provider@3`, `workers-ai-provider@4` (hoặc REST trực tiếp, chốt ở 0.2), `@google/genai@3` (TTS, Transcribe), `zod@4`, `next-intl@4`, `@upstash/redis@1` + `@upstash/ratelimit@2`, `botid@1`, `@langfuse/tracing@6` + `@langfuse/otel@6`, `onnxruntime-web@1.31`, `tesseract.js@7` + `@tesseract.js-data/vie`, `serwist@9` + `@serwist/turbopack@9`, `motion@15`, Biome 2, Vitest 5, Playwright 1.66, `@axe-core/playwright@4`. `@huggingface/transformers@4` chỉ dùng ở Phase 8. ML: Python 3.11, uv, `timm`, `torch` (CPU), `onnx`, `onnxruntime`, pytest.

**Spec:** `docs/superpowers/specs/2026-12-12-vn-vision-assistant-design.md` · **Research:** `docs/research/reports/vision-assistant-research.md`, `docs/research/reports/multimodal-stack-2026-12.md`

## Cách dùng plan này (Subagent-driven bằng Sonnet)

Plan đã được tách theo phase để mỗi session Sonnet chỉ nạp phần cần thiết:

- `phases/00-shared.md`: Global Constraints, Review Focus, cấu trúc file, bảng kiểu dữ liệu dùng chung. **Mọi session đều đọc.**
- `phases/phase-0-nen-mong.md`
- `phases/phase-1-loi-thi-giac.md`
- `phases/phase-2-giong-noi.md`
- `phases/phase-3-ui-ux.md`
- `phases/phase-4-tien-offline.md`
- `phases/phase-5-eval.md`
- `phases/phase-6-cicd-deploy.md`
- `phases/phase-7-hoan-thien.md`
- `phases/phase-8-tuy-chon.md` (chỉ làm nếu còn thời gian)

Quy trình mỗi phase:
1. `claude` → `/model sonnet` → dán prompt ở mục "Cách chạy phase này" trong file phase.
2. Skill `superpowers:subagent-driven-development` giao từng task cho một subagent mới, có reviewer kiểm sau mỗi task.
3. Task/step gắn 👤 là việc của bạn (tài khoản, secret, chụp ảnh, test trên điện thoại, duyệt thiết kế). Sonnet sẽ dừng và hỏi.
4. Chạy song song (∥): mở terminal khác, dùng skill `superpowers:using-git-worktrees`, mỗi worktree một task.
5. Xong phase: `/clear`. Không mang lịch sử phase cũ sang phase mới.

Mẹo tiết kiệm token và quota:
- Không cho Sonnet đọc `docs/research/` trừ khi task ghi rõ.
- Gom các step 👤 cần điện thoại thật (0.3, 3.5, 4.3 Step 5, 4.4 Step 5, 6.3 Step 4) vào 2–3 buổi test.
- Không còn buổi chụp bắt buộc: ảnh tiền (4.1), 20 cảnh replay (1.5) và 100 ảnh nhãn VN (5.1) đều do Claude scrape. Ảnh được commit (replay, nhãn VN) chỉ lấy từ nguồn giấy phép mở. Chỉ còn 4.1 Step 4 (chụp `test-real`) là tùy chọn.
- Task rủi ro (1.3 chuỗi provider, 1.4 route, 4.3 inference) thì chạy `/code-review high` sau phase thay vì nâng model cho cả phase.

## Tổng quan phase và luồng song song

| Phase | Nội dung | Phụ thuộc | Song song với | Ước tính |
|---|---|---|---|---|
| 0 | Nền móng + spike (repo, CI, smoke provider, camera/giọng trên máy thật) | — | 0.1 ∥ 0.2 ∥ 0.3 | 2,5 ngày |
| 1 | Lõi thị giác: schema, ngân sách, chuỗi provider, `/api/vision`, an toàn, replay | 0.1, 0.2 | 3.1–3.2, 4.1–4.2 | 4 ngày |
| 2 | Giọng nói: TTS, STT, chế độ đọc | 1.1, 0.3 | 3, 4 | 2 ngày |
| 3 | UI/UX + hỗ trợ tiếp cận (hallmark, ux-copy, a11y review, critique) | 0.1; 3.3 sau 1.4 | 1, 2, 4 | 4 ngày |
| 4 | Bộ nhận tiền + offline (dữ liệu, train CPU/Colab, ONNX, PWA, Tesseract) | 4.1 không phụ thuộc; 4.3 sau 0.1; 4.4 sau 3.3 | 1, 2, 3 | 4 ngày |
| 5 | Eval + observability (`eval:replay`, `eval:live`, Langfuse, `/evals`, nightly) | 1.4; 5.5 sau 3.1 | 4, 6 | 3,5 ngày |
| 6 | CI/CD + deploy + hardening (Vercel, e2e camera giả, axe, Lighthouse, CodeQL, kill switch) | 0.1; 6.3 sau 3.3 | 5 | 2 ngày |
| 7 | Hoàn thiện (README, GIF, sơ đồ, failure modes, demo script) | tất cả | — | 2 ngày |
| 8 | Tùy chọn: Gemini Live, VLM offline EN, ViTextVQA, baseline Vintern | 7 | — | 3–4 ngày |

**Tổng phase 0–7: 24 ngày công** (≤ 5 tuần làm một mình, 5 ngày/tuần). Nếu tận dụng song song thì lịch thực tế khoảng 4 tuần, còn khoảng 1 tuần đệm hoặc cho Phase 8.

```
Tuần 1: [0.1]─┬─[1.1]─[1.2]─[1.3]            [4.1] scrape tiền · scrape 20 cảnh replay + 100 nhãn VN (Claude)
        [0.2]─┘                             [3.1]─[3.2]  (hallmark + ux-copy, chỉ cần 0.1)
        [0.3] (máy thật)
Tuần 2: [1.4]─[1.5]─[1.6]  ∥  [2.1]─[2.2]─[2.3]  ∥  [4.2] (train CPU/Colab)  ∥  [6.1]
Tuần 3: [3.3]─[3.4]─[3.5]  ∥  [4.3]─[4.4]  ∥  [5.1]─[5.2]
Tuần 4: [5.3]─[5.4]─[5.5]─[5.6]  ∥  [6.2]─[6.3]─[6.4]
Tuần 5: [7.1]─[7.2]─[7.3]   → đệm / [8.x] tùy chọn
```

Những task cần quota live: 0.2, 1.5 (`pnpm record`), 5.3, 5.6. `eval:live` dùng **key project riêng**. Chạy 5.3 rải trên 2–3 ngày nếu RPD free thấp.

## Self-review (đã chạy)

- **Độ phủ spec:**
  - bốn chế độ (1.4, 2.x, 3.3, 4.3);
  - "không chắc" bắt buộc (1.1 `applyUncertainty`, 1.6, 3.3, 5.2);
  - vùng cấm an toàn (1.6, 5.2 bộ 25 prompt);
  - không lưu ảnh (1.4 `traceMeta`, 5.4 test);
  - chuỗi provider, ngân sách và replay (1.2, 1.3, 1.5);
  - geo gate EEA/UK/CH (1.2);
  - offline: tiền, Tesseract, SW (4.3, 4.4);
  - chế độ đọc screen reader / app (2.3);
  - song ngữ (0.1, 3.2);
  - hallmark, a11y review, ux-copy, critique (3.1, 3.2, 3.5);
  - `/evals` bằng dataviz (5.5);
  - sơ đồ bằng diagram-design (7.2);
  - CI/CD, camera giả, axe, Lighthouse, CodeQL, Dependabot, kill switch (0.1, 6.x).

  Gemini Live và VLM offline cố ý nằm ở Phase 8.
- **Nhất quán kiểu:** `VisionResult`, `VisionResponse`, `VisionRequest`, `VisionProvider`, `ProviderId`, `ErrorCode`, `BudgetKey`, `Recording`, `EvalRecord` được định nghĩa một lần ở `00-shared.md` và dùng lại đúng tên. `provider='device'` chỉ dùng cho bộ tiền và Tesseract.
- **Ngân sách thời gian:** 24 ngày ≤ 25. Nếu trễ thì cắt theo thứ tự: CIDEr (5.3), VinText (5.3), Lighthouse PWA (6.3), quét tiền liên tục (4.3, chỉ giữ chụp đơn).

## Chưa chắc chắn, phải kiểm lúc làm

1. Model id và RPD free thật của `gemini-3.5-flash-lite`, `gemini-4-hydrogen` (vision), `gemini-3.8-flash-lite-tts` và `gemini-transcribe-1`. Xem trong AI Studio ở Task 0.2 và ghi vào `docs/spikes.md`.
2. TTS Gemini trả qua Interactions API (`stream: true`, `step.delta`): `@google/genai@3` gọi thế nào, có cần endpoint REST không (0.2).
3. Giọng vi-VN của `speechSynthesis` trên Android và iOS; Web Speech vi-VN trên iOS; camera trong PWA standalone trên iOS (0.3).
4. `workers-ai-provider` có nhận image part cho Llama 4 Scout không, hay phải gọi REST (0.2).
5. Roboflow VND trả 403 khi fetch tự động: thử Roboflow API/`roboflow` pip ở 4.1; không được thì bỏ, dùng ảnh scrape. Ảnh scrape chỉ train, không phân phối lại. Test set từ web có thể "dễ" hơn ảnh đời thật: ghi rõ trong README.
6. Latency MobileNetV4-small int8 trên điện thoại tầm trung (4.3).
7. `botid` 1.5 với Next 16.5 App Router: API `checkBotId()` và cấu hình `withBotId` (1.2).
8. Chromium fake camera cần file `.y4m` hoặc `.mjpeg`; cách chuyển ảnh fixture (6.2).
9. Serwist với Turbopack: cách precache file `.onnx` và `.traineddata` lớn (4.4).
10. Langfuse v6 + AI SDK 7: tên gói và cách tắt ghi input (`recordInputs: false`) (5.4).

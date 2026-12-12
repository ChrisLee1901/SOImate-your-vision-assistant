# Phase 3: UI/UX + hỗ trợ tiếp cận

> Plan tổng: `../2026-12-12-vn-vision-assistant.md` · Ràng buộc chung, kiểu dữ liệu: `00-shared.md` · Spec: `../../specs/2026-12-12-vn-vision-assistant-design.md` (§5)

**Mục tiêu phase:** Giao diện thiết kế cho screen reader trước, có cá tính (không phải template AI), đạt WCAG 2.2 AA. Dùng một người mù được bằng TalkBack/VoiceOver mà không cần nhìn.

**Phụ thuộc:** 0.1 (3.1, 3.2 bắt đầu được từ tuần 1); 3.3 cần 1.4 (route) và kết luận 0.3; 3.4 cần 2.3.

**Song song:** 3.1 → 3.2 chạy song song với Phase 1. 3.3 ∥ 4.3 (khác file). 3.5 chạy cuối.

**Phase xong khi:** `docs/design-system.md` đã chốt; màn hình chính, Onboarding, Settings, About xong; axe 0 lỗi serious/critical; báo cáo `design:accessibility-review` và `design:design-critique` đã xử lý hết mục mức cao; 👤 đã test TalkBack + VoiceOver.

| Task | Nội dung | Skill | Ai làm |
|---|---|---|---|
| 3.1 | Design system | `hallmark` | 🤖 Sonnet; 👤 Bạn chọn hướng (Step 2) |
| 3.2 | Copy VI/EN (lời nói, lỗi, onboarding, disclaimer) | `design:ux-copy`, `humanizer` | 🤖 Sonnet; 👤 Bạn duyệt (Step 3) |
| 3.3 | Màn hình chính: Camera, ModeSwitch, CaptureButton, ResultRegion, AskBar, BudgetBadge | `superpowers:test-driven-development` | 🤖 Sonnet |
| 3.4 | Onboarding, Settings, About, banner offline/replay | `design:ux-copy` | 🤖 Sonnet |
| 3.5 | Review tiếp cận + critique + test tay | `design:accessibility-review`, `design:design-critique` | 🤖 Sonnet; 👤 Bạn test máy thật (Step 3) |

## Ghi chú từ Phase 1 (finding đã chốt)

- Mọi response có `provider === 'replay'` phải được gắn nhãn "ví dụ đã ghi", không chỉ khi có `notice`: route có đường replay không kèm `notice` (ví dụ `pickReplay` fallback). Ngoài ra thêm key i18n cho notice `all_providers_failed` (đã vào enum `Notice`; ngoài `geo_replay`, `budget_exhausted`, `demo_only`, `offline`).
- `applyUncertainty` và `applySafety` chạy ở server. Với traffic/identity, `speech` chỉ còn câu cảnh báo cố định và `safety:'refuse'`: UI không chèn thêm "Tôi không chắc." hay retake hint lên trên đó dựa trên `confidence`/`retakeHint` còn trong response.
- Response ở chế độ `PROVIDERS=fake` có `provider:'fake'`, nằm ngoài enum `VisionResponse`. e2e không được parse response bằng `VisionResponse.parse`.
- Header `x-soi-provider` có sẵn trên mọi response 200 của `/api/vision`. `/api/budget` trả `{vision: number|null}` với `s-maxage=30`.

## Cách chạy phase này bằng Sonnet

1. Mở terminal ở `D:\fpt\intern\vn-vision-assistant`, chạy `claude`, gõ `/model sonnet`.
2. Dán prompt:

```
Dùng skill superpowers:subagent-driven-development để thực thi
docs/superpowers/plans/phases/phase-3-ui-ux.md.
Chỉ đọc: CLAUDE.md, docs/superpowers/plans/phases/00-shared.md, docs/spikes.md và file phase này.
Mỗi task gọi đúng skill ghi trong bảng (hallmark, design:ux-copy, design:accessibility-review, design:design-critique).
Làm trên nhánh `phase-3` (hoặc `task-<id>` nếu song song bằng worktree).
Task/step có nhãn 👤 thì dừng lại và hỏi tôi.
Đánh dấu [x] từng step khi xong. Commit theo từng task. Không push khi tôi chưa bảo.
```

3. Xong phase: `/clear`.

---

### Task 3.1: Design system (skill `hallmark`)

- **Goal:** Ngôn ngữ thiết kế riêng cho người nhìn kém: tương phản rất cao, chữ lớn, ít thành phần, có cá tính VN.
- **Xong khi:** `docs/design-system.md` + token CSS trong `app/globals.css` đã chốt; trang `/[locale]/styleguide` (chỉ chạy ở dev) hiện token.

**Files:**
- Create: `docs/design-system.md`, `app/[locale]/styleguide/page.tsx` (chặn ở production)
- Modify: `app/globals.css`, `app/[locale]/layout.tsx` (font)

- [ ] **Step 1:** Gọi skill `hallmark` (greenfield) với brief:
  - "app hỗ trợ người mù/nhìn kém, mobile-first, một tay, ánh sáng ngoài trời";
  - ràng buộc: tương phản chữ ≥ 7:1 (AAA cho chữ chính), chữ thân ≥ 20 px, có theme sáng và tối cùng chế độ `prefers-contrast: more`, vùng chạm ≥ 48 px, nút Chụp ≥ 72 px, focus ring ≥ 3 px dễ thấy;
  - font có subset `vietnamese` (gợi ý ban đầu: Be Vietnam Pro);
  - không tím gradient, không glassmorphism;
  - motion tối thiểu: chỉ một nhịp "đang xem" có bản thay thế cho reduced-motion.
- [ ] **👤 Step 2:** Hallmark đề xuất 2–3 hướng. Người dùng chọn một và xác nhận tên Soi (hoặc đổi tên).
- [ ] **Step 3:** Ghi token (màu, cỡ chữ, khoảng cách, bo góc, focus, motion) vào `globals.css` và `docs/design-system.md`. Kiểm tương phản từng cặp màu bằng script nhỏ (WCAG contrast) và ghi bảng vào doc. Commit `design: soi design system (hallmark)`.

### Task 3.2: Copy VI/EN (skill `design:ux-copy`)

- **Goal:** Mọi câu app nói ngắn, rõ, đọc lên tự nhiên; câu cảnh báo và "không chắc" không gây hoảng và không lặp lê thê.
- **Xong khi:** `messages/{vi,en}.json` đủ key; `i18n-keys.test.ts` pass.

**Files:**
- Modify: `messages/vi.json`, `messages/en.json`

- [ ] **Step 1:** Gọi `design:ux-copy` cho các nhóm key: `mode.*`, `capture.*`, `status.*` ("Đang xem…", "Đang đọc…"), `uncertain.prefix`, `retake.*`, `safety.*` (5 topic), `errors.*` (mọi `ErrorCode`), `notice.*` (mọi `Notice`), `budget.left`, `onboarding.*` (quyền riêng tư Gemini free tier, "không chụp giấy tờ, thẻ, mặt người khác", giới hạn an toàn, 18+), `readout.*`, `offline.*`, `about.*`.

  Quy tắc: câu nói ≤ 15 từ; động từ đứng đầu; không dùng "AI-powered"; tiếng Việt viết như người miền Nam/Bắc đều hiểu.
- [ ] **Step 2:** Chạy skill `humanizer` trên bản EN và VI để bỏ giọng máy.
- [ ] **👤 Step 3:** Người dùng đọc to 10 câu quan trọng nhất (bằng TTS ở 2.1) và sửa. Commit `copy: vi/en ux copy`.

### Task 3.3: Màn hình chính

- **Goal:** Luồng chụp → nghe kết quả làm được trong 1 thao tác, cả bằng screen reader lẫn không.
- **Xong khi:** Vitest component test pass; `e2e/capture.spec.ts` (camera giả, `PROVIDERS=fake`) pass.

**Files:**
- Create: `components/camera/Camera.tsx`, `components/{ModeSwitch,CaptureButton,ResultRegion,AskBar,BudgetBadge}.tsx`, `app/[locale]/page.tsx`
- Test: `components/*.test.tsx`, `e2e/capture.spec.ts`, `e2e/fixtures/scene.y4m` (sinh từ `scene.jpg` bằng ffmpeg **trên máy dev**, commit file)

- [ ] **Step 1:** Test `ResultRegion`:
  - có `role="status"`;
  - khi kết quả mới về thì nội dung được thay hẳn (để screen reader đọc lại) và focus chuyển vào vùng (`tabIndex=-1`);
  - kết quả có `notice` thì hiện nhãn "Ví dụ đã ghi" hoặc "Ngoài vùng hỗ trợ";
  - lỗi thì dùng `role="alert"`.
- [ ] **Step 2:** `Camera`: mặc định theo kết luận 0.3 (getUserMedia nếu ổn, không thì `<input capture>`). Luôn có nút phụ "Chọn ảnh" (`<input type=file>`) và nút "Thử ảnh mẫu" (khi không có camera, ví dụ laptop của nhà tuyển dụng). Preview `<video>` có `aria-hidden="true"`.
- [ ] **Step 3:** `ModeSwitch` là radiogroup (mũi tên trái/phải đổi mode, nhãn đọc rõ). `CaptureButton` là nút đầu tiên trong thứ tự focus, có trạng thái `aria-busy`. `AskBar` có nút mic (`listen()`) và ô chữ, gửi `mode:'ask'` với ảnh gần nhất (giữ trong state, **không** lưu localStorage).
- [ ] **Step 4:** Nối luồng:
  1. chụp → `captureFrame` → phát `status.looking` (audio hệ thống) → POST `/api/vision`;
  2. ghi `ResultRegion` → `speak()`;
  3. `navigator.vibrate?.(30)` khi có kết quả;
  4. mode `money` gọi `classifyNote` (4.3; trước khi có 4.3 thì để placeholder "Sắp có").

  `BudgetBadge` đọc `/api/budget`.
- [ ] **Step 5:** `e2e/capture.spec.ts`: Chromium launch args `--use-fake-ui-for-media-stream --use-fake-device-for-media-stream --use-file-for-fake-video-capture=e2e/fixtures/scene.y4m`. Bấm Chụp và thấy text từ `fakeProvider` trong `role=status`. Câu hỏi chứa `__FAIL__` thì vẫn có kết quả (replay) và hiện nhãn ví dụ. Chạy, kỳ vọng PASS. Commit `feat(ui): main capture screen`.

### Task 3.4: Onboarding, Settings, About, banner

- **Goal:** Người dùng biết dữ liệu đi đâu và giới hạn an toàn trước lần chụp đầu, đọc lên được.
- **Xong khi:** component test pass; e2e lần đầu vào thấy Onboarding, bấm "Tôi hiểu" thì không thấy lại.

**Files:**
- Create: `components/Onboarding.tsx`, `components/OfflineBanner.tsx`, `app/[locale]/settings/page.tsx`, `app/[locale]/about/page.tsx`
- Test: `components/Onboarding.test.tsx`, `e2e/onboarding.spec.ts`

- [ ] **Step 1:** Onboarding là một màn hình, heading `h1`, ba đoạn ngắn (quyền riêng tư, an toàn, chọn chế độ đọc bằng `ReadoutSetting`), nút "Tôi hiểu". Lưu `soi.onboarded=1`. Có nút "Chỉ dùng chế độ trên máy" (ẩn mode cần mạng).
- [ ] **Step 2:** Settings gồm ngôn ngữ, chế độ đọc, tốc độ đọc (0,8–1,4, áp cho `speechSynthesis` và `playbackRate`), "Chỉ dùng chế độ trên máy". About gồm kiến trúc ngắn, provider, giới hạn, link `/evals`, liên hệ, "dành cho 18+".
- [ ] **Step 3:** `OfflineBanner` lắng `online`/`offline` (và `useOffline` nếu đã bật). Khi offline thì nói "Không có mạng. Vẫn dùng được: Tiền, Đọc chữ (cơ bản)". Commit `feat(ui): onboarding, settings, about, offline banner`.

### Task 3.5: Review tiếp cận + critique + test tay

- **Goal:** Có bằng chứng app dùng được bằng screen reader, không chỉ "qua axe".
- **Xong khi:** `docs/a11y-review.md` liệt kê phát hiện và cách xử lý; mục mức cao đã sửa; `e2e/a11y.spec.ts` (axe) pass.

**Files:**
- Create: `docs/a11y-review.md`, `e2e/a11y.spec.ts`

- [ ] **Step 1:** `e2e/a11y.spec.ts` dùng `@axe-core/playwright` chạy trên `/vi`, `/en`, `/vi/settings`, `/vi/about`, `/vi/evals` (khi có), kèm Onboarding đang mở. Assert 0 vi phạm `serious`/`critical`.
- [ ] **Step 2:** Gọi `design:accessibility-review` (WCAG 2.2 AA) rồi `design:design-critique` trên screenshot mobile 390×844 (sáng, tối, tương phản cao). Sửa hết mục mức cao, ghi vào `docs/a11y-review.md`.
- [ ] **👤 Step 3 (máy thật, tắt màn hình bằng screen curtain hoặc nhắm mắt):**
  - Android + TalkBack: mở app → Onboarding → chụp → nghe kết quả → hỏi bằng giọng → đổi sang mode Tiền.
  - iPhone + VoiceOver: lặp lại.

  Ghi thời gian từ lúc mở tới lúc nghe kết quả đầu, số lần vuốt, chỗ bị kẹt. Sửa các chỗ kẹt. Commit `a11y: review fixes + axe e2e`.

---

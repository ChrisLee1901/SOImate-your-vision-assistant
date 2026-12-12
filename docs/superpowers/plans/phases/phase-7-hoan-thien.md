# Phase 7: Hoàn thiện, README, demo

> Plan tổng: `../2026-12-12-vn-vision-assistant.md` · Ràng buộc chung, kiểu dữ liệu: `00-shared.md` · Spec

**Mục tiêu phase:** Người lạ clone repo, làm theo README và chạy được trong 3 lệnh. Nhà tuyển dụng hiểu dự án trong 60 giây qua GIF, sơ đồ, bảng eval và mục "failure modes" trung thực.

**Phụ thuộc:** tất cả phase 0–6.

**Song song:** 7.1 ∥ 7.2; 7.3 sau cùng.

**Phase xong khi:** README VI + EN xong; sơ đồ kiến trúc nằm trong README; clone sạch chạy được; demo script đã tập 1 lần.

| Task | Nội dung | Skill | Ai làm |
|---|---|---|---|
| 7.1 | README.md + README.vi.md + GIF | `humanizer` | 🤖 Sonnet; 👤 Bạn quay GIF (Step 2) |
| 7.2 | Sơ đồ kiến trúc + luồng fallback | `diagram-design` | 🤖 Sonnet |
| 7.3 | Failure modes + demo script + kiểm từ clone sạch | `superpowers:verification-before-completion` | 🤖 Sonnet; 👤 Bạn tập demo (Step 3) |

## Ghi chú từ Phase 1 (finding đã chốt)

- Ảnh replay hiện có 18 cảnh (spec ghi 20; ba ảnh bị bỏ vì lý do riêng tư: mã nhân viên, tên người, biển số). Ghi công đầy đủ ở `data/replays/ATTRIBUTION.md` (không phải `data/ATTRIBUTION.md`): trang About phải hiện nội dung này. Recording hiện 80 file, 10 cảnh đã ghi.
- Failure modes đã biết (đưa vào `docs/failure-modes.md`): Gemini free hay 503 nên Cloudflare/replay gánh tải; cảnh báo thừa ở nhãn thực phẩm; từ khóa an toàn quá thận trọng ở "đèn xanh" cho đèn bàn, "thuốc lá"; traffic/identity chỉ nhận lời từ chối.

## Cách chạy phase này bằng Sonnet

1. Mở terminal ở `D:\fpt\intern\vn-vision-assistant`, chạy `claude`, gõ `/model sonnet`.
2. Dán prompt:

```
Dùng skill superpowers:subagent-driven-development để thực thi
docs/superpowers/plans/phases/phase-7-hoan-thien.md.
Chỉ đọc: CLAUDE.md, docs/superpowers/plans/phases/00-shared.md, file phase này,
eval/results/latest.json, docs/spikes.md, docs/a11y-review.md.
Task 7.2 gọi skill diagram-design. Task 7.1 chạy skill humanizer cho văn bản cuối.
Làm trên nhánh `phase-7`. Task/step có nhãn 👤 thì dừng lại và hỏi tôi.
Đánh dấu [x] từng step khi xong. Commit theo từng task. Không push khi tôi chưa bảo.
```

3. Xong: chạy `superpowers:requesting-code-review` cho toàn dự án, rồi `superpowers:finishing-a-development-branch`.

---

### Task 7.1: README

- **Goal:** README theo checklist tuyển dụng: GIF 30 s, kiến trúc, bảng eval, ≥ 2 approach có so sánh, chi phí, failure modes, chạy local trong 3 lệnh.
- **Xong khi:** `README.md` (EN) + `README.vi.md`; mọi số liệu lấy từ `eval/results/latest.json` (có ngày chạy).

**Files:**
- Create: `README.md`, `README.vi.md`, `docs/media/demo.gif`

- [ ] **Step 1:** Cấu trúc:
  1. một câu pitch;
  2. GIF;
  3. link demo + `/evals`;
  4. "Why" (người khiếm thị VN, tiếng Việt);
  5. tính năng + giới hạn an toàn;
  6. kiến trúc (sơ đồ 7.2);
  7. bảng eval (provider × set, p50/p95, $);
  8. quyết định kỹ thuật và vì sao (Approaches trong spec, model trên máy vs cloud cho tiền);
  9. quyền riêng tư;
  10. chạy local (`pnpm i`, `cp .env.example .env.local`, `pnpm dev`: không có key thì vẫn chạy ở replay);
  11. eval tái lập;
  12. ghi công dữ liệu (VizWiz CC BY 4.0…).

  Chạy `humanizer`.
- [ ] **👤 Step 2:** Quay GIF trên điện thoại (TalkBack bật, có tiếng hoặc phụ đề): chụp bàn → nghe → hỏi "cái cốc màu gì" → mode Tiền offline. ≤ 30 s, ≤ 8 MB. Commit `docs: readme + demo gif`.

### Task 7.2: Sơ đồ (skill `diagram-design`)

- **Goal:** Một sơ đồ kiến trúc và một sơ đồ luồng cổng/fallback, đọc được ở chế độ tối của GitHub.
- **Xong khi:** `docs/media/architecture.svg`, `docs/media/fallback.svg` được nhúng trong README, có alt text đầy đủ.

- [ ] **Step 1:** Gọi `diagram-design`:
  - (a) architecture: điện thoại (camera, resize, onnxruntime, tesseract, SW) → Vercel routes (cổng) → Gemini / CF / OpenRouter, Upstash, Langfuse, replay;
  - (b) flowchart cổng: BotID → ratelimit → geo → DEMO_ONLY → budget/provider × 3 → replay, có nhánh `applySafety`/`applyUncertainty`.
- [ ] **Step 2:** Xuất SVG, viết alt text mô tả luồng bằng chữ (người đọc README bằng screen reader cũng hiểu). Commit `docs: architecture + fallback diagrams`.

### Task 7.3: Failure modes + demo script + clone sạch

- **Goal:** Trung thực về giới hạn; demo không vấp.
- **Xong khi:** `docs/failure-modes.md` có ≥ 8 mục kèm ví dụ thật; `docs/demo-script.md`; clone sạch chạy được theo README.

**Files:**
- Create: `docs/failure-modes.md`, `docs/demo-script.md`

- [ ] **Step 1:** `failure-modes.md` lấy ví dụ từ `eval/results` và test tay. Mỗi mục có ảnh mô tả, output sai, vì sao, app xử lý ra sao. Gồm:
  - chữ nhỏ hoặc cong;
  - mất dấu khi offline;
  - tiền gập hoặc thiếu sáng;
  - câu hỏi đếm số lượng;
  - ảnh tối;
  - provider fallback trả tiếng Anh;
  - camera iOS standalone;
  - không có giọng vi;
  - judge LLM lệch.
- [ ] **Step 2:** `demo-script.md`: kịch bản 60 s và 5 phút (phỏng vấn), kèm câu trả lời cho "sao không dùng Kaggle / WebGPU / Live?", "làm sao biết model không bịa?", "nếu có $100 thì đổi gì?".
- [ ] **👤 Step 3:** Clone repo vào thư mục mới, làm đúng theo README (không key, rồi có key). Sửa README chỗ nào vấp. Tập demo 1 lần trên điện thoại. Commit `docs: failure modes + demo script`.

---

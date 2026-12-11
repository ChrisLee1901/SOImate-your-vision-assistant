# Phase 8 (tùy chọn): mở rộng nếu còn thời gian

> Plan tổng: `../2026-12-12-vn-vision-assistant.md` · Ràng buộc chung: `00-shared.md` · Research §4, §7

**Chỉ bắt đầu khi Phase 0–7 xong và README đã public.** Mỗi task độc lập (∥ hoàn toàn), làm theo thứ tự giá trị trên công sức. Mỗi task phải để lại số đo hoặc mục mới trong `/evals` và README, không chỉ thêm tính năng.

| Task | Nội dung | Ước tính | Giá trị CV |
|---|---|---|---|
| 8.1 | Mô tả liên tục bằng Gemini Live (ephemeral token) | 2 ngày | Realtime, wow |
| 8.2 | Mô tả offline tiếng Anh bằng Florence-2 (Transformers.js v4) + so sánh | 1 ngày | So sánh trên máy vs cloud |
| 8.3 | Eval ViTextVQA (tiếng Việt, CC BY-NC 3.0) | 0,5 ngày | Số liệu tiếng Việt |
| 8.4 | Baseline Vintern-1B trên Colab free | 1 ngày | "Đã thử model mở tiếng Việt" |
| 8.5 | CIDEr-D trên VizWiz-Captions (pycocoevalcap, CPU) | 0,5 ngày | Metric chuẩn |

## Cách chạy phase này bằng Sonnet

```
Dùng skill superpowers:subagent-driven-development để thực thi task <8.x> trong
docs/superpowers/plans/phases/phase-8-tuy-chon.md.
Chỉ đọc: CLAUDE.md, docs/superpowers/plans/phases/00-shared.md và file phase này.
Trước khi code, dùng superpowers:brainstorming để chốt phạm vi task với tôi.
Làm trên nhánh `task-<id>`. Task/step có nhãn 👤 thì dừng lại và hỏi tôi.
Đánh dấu [x] khi xong. Không push khi tôi chưa bảo.
```

---

### Task 8.1: Mô tả liên tục (Gemini Live)

- **Files:** `app/api/live-token/route.ts`, `components/LiveDescribe.tsx`, `lib/live/session.ts`
- [ ] **Step 1:** Route mint ephemeral token (`v1beta`):
  - đi qua đủ cổng; ngân sách riêng `soi:budget:gemini:live` (mặc định 20 phiên/ngày);
  - `uses:1`, `newSessionExpireTime` 1 phút, `expireTime` 5 phút;
  - **khóa config và system prompt ở server** (mô tả thay đổi đáng kể, không dẫn đường, nói "không chắc").
- [ ] **Step 2:** Client gửi khung JPEG ≤ 1 FPS (khung 512 px) + audio mic, nhận audio 24 kHz; tự ngắt sau 90 s; có nút Dừng lớn. Màn hình nhắc lại an toàn trước mỗi phiên.
- [ ] **👤 Step 3:** Test từ mạng Việt Nam (trình duyệt gọi thẳng Google). Đo độ trễ tới câu đầu. Ghi vào `docs/spikes.md`; không ổn định thì giữ sau cờ `NEXT_PUBLIC_LIVE=1`.

### Task 8.2: Mô tả offline (Florence-2, tiếng Anh)

- [ ] **Step 1:** `@huggingface/transformers@4`, `onnx-community/Florence-2-base-ft` dtype q4f16 (khoảng 223 MB). Chỉ tải khi người dùng bấm "Tải mô tả offline (223 MB)". Dùng `ModelRegistry` hiện kích thước và cache. WebGPU nếu có, không thì WASM.
- [ ] **Step 2:** Chạy trên mẫu 100 VizWiz-Captions (Node hoặc trình duyệt headless) → thêm dòng "on-device Florence-2" vào bảng bịa vật thể và latency. Câu trả lời luôn kèm "mô tả offline, tiếng Anh, chất lượng thấp".

### Task 8.3: ViTextVQA

- [ ] 👤 Đồng ý điều khoản gated trên HF. Lấy mẫu 100 từ test (seed), chạy `eval:run --set vitextvqa-100` cho gemini + cloudflare, metric exact match / F1 token. Không commit dữ liệu.

### Task 8.4: Baseline Vintern-1B (Colab)

- [ ] `ml/colab-vintern.ipynb`: chạy Vintern-1B (kiểm tên repo HF và giấy phép trước) trên VQA-200 và nhãn VN-100 bằng T4 free, xuất `EvalRecord` JSONL rồi tải về `eval/results/`. Thêm vào `/evals` với ghi chú "self-hosted, không dùng ở runtime".

### Task 8.5: CIDEr-D

- [ ] Script Python CPU dùng `pycocoevalcap` trên caption-100 cho các provider đã chạy. Thêm cột vào bảng caption.

---

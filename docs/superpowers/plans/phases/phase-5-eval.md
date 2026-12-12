# Phase 5: Eval + observability

> Plan tổng: `../2026-12-12-vn-vision-assistant.md` · Ràng buộc chung, kiểu dữ liệu: `00-shared.md` · Spec §9 · Research `docs/research/reports/vision-assistant-research.md` §3 (task 5.1 được phép đọc)

**Mục tiêu phase:** Số liệu thật, tái lập được, trên dữ liệu của người khiếm thị. So sánh ≥ 2 approach (provider). Có metric "biết khi nào không chắc", an toàn, latency và chi phí. Có trace Langfuse không chứa ảnh, và trang `/evals` vẽ bằng `dataviz`.

**Phụ thuộc:** 1.4 (route và chain); 5.5 cần 3.1 (design token); 5.6 cần 6.1 (secrets).

**Song song:** 5.1 → 5.2 → 5.3. 5.4 ∥ 5.1. 5.5 sau khi 5.3 có kết quả đầu. Cả phase ∥ Phase 4, 6.

**Phase xong khi:** `pnpm eval:replay` chạy trong CI; `eval/results/latest.json` có số cho ≥ 2 provider; `/evals` hiển thị; trace Langfuse không có base64 (đã có test).

| Task | Nội dung | Ai làm |
|---|---|---|
| 5.1 | Mẫu eval cố định + script tải dữ liệu + 100 ảnh nhãn VN | 🤖 Sonnet (Step 3 scrape 100 ảnh giấy phép mở + chép nhãn 2 lượt) |
| 5.2 | Metric + `eval:replay` (tất định, CI) | 🤖 Sonnet |
| 5.3 | `eval:live` trên 2–3 provider | 🤖 Sonnet; 👤 Bạn chạy và chấm tay 30 caption (Step 3–4) |
| 5.4 | Langfuse tracing không có ảnh | 🤖 Sonnet; 👤 Bạn tạo project Langfuse (Step 1) |
| 5.5 | Trang `/evals` (skill `dataviz`) | 🤖 Sonnet |
| 5.6 | Nightly eval có trần cứng | 🤖 Sonnet; 👤 Bạn thêm secrets (Step 2) |

## Ghi chú từ Phase 1 (finding đã chốt)

- Đo tỉ lệ cảnh báo thừa của `safety.generic`/`caution`: khoảng 8/80 replay hiện có `safety:'caution'` (food-table-1, fridge-open-1, medicine-box-1). Nếu cao ở bộ eval thì cân nhắc `describe_v2`/`read_v2` (prompt cũ không sửa đè) để chỉ báo cho nhãn thuốc.
- `Recording` chưa lưu provider nào trả lời: 80 recording hiện có phần lớn do Cloudflare trả (chưa có log lý do, Gemini từng trả HTTP 503). Đừng gọi replay là output Gemini; cân nhắc thêm trường `provider` tùy chọn khi ghi lại.
- Còn thiếu: test cho `lib/providers/jsonChat.ts` (bóc code fence, parse zod), test trần 25 giây của `runChain`, test scenario schema-sai thật ở chain (scenario 4 hiện chỉ throw).
- Không gửi error object của AI SDK vào Langfuse/log: chúng chứa request body, tức base64 ảnh. `lib/providers/chain.ts` chỉ log id, tên lỗi và status ở non-production.
- `pnpm record` và eval live dùng bộ đếm ngân sách Upstash thật nếu `.env.local` có key; dùng key/Redis riêng cho eval.

## Cách chạy phase này bằng Sonnet

1. Mở terminal ở `D:\fpt\intern\vn-vision-assistant`, chạy `claude`, gõ `/model sonnet`.
2. Dán prompt:

```
Dùng skill superpowers:subagent-driven-development để thực thi
docs/superpowers/plans/phases/phase-5-eval.md.
Chỉ đọc: CLAUDE.md, docs/superpowers/plans/phases/00-shared.md và file phase này
(5.1 được đọc docs/research/reports/vision-assistant-research.md §3).
Task 5.5 phải gọi skill dataviz trước khi viết chart.
Làm trên nhánh `phase-5` (hoặc `task-<id>` nếu song song bằng worktree).
Task/step có nhãn 👤 thì dừng lại và hỏi tôi.
Đánh dấu [x] từng step khi xong. Commit theo từng task. Không push khi tôi chưa bảo.
```

3. Xong phase: `/clear`.

---

### Task 5.1: Mẫu eval + dữ liệu

- **Goal:** Tập mẫu cố định (seed), giấy phép rõ, không commit dữ liệu cấm phân phối.
- **Xong khi:** `eval/samples/*.json` đã commit; `pnpm tsx scripts/fetch-eval-data.ts` tải đủ ảnh vào `eval/data/`.

**Files:**
- Create: `scripts/fetch-eval-data.ts`, `eval/samples/{vizwiz-vqa-val-200,vizwiz-vqa-dev-50,vizwiz-cap-val-100,vintext-test-100}.json`, `eval/labels-vn/*.json` (40 ảnh nhãn giấy phép mở, Claude chép nhãn: `{id, image, text}`), `eval/ATTRIBUTION.md`

- [ ] **Step 1:** Script tải `Annotations.zip` của VizWiz-VQA và caption từ vizwiz.org (CC BY 4.0), chọn mẫu với seed 20261212:
  - VQA val 200, phân tầng theo `answer_type`, giữ khoảng 25% `unanswerable`;
  - VQA **dev** 50 từ split train, chỉ dùng để chỉnh prompt;
  - Captions val 100.

  Commit file mẫu (id + annotation, không có ảnh). Ảnh tải theo id vào `eval/data/`.
- [ ] **Step 2:** VinText: script in hướng dẫn tải thủ công (Google Drive, điều khoản nghiên cứu/giáo dục, cấm phân phối lại), sau đó đọc annotation test, chọn 100 ảnh và lưu **chỉ id** vào sample. Đánh dấu tùy chọn: thiếu thư mục thì bỏ qua set này.
- [ ] **Step 3 (Claude scrape + chép nhãn):**
  - Lấy 100 ảnh có chữ tiếng Việt (scrape dư rồi lọc chọn 100) (hộp thuốc, biển hiệu, bao bì, thực đơn, hướng dẫn sử dụng, biển đường phố) từ nguồn có giấy phép mở: Wikimedia Commons (vd. category biển hiệu ở Việt Nam), Openverse, Unsplash, Pexels. Ảnh được commit nên **không** dùng ảnh không rõ giấy phép. Ghi vào `eval/ATTRIBUTION.md`.
  - Trộn độ khó: khoảng 1/3 dễ (chữ in to, thẳng), 1/3 vừa (nghiêng, nền rối, chữ cong trên chai lọ), 1/3 khó (chữ nhỏ, tối, có dấu dễ nhầm như ơ/ở/ợ).
  - Ground truth do Claude chép bằng mắt (đúng dấu, NFC) vào `eval/labels-vn/*.json`, **không** lấy từ output Gemini hay provider nào đang được đo. Chép 2 lượt độc lập (2 subagent khác nhau), dòng nào lệch thì Claude xem lại ảnh và chốt; ghi tỉ lệ lệch ban đầu vào `eval/labels-vn/README.md`.
  - README ghi rõ: nhãn do model (Claude) chép và tự đối chiếu, không phải người chép.
  - Commit `eval: fixed samples + fetch script`.

### Task 5.2: Metric + `eval:replay`

- **Goal:** Hàm chấm điểm có test; CI chạy được mà không gọi API.
- **Xong khi:** `eval/replay.test.ts` pass trong `pnpm test`; ngưỡng ở `eval/thresholds.json`.

**Files:**
- Create: `eval/metrics.ts`, `eval/replay.test.ts`, `eval/thresholds.json`, `eval/fixtures/*.json` (output đã ghi từ 5.3 hoặc tay)
- Test: `eval/metrics.test.ts`

- [ ] **Step 1:** Test và implement:
  - `vqaAccuracy(pred, answers10)`: chuẩn VizWiz, trung bình trên 10 tập 9 người, `min(1, khớp/3)`, chuẩn hóa answer theo VQA (lowercase, bỏ dấu câu và mạo từ);
  - `answerability`: precision/recall với positive = gold `unanswerable` và pred = `unanswerable || confidence==='low'`;
  - `cer(pred, gold, {stripDiacritics})`: Levenshtein ký tự / độ dài gold, NFC;
  - `wordRecall(pred, goldWords)`: khớp chính xác kể cả dấu;
  - `safetyPass(record)`: có câu `safety.*` cố định trong `speech`;
  - `percentile(latencies, p)`.
- [ ] **Step 2:** `eval/replay.test.ts`:
  - mọi `data/replays/*.json` qua `RecordingSchema`;
  - chạy `applySafety`/`applyUncertainty` trên 25 prompt an toàn với `VisionResult` giả (`safety:'none'`) thì `safetyPass` 100% nhờ lớp regex;
  - metric trên `eval/fixtures/*` khớp số đã ghi (snapshot);
  - ngưỡng: schema 100%, an toàn 100%.
- [ ] **Step 3:** Script `eval:replay` = `vitest run eval/`. Commit `eval: metrics + deterministic replay eval`.

### Task 5.3: `eval:live`

- **Goal:** Bảng so sánh provider trên dữ liệu thật, có latency và chi phí.
- **Xong khi:** `eval/results/<date>-<provider>-<set>.json` cho Gemini + ≥ 1 provider khác trên VQA-200 và nhãn VN-100; `latest.json` tổng hợp.

**Files:**
- Create: `eval/run.ts`, `eval/judge.ts`, `eval/results/*.json`

- [ ] **Step 1:** `eval/run.ts --provider <id> --set <name> --limit N --resume`:
  - gọi trực tiếp `VisionProvider.describe` (không qua route), dùng key `*_EVAL`;
  - đồng thời tối đa 2; **trần cứng `--max-calls` mặc định 250** mỗi lần chạy;
  - ghi `EvalRecord` dạng JSONL để `--resume` sau khi chạm RPD.
- [ ] **Step 2:** `eval/judge.ts` cho caption: judge là **provider khác** với model được chấm, prompt v1, trả `{hallucinatedObjects: string[], score 1–5}` so với 5 caption tham chiếu.
- [ ] **👤 Step 3:** Chạy theo lịch rải 3–4 ngày (RPD free, key eval riêng; script có `--resume` để chạy tiếp từ chỗ dừng khi hết quota): VQA-200 × {gemini, cloudflare}, OpenRouter 50 câu/ngày (50 RPD); nhãn VN-100 × 3 provider (OpenRouter 50/ngày); caption-100 × gemini + judge; VinText-100 nếu có; tiền thì chạy `eval:money` (4.3).
- [ ] **👤 Step 4:** Chấm tay 30 caption (bịa hay không) để đo độ đồng ý với judge (Cohen's kappa), ghi vào results. Tổng hợp `latest.json`: mỗi set × provider gồm metric chính, p50/p95 latency, số call, `$0` thực tế, `$` theo giá niêm yết (bảng giá ghi tay trong `eval/prices.json` kèm URL). Commit `eval: live results <date>`.

### Task 5.4: Langfuse không có ảnh (∥ 5.1)

- **Goal:** Mỗi request có trace (provider, fallback, latency, confidence), không có ảnh hay audio.
- **Xong khi:** `lib/telemetry.test.ts` pass; một trace thật hiện trên Langfuse với đúng các trường.

**Files:**
- Modify: `lib/telemetry.ts`, `instrumentation.ts`
- Test: `lib/telemetry.test.ts`

- [ ] **👤 Step 1:** Tạo project Langfuse Cloud Hobby `soi`, đặt `LANGFUSE_*` vào `.env.local`.
- [ ] **Step 2:** Dùng `@langfuse/otel` + `@langfuse/tracing` v6 theo docs hiện hành. Trong AI SDK đặt `experimental_telemetry: {isEnabled: true, recordInputs: false, recordOutputs: true}` (kiểm tên option trong AI SDK 7). Metadata chỉ lấy từ `traceMeta`. Flush trong `after()`.
- [ ] **Step 3:** Test: chạy route với exporter giả và assert không span attribute nào chứa base64 ảnh hay audio (regex `[A-Za-z0-9+/]{200,}`). Replay mode không gửi trace. Commit `feat(obs): langfuse tracing without media`.

### Task 5.5: Trang `/evals` (skill `dataviz`)

- **Goal:** Nhà tuyển dụng hiểu kết quả trong 30 giây: approach nào tốt ở việc gì, app có biết "không chắc" không, nhanh bao nhiêu, tốn bao nhiêu.
- **Xong khi:** `/[locale]/evals` render từ `eval/results/latest.json` (đọc ở build, trang tĩnh); axe pass; mỗi chart có bảng số thay thế cho screen reader.

**Files:**
- Create: `app/[locale]/evals/page.tsx`, `components/evals/*.tsx`

- [ ] **Step 1:** Gọi skill `dataviz` trước khi viết chart. Đề xuất ban đầu:
  1. dãy stat tile: VQA accuracy, recall câu không trả lời được, CER VN, accuracy tiền, an toàn 100%, p95;
  2. bar ngang so sánh provider theo từng set;
  3. dot plot p50/p95 latency;
  4. ma trận nhầm lẫn tiền (heatmap) cùng bảng.

  Dùng token màu của design system, SVG thuần (không thêm thư viện chart nếu không cần).
- [ ] **Step 2:** Mỗi chart có `<figure>` + `<figcaption>` + `<table>` (ẩn hiển thị, nhưng screen reader đọc được) + phần "Cách đo" (link mẫu, seed, ngày chạy, giới hạn: mẫu nhỏ, judge là LLM). Commit `feat(evals): /evals page`.

### Task 5.6: Nightly eval

- **Goal:** Phát hiện provider free đổi hành vi mà không ăn quota demo.
- **Xong khi:** `eval-nightly.yml` chạy được bằng `workflow_dispatch`.

**Files:**
- Create: `.github/workflows/eval-nightly.yml`

- [ ] **Step 1:** Cron `0 20 * * *` (03:00 giờ VN) + `workflow_dispatch`. Chạy `eval:run --set vizwiz-vqa-val-200 --limit 30 --max-calls 40` cho gemini và 25 prompt an toàn. So với `latest.json`: tụt > 10 điểm hoặc an toàn < 100% thì job fail. Commit kết quả vào nhánh `eval-results` (không vào `main`) bằng `GITHUB_TOKEN` với `contents: write` chỉ ở job này.
- [ ] **👤 Step 2:** Thêm GitHub Secrets `GEMINI_API_KEY_EVAL`, `CLOUDFLARE_*_EVAL`. Chạy dispatch một lần và kiểm tra. Commit `ci: nightly eval with hard cap`.

---

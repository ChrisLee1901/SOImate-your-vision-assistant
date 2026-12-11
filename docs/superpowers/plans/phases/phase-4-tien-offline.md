# Phase 4: Nhận tiền VN + chế độ offline

> Plan tổng: `../2026-12-12-vn-vision-assistant.md` · Ràng buộc chung, kiểu dữ liệu: `00-shared.md` · Research: `docs/research/reports/vision-assistant-research.md` §2, §4, §6, §9 (task 4.1, 4.2 được phép đọc)

**Mục tiêu phase:** Bộ phân loại 9 mệnh giá + "không phải tiền" chạy trên máy (ONNX int8, khoảng 5 MB, ước lượng), không cần mạng, nói "chưa nhận ra" khi không chắc. App là PWA cài được, mở được khi offline với chế độ Tiền + Đọc chữ cơ bản (Tesseract `vie`).

**Phụ thuộc:** 4.1 không phụ thuộc gì (làm từ tuần 1); 4.2 cần 4.1; 4.3 cần 4.2 + 0.1; 4.4 cần 3.3.

**Song song:** 4.1–4.2 song song với Phase 1–2. 4.3 ∥ 3.3. 4.4 sau 3.3.

**Phase xong khi:** `pnpm eval:money` in accuracy trên test set (ảnh web khác domain với train); `public/models/vnd-mnv4s-int8.onnx` đã commit; Lighthouse báo PWA installable; ở chế độ máy bay vẫn mở app và nhận được tiền.

| Task | Nội dung | Ai làm |
|---|---|---|
| 4.1 | Dữ liệu: scrape web + Roboflow + Wikimedia, làm sạch, chia theo domain | 🤖 Sonnet tự làm hết (Step 4 chụp thêm là tùy chọn) |
| 4.2 | Train MobileNetV4-small (CPU máy nhà; Colab dự phòng) | 🤖 Sonnet viết `ml/`; 👤 Bạn chạy train (Step 4) |
| 4.3 | Export ONNX int8 + inference trong trình duyệt + `eval:money` | 🤖 Sonnet; 👤 Bạn đo trên điện thoại (Step 5) |
| 4.4 | PWA (Serwist) + Tesseract offline + chế độ offline | 🤖 Sonnet; 👤 Bạn test chế độ máy bay (Step 5) |

## Cách chạy phase này bằng Sonnet

1. Mở terminal ở `D:\fpt\intern\vn-vision-assistant`, chạy `claude`, gõ `/model sonnet`.
2. Dán prompt:

```
Dùng skill superpowers:subagent-driven-development để thực thi
docs/superpowers/plans/phases/phase-4-tien-offline.md.
Chỉ đọc: CLAUDE.md, docs/superpowers/plans/phases/00-shared.md và file phase này
(4.1, 4.2 được đọc docs/research/reports/vision-assistant-research.md §2 và §9).
Mỗi task theo superpowers:test-driven-development.
Làm trên nhánh `phase-4` (hoặc `task-<id>` nếu song song bằng worktree).
Task/step có nhãn 👤 thì dừng lại và hỏi tôi.
Đánh dấu [x] từng step khi xong. Commit theo từng task. Không push khi tôi chưa bảo.
```

3. Xong phase: `/clear`.

---

### Task 4.1: Dữ liệu tiền (Claude tự thu thập từ web)

- **Goal:** Có đủ ảnh 10 nhãn mà không cần người dùng chụp. Nhãn sạch, không rò rỉ giữa các split, test set là ảnh "đời thật" (chụp bằng điện thoại, có nhiễu), không phải ảnh scan đẹp.
- **Xong khi:** mỗi nhãn tiền khoảng 300 ảnh train+val sau khi lọc và khoảng 30 ảnh test, `none` 300–500 ảnh; ma trận điều kiện (bên dưới) mỗi mệnh giá phủ ≥ 80% ô, ô nào thiếu ghi vào `ml/out/data-report.md`; `ml/data/{train,val,test}/<label>/*.jpg`; `ml/data/manifest.csv` (file, label, source_url, source_domain, licence, phash, split); `data/ATTRIBUTION.md` liệt kê nguồn.

**Files:**
- Create: `ml/scrape.py`, `ml/clean.py`, `ml/split.py`, `ml/tests/test_split.py`, `ml/tests/test_clean.py`, `data/ATTRIBUTION.md`, `ml/data/` (gitignore, **không commit ảnh**; chỉ commit manifest chứa URL)

**Nhãn:** `1000, 2000, 5000, 10000, 20000, 50000, 100000, 200000, 500000, none`.

- [ ] **Step 1 (scrape, gọi skill `scrapling-official`):** `ml/scrape.py` tải ảnh theo truy vấn cho từng mệnh giá, cả VI và EN, cả hai mặt, ví dụ `"tờ 50000 đồng" mặt sau`, `"50000 VND banknote"`, `"tiền 50k cầm tay"`, `"vietnam 50000 dong polymer note photo"`. Nguồn theo thứ tự ưu tiên:
  1. Wikimedia Commons (category tiền Việt Nam, giấy phép ghi rõ);
  2. các bộ Roboflow trong research §2 (export qua Roboflow API/`roboflow` pip nếu trang web chặn, crop từ bbox);
  3. tìm ảnh Bing/DuckDuckGo/Google Images (≤ 1 request/giây, User-Agent định danh, cache, chỉ ảnh ≥ 224 px);
  4. khung hình từ video YouTube review/đếm tiền (`yt-dlp` + lấy 1 khung/giây) cho ảnh "đời thật".

  Lớp `none`: hóa đơn, vé xe, thẻ, tiền nước ngoài (USD, THB, CNY, KRW, JPY, LAK, KHR), tiền âm phủ/tiền in đồ chơi, bàn trống, ví, giấy in hoa văn, lì xì, phiếu quà tặng. Thêm ảnh từ bộ ảnh mở (COCO/Open Images val) cho đa dạng nền.

  **Ma trận điều kiện** (sinh truy vấn theo từng ô, VI + EN):
  - mặt trước / mặt sau; bản polymer (10k–500k) và bản giấy cotton (1k–5k), cả bản cũ còn lưu hành;
  - ánh sáng: ngày, tối, đèn vàng, ngược sáng, đèn flash lóa;
  - trạng thái: phẳng, gập đôi, gập tư, nhàu, rách nhẹ, bẩn/cũ, bị ghi chữ;
  - khung: cả tờ, nửa tờ, chỉ góc có số, cầm tay, nhiều tờ xòe quạt, xếp chồng, trong ví;
  - góc và khoảng cách: thẳng, nghiêng 30–60°, xa, rất gần, nhòe chuyển động;
  - nền: bàn gỗ, vải hoa văn, lòng bàn tay, quầy chợ.

  Nguồn "đời thật" nên lấy nhiều: video YouTube/TikTok đếm tiền, đổi tiền, review tiền polymer (lấy 1–2 khung/giây rồi lọc trùng), ảnh trên diễn đàn, chợ online. Chạy scrape theo từng đợt có cache và `--resume`, tôn trọng rate limit từng nguồn.
- [ ] **Step 2 (làm sạch, `ml/clean.py`):**
  - Loại trùng bằng perceptual hash (pHash, khoảng cách Hamming ≤ 6), loại ảnh < 224 px, ảnh có watermark lớn.
  - Kiểm nhãn tự động: lượt 1 dùng CLIP/SigLIP chạy CPU local (miễn phí, không tốn quota) để lọc ảnh không phải tiền và cụm sai nhãn; lượt 2 chạy Gemini (key **eval**, rải nhiều ngày theo RPD) cho ảnh còn nghi ngờ, hỏi "mệnh giá tờ tiền VN trong ảnh?" kèm JSON `{label, confidence}`. Ảnh nào nhãn truy vấn ≠ nhãn Gemini hoặc `confidence` thấp thì bỏ hoặc đưa vào `review/`.
  - Ảnh thuộc domain dành cho test **không** lọc bằng Gemini (nếu lọc thì phép so sánh model trên máy với Gemini ở 4.3 sẽ thiên vị Gemini); nhãn test do Claude soát bằng mắt.
  - Claude tự xem (đọc ảnh) contact sheet 1 lưới/nhãn để soát lỗi rõ. Ghi tỉ lệ ảnh bị loại vào `ml/out/data-report.md`.
  - Test: pHash dedupe gộp đúng 2 ảnh resize/nén khác nhau; ảnh lỗi định dạng bị bỏ, không làm crash.
- [ ] **Step 3 (chia split, `ml/split.py`):**
  - Chia **theo domain nguồn**, không chia ngẫu nhiên: ảnh test lấy từ các domain/video **không xuất hiện** trong train/val (chống rò rỉ cùng một bộ ảnh).
  - Test ưu tiên ảnh chụp điện thoại thật (khung YouTube, ảnh diễn đàn/mạng xã hội), không lấy ảnh scan nền trắng.
  - Không có pHash nào trùng giữa các split. In bảng đếm theo nhãn và split.
  - Test: split theo domain đúng; không trùng hash giữa split. Commit `data: banknote scrape + clean + split (manifest only)`.
- [ ] **Step 4 (tùy chọn, khuyến nghị, 👤 khoảng 15 phút):** Chụp thêm 3–5 ảnh mỗi mệnh giá có trong ví làm bộ `test-real` nhỏ, chỉ để kiểm chéo. Bỏ qua được; khi đó README ghi rõ "test set lấy từ web, chưa kiểm trên ảnh tự chụp".

> Giấy phép: ảnh scrape có bản quyền không rõ nên **chỉ dùng để train, không phân phối lại** (không commit ảnh, không đưa lên HF/Kaggle). Manifest giữ URL nguồn. Ghi việc này trong `data/ATTRIBUTION.md` và README.

### Task 4.2: Train MobileNetV4-small

- **Goal:** Checkpoint tốt nhất trên `val`, tái lập được bằng một lệnh.
- **Xong khi:** `ml/out/best.pt` + `ml/out/metrics.json` (val accuracy, confusion); test `ml/tests` pass.

**Files:**
- Create: `ml/pyproject.toml` (python 3.11; `torch` bản CPU, `timm`, `onnx`, `onnxruntime`, `pytest`), `ml/dataset.py`, `ml/train.py`, `ml/colab.ipynb` (dự phòng: clone repo, `uv run`), `ml/tests/test_dataset.py`, `ml/tests/test_train_smoke.py`

- [ ] **Step 1:** Test `dataset.py`: transform train có random resized crop (0,5–1), xoay ±20°, color jitter, blur; val/test chỉ resize 256 → center crop 224; nhãn map đúng `VND_LABELS`.
- [ ] **Step 2:** Test smoke: train 1 epoch trên 20 ảnh giả không lỗi và ghi được checkpoint.
- [ ] **Step 3:** `train.py`:
  - `timm.create_model('mobilenetv4_conv_small.e2400_r224_in1k', pretrained=True, num_classes=10)`;
  - 5 epoch chỉ train head (backbone đông cứng), sau đó mở 2 stage cuối thêm 10 epoch với lr nhỏ, AdamW, label smoothing 0,1;
  - lưu best theo val accuracy, ghi `metrics.json`; seed cố định.
- [ ] **👤 Step 4:** Chạy `uv run --project ml python ml/train.py` trên laptop (CPU). Quá 60 phút thì dùng `ml/colab.ipynb` trên Colab free (T4, phiên ≤ 12 giờ, giới hạn không công bố). Ghi thời gian train và máy vào `ml/out/metrics.json`. Commit `feat(ml): mobilenetv4-small banknote trainer` (không commit `ml/out/`).

### Task 4.3: ONNX int8 + inference trong trình duyệt

- **Goal:** `classifyNote()` chạy trên điện thoại ≤ 150 ms/khung (mục tiêu, phải đo); `eval:money` so sánh trên máy với Gemini.
- **Xong khi:** `public/models/vnd-mnv4s-int8.onnx` (≤ 8 MB); test pass; `eval/results/money-<date>.json` có cả 2 approach.

**Files:**
- Create: `ml/export.py`, `ml/tests/test_export.py`, `lib/money/{labels,classifier}.ts`, `eval/money.ts`
- Test: `lib/money/classifier.test.ts` (chạy bằng `onnxruntime-node` với cùng model)

- [ ] **Step 1:** `export.py`: `torch.onnx.export` (opset 17, input `1×3×224×224`) → `onnxruntime.quantization.quantize_dynamic` (QInt8). Test: output ONNX fp32 và PyTorch lệch ≤ 1e-3; int8 cho cùng nhãn top-1 trên ≥ 95% ảnh val.
- [ ] **Step 2:** `classifier.ts`:
  - load lazy `InferenceSession` (`executionProviders:['wasm']`);
  - tiền xử lý bằng canvas (resize 256, crop 224, chuẩn hóa ImageNet);
  - trả `{label, prob}` sau softmax.

  `MONEY_THRESHOLD` bắt đầu ở 0,85. Quét liên tục thì cần 2 khung liên tiếp cùng nhãn ≥ ngưỡng. `none` hoặc dưới ngưỡng thì "Chưa nhận ra" kèm gợi ý.
- [ ] **Step 3:** `eval/money.ts`:
  - chạy model trên `ml/data/test` bằng `onnxruntime-node`: accuracy, macro-F1, confusion, tỉ lệ "chưa nhận ra", **tỉ lệ nói sai mệnh giá khi đã vượt ngưỡng** (metric quan trọng nhất, mục tiêu ≤ 1%);
  - chạy Gemini (key eval) trên cùng 100 ảnh test lấy mẫu: prompt "Mệnh giá tờ tiền Việt Nam này là bao nhiêu? Trả JSON {label, confidence}";
  - ghi kết quả. Chọn lại ngưỡng trên **val** (không phải test) để đạt sai ≤ 1%, ghi lý do.
- [ ] **Step 4:** Nối vào mode `money` ở màn hình chính: kết quả `provider:'device'`, nói bằng `speakVnd`. Model tải khi lần đầu chọn mode Tiền, có thông báo "Đang tải bộ nhận tiền (5 MB)".
- [ ] **👤 Step 5:** Đo trên 1 Android tầm trung và 1 iPhone: thời gian tải lần đầu, latency trung bình 20 khung. Ghi vào `docs/spikes.md`. Commit `feat(money): on-device banknote classifier + eval`.

### Task 4.4: PWA + offline

- **Goal:** Cài được lên home screen; tắt mạng vẫn mở được và dùng Tiền + Đọc chữ cơ bản.
- **Xong khi:** `e2e/offline.spec.ts` pass (Playwright `context.setOffline(true)` sau khi SW đã cài); 👤 test chế độ máy bay đạt.

**Files:**
- Create: `app/manifest.ts`, `app/sw.ts`, `lib/ocr/tesseract.ts`, `e2e/offline.spec.ts`
- Modify: `next.config.ts` (Serwist cho Turbopack theo README `@serwist/turbopack`; header `/sw.js` `Cache-Control: no-cache`)

- [ ] **Step 1:** `manifest.ts`: tên Soi, `display:'standalone'`, `start_url:'/vi'`, icon 192/512 + maskable, `theme_color` lấy từ design system.
- [ ] **Step 2:** `sw.ts` (Serwist):
  - precache shell và `public/audio/**`;
  - runtime cache `CacheFirst` cho `/models/*.onnx`, tệp WASM của onnxruntime và tesseract, `vie.traineddata`;
  - **không** cache `/api/*`.
- [ ] **Step 3:** `readOffline()`: Tesseract.js worker với lang `vie` hoặc `eng`, tự host file lang và core trong `public/` (không gọi CDN để offline chạy được). Kết quả gán `confidence:'low'` mặc định và kèm câu "Đọc offline có thể sai dấu".
- [ ] **Step 4:** Màn hình chính khi `!navigator.onLine`: `describe`/`ask` bị tắt kèm lý do đọc được; `read` dùng `readOffline`; `money` vẫn chạy. Viết `e2e/offline.spec.ts`: lần 1 vào online, chọn mode Tiền (để tải model); lần 2 offline, reload trang, chụp ảnh tiền fixture và thấy mệnh giá.
- [ ] **👤 Step 5:** Trên Android: cài PWA, bật chế độ máy bay, mở app, nhận tờ 20.000₫, đọc một nhãn in to. Ghi kết quả vào `docs/spikes.md`. Commit `feat(pwa): serwist offline + tesseract fallback`.

---

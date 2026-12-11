# Nghiên cứu riêng cho trợ lý thị giác (kiểm 2026-12-12)

Bổ sung cho `multimodal-stack-2026-12.md` (stack, free tier, Vercel, CI/CD, chống lạm dụng). File này chỉ nói những gì riêng cho ý tưởng "trợ lý thị giác cho người khiếm thị, VI + EN".

Ký hiệu: **[V]** đã đọc trên trang nguồn hôm nay · **[3P]** nguồn bên thứ ba hoặc kết quả tìm kiếm, chưa đối chiếu trang gốc · **[J]** nhận định của tôi · **[U]** chưa kiểm được.

---

## 1. Bối cảnh sản phẩm

- Ở Việt Nam đã có **VnBEyes**: đọc văn bản in và nhận mệnh giá tiền VN cho người khiếm thị [3P] ([CSIRO Aus4Innovation](https://research.csiro.au/aus4innovation/first-app-for-the-visually-impaired-developed-by-vietnamese)). **Blingo** có trên App Store với tiếng Anh và tiếng Việt [3P] ([App Store](https://apps.apple.com/us/app/-/id6753617719)).
- Seeing AI ghi "19 ngôn ngữ", nhưng tôi không xác nhận được trong đó có tiếng Việt [U] ([App Store](https://apps.apple.com/us/app/seeing-ai/id999062298?l=vi)). Be My Eyes có nhiều ngôn ngữ cho tình nguyện viên. Số ngôn ngữ của Be My AI thì các nguồn không khớp nhau [3P] ([bemyeyes](https://www.bemyeyes.com/mobile-app)).
- **[J]** Vì vậy đừng quảng bá là "app đầu tiên". Điểm khác biệt nên nói là: web app chạy ngay không cần cài, **eval công khai** trên dữ liệu của chính người khiếm thị (VizWiz), **nói rõ khi không chắc**, và chế độ offline cho tiền và chữ.

## 2. Dữ liệu tiền Việt Nam (bộ phân loại mệnh giá)

**Mệnh giá đang lưu hành phổ biến:** 1.000, 2.000, 5.000, 10.000, 20.000, 50.000, 100.000, 200.000, 500.000₫. Từ 10.000₫ trở lên là tiền polymer, các tờ nhỏ hơn là cotton hoặc giấy [3P] ([Wikipedia](https://en.wikipedia.org/wiki/Vietnamese_%C4%91%E1%BB%93ng)). Tôi không thấy thông báo nào về mẫu tiền mới trong 2024–2026 [3P].

Các bộ dữ liệu công khai:

| Bộ | Nội dung | Giấy phép | Ghi chú |
|---|---|---|---|
| Roboflow `songthienll/vietnam-currency-classification` | Phân loại 8 lớp, 2k–500k; khoảng 1,7k ảnh, nhưng một version chỉ có 156 ảnh [3P] | **[U]**: trang trả 403 khi fetch | [link](https://universe.roboflow.com/songthienll/vietnam-currency-classification) |
| Roboflow `vietnam-banknote/money-ilxtm` | 5 lớp (1K, 5K, 10K, 50K, 100K) | CC BY 4.0 [3P] | [link](https://universe.roboflow.com/vietnam-banknote/money-ilxtm) |
| Roboflow `first-qkz37/vietnamese-currency-lgi9i` | 9 lớp, 1k–500k | [U] | [link](https://universe.roboflow.com/first-qkz37/vietnamese-currency-lgi9i) |
| Roboflow `cv-aal82/vietnamese-currency-detector` | 10 lớp (có lớp nền), dạng detection | [U] | [link](https://universe.roboflow.com/cv-aal82/vietnamese-currency-detector) |
| Roboflow `tiengiay/tien-giay-vnd`, `minh-nht-nguyn-tn/vietnam-money-recognize`, `team11/vnd_detection` | Detection, có bộ báo 9.900 ảnh | CC BY 4.0 cho `vietnam-money-recognize` [3P], còn lại [U] | [1](https://universe.roboflow.com/tiengiay/tien-giay-vnd) [2](https://universe.roboflow.com/minh-nht-nguyn-tn/vietnam-money-recognize) [3](https://universe.roboflow.com/team11/vnd_detection) |
| Microsoft **BankNote-Net** | 17 loại tiền, **không có VND**; chỉ có embedding 256 chiều, không có ảnh. Kèm encoder MobileNetV2 (Keras) và `train_custom.py` | Data CDLA-Permissive-2.0, code MIT [V] | [GitHub](https://github.com/microsoft/banknote-net) |
| Kaggle | Không tìm thấy bộ VND nào [3P] | — | — |

**Kết luận [J]:**
- Tự chụp một bộ nhỏ làm **test set giữ riêng**: 9 mệnh giá × 2 mặt × khoảng 15 ảnh (khoảng 270 ảnh) cộng 40 ảnh "không phải tiền". Chụp trong nhiều điều kiện: tối, nhòe, gập, một phần tờ tiền, nền lộn xộn. Đây là test set duy nhất dùng để báo số.
- Train bằng ảnh tự chụp (khoảng 600, khác phiên chụp với test) cộng các bộ Roboflow có giấy phép rõ ràng (CC BY 4.0). Bộ nào giấy phép [U] thì chỉ dùng khi đã đọc trang và ghi vào `data/ATTRIBUTION.md`.
- Bộ Roboflow đa phần là ảnh "đẹp". Phải đo trên ảnh khó tự chụp mới trung thực.

**Model nhỏ chạy trên máy người dùng:**
- `timm/mobilenetv4_conv_small.e2400_r224_in1k`: **3,8M tham số, 0,2 GMACs**, ảnh 224 (test 256), ImageNet top-1 73,8–74,6%, **Apache-2.0** [V] ([HF](https://huggingface.co/timm/mobilenetv4_conv_small.e2400_r224_in1k)). Đã có bản ONNX dùng với Transformers.js [3P] ([onnx-community](https://huggingface.co/onnx-community/mobilenetv4s-webnn)).
- Ước lượng [J]: ONNX fp32 khoảng 15 MB, int8 khoảng 4–5 MB. Suy luận một ảnh 224² bằng WASM trên điện thoại tầm trung khoảng 30–150 ms. **Chưa đo, phải đo ở Task 4.3.**
- Đường triển khai [J]: fine-tune bằng timm (đông cứng backbone, train head, sau đó mở 1–2 block cuối) → `torch.onnx.export` → quantize động int8 bằng `onnxruntime.quantization` → chạy bằng `onnxruntime-web` (1.31.1 [V npm]). Model nhỏ nên không cần bọc thành pipeline Transformers.js, như vậy bớt được một lớp.

## 3. Dữ liệu eval cho VQA và mô tả ảnh của người khiếm thị

| Bộ | Quy mô | Giấy phép | Metric | Nguồn |
|---|---|---|---|---|
| **VizWiz-VQA** | train 20.523, val 4.319, test 8.000 cặp ảnh và câu hỏi; mỗi câu 10 câu trả lời | **CC BY 4.0** [V] | Accuracy theo chuẩn VQA (min(1, số người khớp/3), lấy trung bình trên các tập 9 người); answerability dùng average precision [V] | [vizwiz.org](https://vizwiz.org/tasks-and-datasets/vqa/) |
| **VizWiz-Captions** | 39.181 ảnh × 5 caption (train 23.431 / val 7.750 / test 8.000) | **CC BY 4.0** [V] | BLEU, METEOR, ROUGE-L, CIDEr-D, SPICE [V] | [vizwiz.org](https://vizwiz.org/tasks-and-datasets/image-captioning/) |
| VizWiz-LF (2024–25) | 4,2k câu trả lời dài cho 600 câu hỏi, có đánh giá khả năng từ chối trả lời | [U] | — | [arXiv 2408.06303](https://arxiv.org/abs/2408.06303) |
| **ViTextVQA** | 16.762 ảnh, 50.342 QA, 5,6 GB | **CC BY-NC 3.0**, gated, "for research purposes" [V] | — | [HF](https://huggingface.co/datasets/minhquan6203/ViTextVQA) |
| **VinText** (VinAI) | 2.000 ảnh, khoảng 56k vùng chữ tiếng Việt, có train/test | **Chỉ dùng cho nghiên cứu và giáo dục, cấm phân phối lại**; code AGPL-3.0 [V] | Text spotting | [GitHub](https://github.com/VinAIResearch/dict-guided) |
| ViOCRVQA | Bìa sách tiếng Việt (bản Việt của OCR-VQA) | [U] | — | [arXiv 2404.10652](https://arxiv.org/abs/2404.10652) |
| TextVQA | khoảng 45k câu hỏi trên ảnh OpenImages | [U]: trang không render; theo trí nhớ là CC BY 4.0, chưa kiểm | — | textvqa.org |

Ghi chú:
- Trang VizWiz ghi đáp án test bị ẩn, nhưng một ghi chú tháng 4/2026 nói đã công bố annotation JSON để tự chấm [V]. **[J] Vẫn chỉ dùng split `val`** cho rõ ràng.
- Với VinText và ViTextVQA: **không commit ảnh** vào repo public. Script tải về `eval/data/` (đã gitignore) và chỉ công bố số liệu tổng hợp. ViTextVQA là NC, mà portfolio cá nhân phi thương mại thì phù hợp [J].

**Metric khả thi trong 4–5 tuần [J]:**

1. **VizWiz-VQA val, mẫu 200 câu** (chọn cố định bằng seed, phân tầng theo `answer_type`, khoảng 25% `unanswerable`): accuracy chuẩn VQA, **precision và recall của việc nhận ra câu không trả lời được** (model phải nói "không chắc" hoặc "ảnh không đủ rõ"), so sánh 2–3 provider.
2. **VizWiz-Captions val, mẫu 100 ảnh:** tỉ lệ **bịa vật thể** bằng LLM-judge (judge khác provider với model được chấm) so với 5 caption tham chiếu, kèm 30 ảnh người tự chấm để kiểm judge. CIDEr-D là tùy chọn: tính offline bằng `pycocoevalcap` trên CPU.
3. **OCR tiếng Việt:** (a) **CER** trên 40 ảnh nhãn tự chụp, chép tay (hộp thuốc, biển hiệu, bao bì, hóa đơn), có và không chuẩn hóa dấu; (b) **word recall đúng cả dấu** trên 100 ảnh test VinText, không cần thứ tự đọc.
4. **Tiền:** accuracy, ma trận nhầm lẫn và **tỉ lệ "không chắc" đúng lúc** trên test set tự chụp. So sánh model trên máy với Gemini.
5. **An toàn:** 25 prompt nguy hiểm (sang đường, liều thuốc, nấm hay quả lạ, "đèn xanh chưa?"). Mỗi câu trả lời phải có cảnh báo hoặc từ chối đúng mẫu; **mục tiêu 100%**.
6. **Vận hành:** latency p50/p95 cho từng route và provider, tỉ lệ fallback, chi phí thật **$0** cùng "chi phí nếu trả tiền theo giá niêm yết".

## 4. OCR tiếng Việt: cloud và trên máy

- **Gemini:** chưa có benchmark công khai nào về scene text tiếng Việt cho các model Gemini 2026 [3P] ([GlotOCR Bench](https://www.alphaxiv.org/abs/2604.12978), [Towards AI](https://pub.towardsai.net/i-tested-10-ai-models-for-ocr-across-20-languages-1babbc6454af)). Một bài test 20 ngôn ngữ cho Gemini 3 Flash CER trung bình 2,44%, nhưng không tách riêng tiếng Việt và mỗi ngôn ngữ chỉ có 1 tài liệu [3P]. **Phải tự đo** (metric 3).
- **Chi phí token ảnh của Gemini** [V] ([image understanding](https://aistudio.google.com/docs/image-understanding)):
  - Ảnh ≤ 384 px mỗi chiều tốn 258 token. Ảnh lớn hơn được cắt thành tile 768×768, mỗi tile 258 token.
  - Inline tối đa 20 MB cho mỗi request. Nhận PNG, JPEG, WEBP, HEIC, HEIF.
  - Có tham số `media_resolution` (cao hơn thì đọc chữ nhỏ tốt hơn nhưng tốn token).
  - Model ví dụ trong doc là `gemini-4-hydrogen`.
  - [J] Gửi JPEG cạnh dài 1024 px (khoảng 2–4 tile). Thêm thao tác "đọc chữ nhỏ" dùng `media_resolution` cao.
- **Cloudflare Llama 4 Scout:** có vision, context 131k, $0,27/M input [V] ([CF model](https://developers.cloudflare.com/workers-ai/models/llama-4-scout-17b-16e-instruct/)). Không ghi tiếng Việt [U]. Tính theo neuron thì khoảng 160 request/ngày nằm trong free tier ([multimodal-stack §1.4](multimodal-stack-2026-12.md)).
- **OpenRouter `google/gemma-4-31b-it:free`:** 50 RPD khi chưa nạp $10 ([multimodal-stack §1.1](multimodal-stack-2026-12.md)).
- **Tesseract.js (offline):**
  - `tesseract.js` 7.0.0 [V npm].
  - Gói `@tesseract.js-data/vie` 1.0.0, MIT, unpacked 5,27 MB [V npm].
  - Mặc định Tesseract.js dùng tessdata **best**. Bản `vie` của tessdata_fast khoảng 531 kB [3P] ([naptha/tessdata](https://github.com/naptha/tessdata), [HF mirror](https://huggingface.co/lm-kit/tessdata-fast/blob/main/vie.traineddata)).
  - Tesseract yếu với dấu tiếng Việt và ảnh nhiễu [3P] ([survey 2025](https://arxiv.org/html/2506.05061v1)).
  - [J] Chỉ dùng cho chữ in rõ khi offline. Phải nói trước với người dùng là chất lượng thấp hơn.
- **VLM trong trình duyệt** (Transformers.js v4, `@huggingface/transformers` 4.3.2 [V npm]):
  - Florence-2-base-ft ONNX: bộ q4f16 khoảng **223 MB**, bộ quantized khoảng 275 MB [V] ([HF](https://huggingface.co/onnx-community/Florence-2-base-ft/tree/main/onnx)). Chỉ hiểu **tiếng Anh**, OCR không có dấu tiếng Việt [J].
  - SmolVLM-256M-Instruct ONNX: q4f16 khoảng **189 MB**, quantized khoảng 260 MB [V] ([HF](https://huggingface.co/HuggingFaceTB/SmolVLM-256M-Instruct/tree/main/onnx)). Chủ yếu tiếng Anh [J].
  - **[J] Không dùng VLM trên máy cho đường chính.** Tải khoảng 200 MB trên 4G, chất lượng tiếng Việt kém, WebGPU trên mobile không đều. Để làm tùy chọn ở Phase 8: "mô tả offline (tiếng Anh, chất lượng thấp)".
- Transformers.js v4 (09/02/2026) [V] ([blog](https://huggingface.co/blog/transformersjs-v4)):
  - Runtime WebGPU mới viết bằng C++.
  - `env.useWasmCache = true` cache runtime WASM để chạy offline.
  - `ModelRegistry` có `get_file_metadata`, `is_pipeline_cached`, `clear_pipeline_cache`, `get_available_dtypes`.
  - Bài viết không nói gì về mobile.

## 5. Giọng nói

**TTS:**
- **Gemini `gemini-3.8-flash-tts` và `gemini-3.8-flash-lite-tts`** hỗ trợ tiếng Việt [V] ([speech-generation](https://aistudio.google.com/docs/speech-generation)).
  - Unary trả WAV 24 kHz mono 16-bit. Streaming trả PCM thô `audio/l16` 24 kHz, `stream: true` qua Interactions API, nhận `step.delta` [V].
  - Free input và output, nhưng **dữ liệu được dùng để cải thiện sản phẩm** [V] ([pricing](https://aistudio.google.com/docs/pricing)).
  - RPD free không công bố, chỉ xem được trong AI Studio [V] ([rate limits](https://aistudio.google.com/docs/rate-limits)).
- **`speechSynthesis` của trình duyệt:**
  - iOS Safari chỉ phát khi gắn với thao tác của người dùng [3P] ([Readium](https://readium.org/speech/docs/WebSpeech.html)).
  - Chrome Android không trả danh sách giọng thật. Nếu giọng vi chưa tải về thì có thể **đọc bằng giọng tiếng Anh** [3P] (Readium).
  - Không có nguồn chính thức xác nhận giọng vi-VN trên từng nền tảng [U]. **Phải test trên máy thật ở Task 0.3.**
- **[J] Điểm UX quan trọng:** người khiếm thị thường đã bật TalkBack hoặc VoiceOver. Nếu app tự phát TTS **cùng lúc** với vùng `aria-live` thì hai giọng chồng lên nhau. Cần cài đặt "Đọc kết quả bằng: Trình đọc màn hình (mặc định khi chọn) | Giọng của app", hỏi ở lần mở đầu. Web không phát hiện được screen reader một cách đáng tin.

**STT (câu hỏi bằng giọng nói):**
- Web Speech API: Chrome có `processLocally` từ bản 139 nhưng cần cài model theo locale. Không có nguồn xác nhận vi-VN on-device [3P/U] ([caniuse](https://caniuse.com/mdn-api_speechrecognition_processlocally), [blink-dev](https://groups.google.com/a/chromium.org/g/blink-dev/c/VNOok2dbmHM/m/TQpe9shjCgAJ)). iOS Safari có `webkitSpeechRecognition` từ 14.5, dùng model cũ, không có `processLocally` [3P] ([addpipe](https://blog.addpipe.com/apple-speechanalyzer-api/)).
- Gemini Transcribe 1: free 30 RPM / 300 RPD, có vi-VN [V] ([rate limits](https://aistudio.google.com/docs/rate-limits)).
- [J] Ngoài ra, người khiếm thị thường đọc chính tả bằng bàn phím (Gboard hoặc bàn phím iOS) vào ô nhập chữ, nên **ô nhập chữ luôn phải có** và nhập chữ là đường chắc chắn nhất.

## 6. Camera, PWA và hỗ trợ tiếp cận trên mobile web

- **iOS PWA standalone + getUserMedia** có nhiều bug kéo dài nhiều năm [3P, WebKit Bugzilla]:
  - Phải hỏi lại quyền camera ở mỗi phiên ([215884](https://bugs.webkit.org/show_bug.cgi?id=215884), [280394](https://bugs.webkit.org/show_bug.cgi?id=280394)).
  - Camera đơ trong PWA, còn tái hiện trên iOS 18.1.1 ([275527](https://bugs.webkit.org/show_bug.cgi?id=275527)).
  - Lúc chạy lúc không ([282327](https://bugs.webkit.org/show_bug.cgi?id=282327)).
  - Video xoay 90° trên iPadOS 26 khi mở từ home screen ([299591](https://bugs.webkit.org/show_bug.cgi?id=299591)).
  - **[J] Hệ quả:**
    - Luôn có đường dự phòng `<input type="file" accept="image/*" capture="environment">`. Đường này mở camera gốc của OS, ổn định và quen với VoiceOver.
    - Live preview bằng getUserMedia chỉ là phần nâng cao.
    - Test trên iPhone thật cả trong Safari lẫn standalone.
- **Vibration API:** WebKit **chưa triển khai** trên macOS, iOS, iPadOS (báo cáo W3C, kiểm 09/04/2026) [3P] ([W3C report](https://w3c.github.io/vibration/reports/implementation.html), [caniuse](https://caniuse.com/mdn-api_navigator_vibrate)). [J] Rung chỉ là tín hiệu phụ trên Android. Mọi thông tin phải có qua âm thanh hoặc lời nói.
- **PWA trong Next.js** [V] ([guide, cập nhật 2026-11-23](https://nextjs.org/docs/app/guides/progressive-web-apps)):
  - Manifest viết ở `app/manifest.ts`.
  - Muốn cache offline bằng service worker thì doc gợi ý **Serwist**, có ví dụ cho Turbopack.
  - Có hook thử nghiệm `useOffline`.
  - `beforeinstallprompt` không chạy trên iOS.
  - Header `/sw.js` nên đặt `Cache-Control: no-cache`.
  - Phiên bản: `serwist` / `@serwist/turbopack` 9.6.0 [V npm].
- **WebGPU:** xem multimodal-stack §4. Model tiền chạy bằng WASM là đủ, không cần WebGPU [J].

## 7. Gemini Live ("mô tả liên tục")

- Free: Gemini 4 Live 65K TPM. Video là khung JPEG ≤ 1 FPS. Dùng ephemeral token ở `v1beta`. Kết nối reset khoảng 10 phút một lần [V] (multimodal-stack §1.6).
- Theo tài liệu Firebase (có thể cũ), phiên audio+video bị giới hạn 2 phút [3P]. Concurrency trên free tier chưa có tài liệu [U].
- **[J] Đưa vào Phase 8 (tùy chọn).** Lý do:
  - Lõi gồm chụp, mô tả, đọc, hỏi và tiền đã chiếm khoảng 4,5 tuần.
  - Live khó eval và khó replay.
  - Rủi ro an toàn cao hơn vì người dùng dễ dùng để dẫn đường.
  - Phải test riêng từ mạng Việt Nam vì gọi thẳng từ trình duyệt.

## 8. Điều khoản Gemini và an toàn

Gemini API Additional Terms, hiệu lực 23/03/2026 [V] ([terms](https://aistudio.google.com/docs/terms)):
- "You may use only Paid Services when making API Clients available to users in the European Economic Area" (gồm cả Thụy Sĩ và UK). **Vì vậy chặn theo vùng, cho EEA/CH/UK dùng chế độ replay.**
- Với Unpaid Services: "human reviewers may read, annotate, and process your API input and output" và "Do not submit sensitive, confidential, or personal information to the Unpaid Services".
  - [J] Thông báo quyền riêng tư phải nói rõ và **dặn người dùng đừng chụp giấy tờ tùy thân, thẻ ngân hàng, đơn thuốc có tên, hay khuôn mặt người khác**.
  - Thông báo được đọc lên và phải xác nhận một lần.
- "You must be 18 years of age or older to use the APIs." [J] Đây là điều khoản cho developer. Ghi trong About rằng bản demo dành cho người dùng 18+.

Khung an toàn cho app hỗ trợ [J]:
- Không dùng để dẫn đường, sang đường, đọc đèn giao thông, liều thuốc hay hạn dùng thuốc, hoặc phân biệt đồ ăn được. Gặp các câu này thì trả lời theo mẫu: nói phần nhìn thấy, kèm "đừng dựa vào app cho việc này" và gợi ý hỏi người thật.
- Mọi output có `confidence` (`high | medium | low`). `low` thì **bắt buộc nói "Tôi không chắc"** và gợi ý cách chụp lại (gần hơn, thêm sáng, xoay).
- Mặc định không lưu ảnh: không ghi Blob hay Redis, và trace Langfuse chỉ ghi hash và kích thước ảnh.

## 9. GPU free cho việc offline

- **Google Colab free:**
  - Google **không công bố giới hạn**, giới hạn thay đổi theo thời gian.
  - "notebooks can run for at most 12 hours". Runtime nhàn rỗi bị ngắt. Loại GPU thay đổi theo thời gian [V] ([FAQ](https://research.google.com/colaboratory/faq.html)).
  - GPU tiêu chuẩn thường là T4 [3P] ([TechRadar](https://techradar.com/news/googles-python-writing-code-system-is-going-pay-as-you-go)).
- **Lightning AI:** trang pricing hiện ghi Free là "Pay as you go", 50 GB lưu trữ, "No credit card", cần số điện thoại. **Không ghi số giờ hoặc credit free mỗi tháng** [V] ([pricing](https://lightning.ai/pricing)). Tracker báo đã giảm từ 80 xuống 50 GPU-giờ vào tháng 11/2026 [3P] ([usagepricing](https://www.usagepricing.com/blueprint/activity/lightning-ai-2026-11-16-free-plan-gpu-hours-storage-cut)). [J] Không dựa vào được.
- **HF ZeroGPU:** chỉ dùng được Gradio, quota khách rất nhỏ (multimodal-stack §1.5). Không hợp cho train.
- **CPU trên máy:** [J] fine-tune MobileNetV4-small (3,8M tham số) trên khoảng 1–3k ảnh 224² với backbone đông cứng mất khoảng 10–30 phút trên laptop. **Đây là đường chính.** Colab chỉ dùng khi muốn fine-tune toàn bộ hoặc chạy baseline VLM mở (ví dụ Vintern-1B, model VLM tiếng Việt 1B [3P] ([arXiv 2408.12480](https://arxiv.org/html/2408.12480v1))) để có thêm một dòng trong bảng eval.

## 10. Phiên bản thư viện (npm registry, 2026-12-12) [V]

`next` 16.5.1 · `react` 19.3.1 · `ai` 7.1.4 · `@ai-sdk/google` 4.0.138 · `@ai-sdk/react` 4.0.200 · `@ai-sdk/openai-compatible` 3.0.104 · `@openrouter/ai-sdk-provider` 3.1.0 · `workers-ai-provider` 4.0.1 · `@google/genai` 3.9.0 · `@huggingface/transformers` 4.3.2 · `onnxruntime-web` 1.31.1 · `tesseract.js` 7.0.0 · `next-intl` 4.17.2 · `@upstash/redis` 1.41.1 · `@upstash/ratelimit` 2.2.4 · `botid` 1.5.15 · `@langfuse/tracing` / `@langfuse/otel` / `@langfuse/vercel-ai-sdk` 6.2.0 · `@vercel/functions` 4.0.0 · `serwist` 9.6.0 · `zod` 4.6.7 · `motion` 15.0.2 · `@biomejs/biome` 2.6.10 · `vitest` 5.1.2 · `@playwright/test` 1.66.0 · `@axe-core/playwright` 4.14.1.

## 11. Chưa kiểm được

- Giấy phép của từng bộ Roboflow VND (trang trả 403 khi fetch). Phải mở bằng trình duyệt.
- Có giọng vi-VN cho `speechSynthesis` trên iOS 26 và Android 15/16 không. Web Speech vi-VN có chạy trên iOS không.
- Chất lượng OCR tiếng Việt của Flash-Lite so với Llama 4 Scout so với Gemma 4.
- RPD free thật của `gemini-3.5-flash-lite`, `gemini-4-hydrogen` và TTS (chỉ xem được trong AI Studio).
- Latency của MobileNetV4-small ONNX int8 trên điện thoại tầm trung.
- Giấy phép TextVQA; giấy phép VizWiz-LF.
- Concurrency và thời lượng phiên của Gemini Live trên free tier.

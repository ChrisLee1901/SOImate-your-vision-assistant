# Spikes

## Provider (task 0.2)

Ngày chạy: 2026-12-12. Ảnh: `e2e/fixtures/label-vn.jpg` (nhãn giả, có đáp án chữ). Mỗi model 5 lượt `generateObject` (AI SDK 7.1.4, schema zod `{speech, confidence, unanswerable}`, prompt "Đọc toàn bộ chữ, giữ dấu", timeout 30 s, `maxRetries: 0`). Cả 6 model id trong plan đều **có thật** (liệt kê qua `models.list` / Cloudflare search / OpenRouter `/models`), không phải thay id. Lưu ý `ai@7` đánh dấu `generateObject` và part `image` là deprecated: dùng `generateText` + `output` và part `file` khi viết `lib/providers`.

| Provider | Model id | Ảnh OK? | JSON schema OK? | Latency p50 (5 lượt) | RPD | Dấu tiếng Việt |
|---|---|---|---|---|---|---|
| Gemini (`@ai-sdk/google`) | `gemini-3.5-flash-lite` | Có | Có, 5/5 | 1314 ms (779 đến 2471) | 500 (RPM 15, TPM 250K) | Đúng dấu, đủ mọi dòng. Lỗi nhỏ: 1/5 lượt bỏ `°` ("40 N"), 4/5 lượt đọc `40°N` thành "40 độ N", lượt còn lại thành "40 N" (không lượt nào giữ `°`) |
| Gemini | `gemini-4-hydrogen` | Có | Có, 4/5 (1 lượt quá 30 s) | 10065 ms (4918 đến 10525, 1 timeout) | 20 (RPM 5) | Đúng dấu, giữ `40°N` chuẩn nhất. Quá chậm so với timeout vision 12 s |
| Cloudflare (REST OpenAI-compat, `@ai-sdk/openai-compatible`) | `@cf/meta/llama-4-scout-17b-16e-instruct` | Có (đọc được ảnh khi gọi không schema) | **Không dùng được**: `response_format` JSON schema trả `speech: "Vietnamese"` 10/10 lượt (hai lần chạy), không đọc chữ | 1763 ms (lần 2), 1447 ms (lần 1) | chưa đọc (Neurons/ngày; spec §7 ước ~160 req/ngày trên 10k neurons) | Khi gọi text thường: dấu đúng gần hết, nhưng có lỗi chữ (một lượt "NUỐC MẮM"); trả markdown. Ép JSON bằng prompt (không `response_format`) chạy được, kèm khối ```json cần bóc |
| OpenRouter (`@ai-sdk/openai-compatible`) | `google/gemma-4-31b-it:free` | Chưa kiểm chứng | Chưa kiểm chứng | n/a, 0/5 thành công | chưa đọc (spec §7: 50 RPD) | Chưa có dữ liệu |
| Gemini API (`@ai-sdk/google`), thử thêm 2 lượt | `gemma-4-31b-it` | Có | 1/2 (lượt lỗi: "could not parse the response") | 25816 ms và 28787 ms (lượt lỗi) | 14.4K (RPM 30, TPM 16K) | Đúng dấu, đủ mọi dòng, giữ `40°N`. Quá chậm cho timeout 12 s |

Chi tiết lỗi:
- OpenRouter `google/gemma-4-31b-it:free`: 5/5 lượt HTTP 429 "temporarily rate-limited upstream" (`provider_name: Google AI Studio`, `limit_source: upstream_provider_shared_pool`), kể cả khi gọi tay không schema. Thử 1 lượt `google/gemma-4-26b-a4b-it:free`: cũng 429. Model free của OpenRouter dùng chung pool upstream nên hay bị nghẽn; chưa biết nó đọc ảnh tốt không. Cần chạy lại sau (đừng dựa vào nó làm tầng tin cậy duy nhất).
- Lần chạy đầu (có `maxRetries` mặc định = 2) mỗi lượt OpenRouter bị thử 3 lần nên đã tốn thêm lượt.
- Bằng chứng (trích từ `spikes/out/vision-cf.json` trước khi xóa spike): 5/5 lượt trả `{"speech":"Vietnamese","confidence":"high","unanswerable":false}`, latency 1391 đến 1869 ms. Lượt đầu (`vision.json`) cũng 5/5 như vậy. Các nhận xét một lượt ("NUỐC MẮM", markdown) chỉ in ra console, không lưu.
- Cloudflare lượt đầu chạy với prompt thuần; lượt thứ hai thêm `.describe()` cho `speech` vẫn ra "Vietnamese". Kết luận: tầng Cloudflare phải gọi không `response_format`, ép JSON bằng prompt rồi bóc khối code và parse zod (parse lỗi thì chuyển provider kế, đúng luật 6).

- Kiểm tra thêm (cuối task): OpenRouter `google/gemma-4-31b-it:free` 1 lượt, `maxRetries: 0`: vẫn 429 sau 982 ms ("temporarily rate-limited upstream"). Gemma qua Gemini API: `models.list` có `gemma-4-31b-it` và `gemma-4-26b-a4b-it`; 31B nhận ảnh nhưng không có JSON mode tin cậy (1/2 lượt parse lỗi) và chậm 26 đến 29 s. Chưa thử 26B.
- Ghi chú SDK: `ai@7` đánh dấu `generateObject` và part `image` là deprecated (dùng `generateText` + `output` và part `file`).

### Cách gọi TTS/STT

- SDK `@google/genai@3.9.0` mặc định API version `v1`, cho 404/400 với các model này. Phải đặt `new GoogleGenAI({ apiKey, httpOptions: { apiVersion: "v1beta" } })`.
- **TTS** `gemini-3.8-flash-lite-tts`: dùng `ai.models.generateContent` (không cần Interactions API) với `config: { responseModalities: ["AUDIO"], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: "Kore" } } } }`. Phản hồi `inlineData.mimeType` là `audio/wav`: dữ liệu base64 **đã là file WAV** (header RIFF), không cần tự bọc header PCM. Câu tiếng Việt 22 từ: tổng 3561 ms, 296 KB. `generateContentStream`: byte đầu sau 1046 ms, tổng 1921 ms, 266 KB. REST thô `POST /v1beta/models/gemini-3.8-flash-lite-tts:generateContent` với `generationConfig.speechConfig` cũng chạy (2.9 đến 3.2 s cho câu ngắn). Không truyền `speechConfig` vẫn có giọng mặc định.
- **STT** `gemini-transcribe-1` (và `gemini-3.5-transcribe`): cũng `generateContent`, part `inlineData` `audio/wav` kèm prompt "Transcribe this Vietnamese audio. Keep diacritics.". Kết quả tốt: "Trước mặt bạn có một chai nước mắm 40 độ đạm, dung tích 500 ml, giá 45.000đ." (đúng dấu, nhưng **chuẩn hóa số/đơn vị**: "bốn mươi" thành "40", "năm trăm mililít" thành "500 ml", "bốn mươi lăm nghìn đồng" thành "45.000đ"). 1280 ms (`gemini-transcribe-1`), 1388 ms (`gemini-3.5-transcribe`). Máy không có ffmpeg nên **chưa thử webm/opus**: clip thử là WAV tổng hợp từ TTS (giọng máy, không phải giọng người thật), cần thử lại với bản ghi webm/opus thật từ `MediaRecorder` ở Task 2.x. SDK in cảnh báo "non-text parts audioTranscription"; lấy `response.text` là đủ.

### Hạn mức free (AI Studio, project `soi-demo`, người dùng đọc)

| Model | RPM | TPM | RPD |
|---|---|---|---|
| `gemini-3.5-flash-lite` | 15 | 250K | 500 |
| `gemini-4-hydrogen` | 5 | n/a | 20 |
| `gemini-3.8-flash-lite-tts` | 3 | 10K | **10** |
| `gemini-3.8-flash-tts`, `3.1-flash-tts`, `2.5-flash-tts` | n/a | n/a | 10 mỗi model |
| `gemini-3.5-transcribe` | 3 | n/a | 25 |
| `gemini-transcribe-1` | 30 | n/a | 300 |
| Gemma 4 31B, Gemma 4 26B (qua Gemini API) | 30 | 16K | 14.4K mỗi model |

Cloudflare Neurons/ngày và OpenRouter RPD: chưa đọc (dùng ước tính spec §7). Độ tự nhiên TTS (`tts.wav`, người dùng chấm): 3.5/5.

### Kết luận (chốt)

- Vision chính: `gemini-3.5-flash-lite` (p50 1.3 s, schema 5/5, dấu đúng, 500 RPD). `gemini-4-hydrogen` đúng dấu nhất nhưng p50 10 s và chỉ 20 RPD: không dùng làm mặc định.
- Fallback: Gemini → Cloudflare (gọi không `response_format`, ép JSON bằng prompt rồi parse zod) → OpenRouter (429 vẫn còn, không tin cậy) → replay. Thứ tự spec giữ nguyên.
- Ứng viên fallback thêm: Gemma 4 31B/26B qua cùng key Gemini có 14.4K RPD, 30 RPM, nhưng 26 đến 29 s mỗi lượt và JSON không ổn định: chỉ hợp với tác vụ không gấp, không đạt timeout vision 12 s. Chưa đưa vào chuỗi.
- Provider làm hỏng dấu: không ai mất dấu nặng; Cloudflare Llama 4 Scout có lỗi chữ ("NUỐC") và `response_format` hỏng.
- **Phát hiện chính, lệch spec §7:** Gemini TTS chỉ 10 RPD (spec §7 giả định 300). Không thể làm đường TTS chính. Đề xuất: `speechSynthesis` của thiết bị là mặc định (iPhone có giọng `Linh (vi-VN)`, xem bảng thiết bị bên dưới), Gemini TTS chỉ là nâng cấp hiếm dùng. Người dùng quyết định có sửa spec §7 hay không (chưa sửa spec).
- STT: `gemini-transcribe-1` (300 RPD, RPM 30) là đường chính; `gemini-3.5-transcribe` (25 RPD) dự phòng.
- `BUDGET_*` mặc định (≈ 80% RPD): `BUDGET_GEMINI_VISION=400`, `BUDGET_GEMINI_STT=240`, `BUDGET_GEMINI_TTS=8`, `BUDGET_CF_VISION=120`, `BUDGET_OR_VISION=40` (hai giá trị cuối theo spec §7, chưa kiểm chứng). Lưu ý RPM của TTS chỉ 3.
- Bằng chứng gốc (đã gom ở trên): 5 lượt mỗi model, lỗi 429 OpenRouter, Cloudflare trả `"speech":"Vietnamese"` 10/10.

### Còn treo

- STT với webm/opus thật từ `MediaRecorder`: chưa thử (máy không có ffmpeg), làm ở Task 2.2.
- Đọc Neurons/ngày Cloudflare và RPD OpenRouter từ console, thử lại OpenRouter sau.

## Thiết bị (task 0.3)

Thiết bị: iPhone (1 máy, iOS chưa ghi số bản). Chưa có Android. Cốc Cốc (WebKit bên thứ ba) và Safari cho kết quả khác nhau ở STT. Ngày test: 2026-12-12.

| Ô | iPhone Safari (tab) | iPhone standalone (Add to Home Screen) |
|---|---|---|
| (a) `getUserMedia` environment + chụp | Chạy, 480×640 JPEG 49 KB | Chạy, vẫn **hỏi quyền lại** |
| (b) `<input capture>` | Chạy, 768×1024 JPEG 202 KB | Chạy |
| (c) Giọng vi-VN | Có `Linh (vi-VN)`, tổng 223 giọng | Chạy |
| (d) `SpeechRecognition` vi-VN | Cốc Cốc: lỗi `not-allowed`. Safari: ghi âm/nhận được, nhưng **không có chỉ báo mic bật/tắt** (người test không biết lúc nào đang nghe) | Chạy như tab |
| (e) `navigator.vibrate` | Không hỗ trợ (iOS) | Không hỗ trợ |
| (f) `role="status"` + VoiceOver | **Không nghe thấy gì** khi cập nhật sau 1 s | Không nghe thấy gì |
| Android Chrome / TalkBack | Chưa test (không có máy) | Chưa test |

### Kết luận cho Task 2.x và 3.3

1. **Camera:** mặc định `getUserMedia` (chạy trên iOS cả tab lẫn standalone). `<input capture>` là phương án dự phòng khi bị từ chối quyền. Standalone hỏi quyền lại mỗi lần mở, nên UI phải nói rõ lý do xin quyền và chịu được việc bị từ chối.
2. **Giọng vi-VN:** iPhone có `Linh (vi-VN)`. Chrome trả danh sách giọng rỗng lần gọi đầu, phải nghe `voiceschanged` hoặc thử lại.
3. **STT bằng Web Speech vi-VN:** dùng được trong Safari, **không dùng được** trong trình duyệt bên thứ ba (Cốc Cốc báo `not-allowed`). Không thể dựa vào Web Speech làm đường duy nhất: giữ `/api/stt` (ghi âm ở client) làm phương án chính hoặc dự phòng.
4. **Chỉ báo mic (bắt buộc ở 2.2 và 3.3):** người dùng phải biết mic đang mở hay tắt. Cần nút bật/tắt có nhãn trạng thái ("Đang nghe…" / "Đã dừng") trong vùng `role="status"`, kèm âm báo ngắn khi bắt đầu và kết thúc (không chỉ rung, vì iOS không có `vibrate`).
5. **Vùng live (`role="status"`) không đủ trên iOS VoiceOver:** cập nhật sau 1 s không được đọc (cần kiểm lại với VoiceOver bật chắc chắn khi làm 3.5). Chế độ `readout: 'app'` (TTS của app) phải là đường chắc chắn trên iOS; `'screenreader'` chỉ đáng tin sau khi test tay ở 3.5.
6. **Rung:** chỉ là tín hiệu phụ, iOS không hỗ trợ. Không có thông tin nào chỉ truyền bằng rung (đúng luật CLAUDE.md).
7. **Standalone:** dùng được trên iOS (camera, input, giọng, STT như tab). Chỉ có điểm khác là hỏi quyền lại.

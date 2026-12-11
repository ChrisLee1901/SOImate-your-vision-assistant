# Spikes

## Provider (task 0.2)

Ngày chạy: 2026-12-12. Ảnh: `spikes/fixtures/label-vn.jpg` (nhãn giả, có đáp án chữ). Mỗi model 5 lượt `generateObject` (AI SDK 7.1.4, schema zod `{speech, confidence, unanswerable}`, prompt "Đọc toàn bộ chữ, giữ dấu", timeout 30 s, `maxRetries: 0`). Cả 6 model id trong plan đều **có thật** (liệt kê qua `models.list` / Cloudflare search / OpenRouter `/models`), không phải thay id. Lưu ý `ai@7` đánh dấu `generateObject` và part `image` là deprecated: dùng `generateText` + `output` và part `file` khi viết `lib/providers`.

| Provider | Model id | Ảnh OK? | JSON schema OK? | Latency p50 (5 lượt) | RPD | Dấu tiếng Việt |
|---|---|---|---|---|---|---|
| Gemini (`@ai-sdk/google`) | `gemini-3.5-flash-lite` | Có | Có, 5/5 | 1314 ms (779 đến 2471) | (chờ 👤 Step 4) | Đúng dấu, đủ mọi dòng. Lỗi nhỏ: 1/5 lượt bỏ `°` ("40 N"), 4/5 lượt đọc `40°N` thành "40 độ N", lượt còn lại thành "40 N" (không lượt nào giữ `°`) |
| Gemini | `gemini-4-hydrogen` | Có | Có, 4/5 (1 lượt quá 30 s) | 10065 ms (4918 đến 10525, 1 timeout) | (chờ 👤 Step 4) | Đúng dấu, giữ `40°N` chuẩn nhất. Quá chậm so với timeout vision 12 s |
| Cloudflare (REST OpenAI-compat, `@ai-sdk/openai-compatible`) | `@cf/meta/llama-4-scout-17b-16e-instruct` | Có (đọc được ảnh khi gọi không schema) | **Không dùng được**: `response_format` JSON schema trả `speech: "Vietnamese"` 10/10 lượt (hai lần chạy), không đọc chữ | 1763 ms (lần 2), 1447 ms (lần 1) | (chờ 👤 Step 4) | Khi gọi text thường: dấu đúng gần hết, nhưng có lỗi chữ (một lượt "NUỐC MẮM"); trả markdown. Ép JSON bằng prompt (không `response_format`) chạy được, kèm khối ```json cần bóc |
| OpenRouter (`@ai-sdk/openai-compatible`) | `google/gemma-4-31b-it:free` | Chưa kiểm chứng | Chưa kiểm chứng | n/a, 0/5 thành công | (chờ 👤 Step 4) | Chưa có dữ liệu |

Chi tiết lỗi:
- OpenRouter `google/gemma-4-31b-it:free`: 5/5 lượt HTTP 429 "temporarily rate-limited upstream" (`provider_name: Google AI Studio`, `limit_source: upstream_provider_shared_pool`), kể cả khi gọi tay không schema. Thử 1 lượt `google/gemma-4-26b-a4b-it:free`: cũng 429. Model free của OpenRouter dùng chung pool upstream nên hay bị nghẽn; chưa biết nó đọc ảnh tốt không. Cần chạy lại sau (đừng dựa vào nó làm tầng tin cậy duy nhất).
- Lần chạy đầu (có `maxRetries` mặc định = 2) mỗi lượt OpenRouter bị thử 3 lần nên đã tốn thêm lượt.
- Bằng chứng (trích từ `spikes/out/vision-cf.json` trước khi xóa spike): 5/5 lượt trả `{"speech":"Vietnamese","confidence":"high","unanswerable":false}`, latency 1391 đến 1869 ms. Lượt đầu (`vision.json`) cũng 5/5 như vậy. Các nhận xét một lượt ("NUỐC MẮM", markdown) chỉ in ra console, không lưu.
- Cloudflare lượt đầu chạy với prompt thuần; lượt thứ hai thêm `.describe()` cho `speech` vẫn ra "Vietnamese". Kết luận: tầng Cloudflare phải gọi không `response_format`, ép JSON bằng prompt rồi bóc khối code và parse zod (parse lỗi thì chuyển provider kế, đúng luật 6).

### Cách gọi TTS/STT

- SDK `@google/genai@3.9.0` mặc định API version `v1`, cho 404/400 với các model này. Phải đặt `new GoogleGenAI({ apiKey, httpOptions: { apiVersion: "v1beta" } })`.
- **TTS** `gemini-3.8-flash-lite-tts`: dùng `ai.models.generateContent` (không cần Interactions API) với `config: { responseModalities: ["AUDIO"], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: "Kore" } } } }`. Phản hồi `inlineData.mimeType` là `audio/wav`: dữ liệu base64 **đã là file WAV** (header RIFF), không cần tự bọc header PCM. Câu tiếng Việt 22 từ: tổng 3561 ms, 296 KB. `generateContentStream`: byte đầu sau 1046 ms, tổng 1921 ms, 266 KB. REST thô `POST /v1beta/models/gemini-3.8-flash-lite-tts:generateContent` với `generationConfig.speechConfig` cũng chạy (2.9 đến 3.2 s cho câu ngắn). Không truyền `speechConfig` vẫn có giọng mặc định.
- **STT** `gemini-transcribe-1` (và `gemini-3.5-transcribe`): cũng `generateContent`, part `inlineData` `audio/wav` kèm prompt "Transcribe this Vietnamese audio. Keep diacritics.". Kết quả tốt: "Trước mặt bạn có một chai nước mắm 40 độ đạm, dung tích 500 ml, giá 45.000đ." (đúng dấu, nhưng **chuẩn hóa số/đơn vị**: "bốn mươi" thành "40", "năm trăm mililít" thành "500 ml", "bốn mươi lăm nghìn đồng" thành "45.000đ"). 1280 ms (`gemini-transcribe-1`), 1388 ms (`gemini-3.5-transcribe`). Máy không có ffmpeg nên **chưa thử webm/opus**: clip thử là WAV tổng hợp từ TTS (giọng máy, không phải giọng người thật), cần thử lại với bản ghi webm/opus thật từ `MediaRecorder` ở Task 2.x. SDK in cảnh báo "non-text parts audioTranscription"; lấy `response.text` là đủ.

### Kết luận tạm (chưa chốt, chờ RPD)

- Vision chính: `gemini-3.5-flash-lite` (nhanh, schema ổn, dấu đúng). `gemini-4-hydrogen` chính xác hơn chút nhưng p50 10 s gần chạm timeout 12 s, chỉ nên dùng cho mode đọc chữ nếu cần, không làm mặc định.
- Fallback: Cloudflare (nhanh, nhưng phải ép JSON bằng prompt và đọc chữ kém hơn) rồi OpenRouter (đang 429, chưa tin cậy), rồi replay. Thứ tự Gemini → Cloudflare → OpenRouter → replay trong spec giữ nguyên.
- Provider làm hỏng dấu: chưa thấy ai mất dấu nặng; Cloudflare Llama 4 Scout có lỗi chữ ("NUỐC") và `response_format` hỏng.
- `BUDGET_*` mặc định: chưa chốt, cần RPD.

### Việc còn lại cho 👤

- [ ] Step 4: nghe `spikes/out/tts.wav` (file local, đã gitignore) chấm độ tự nhiên 1 đến 5: ____
- [ ] Step 4: AI Studio → Rate limits của project `soi-demo`: điền RPM/RPD vào cột RPD cho `gemini-3.5-flash-lite`, `gemini-4-hydrogen`, `gemini-3.8-flash-lite-tts`, `gemini-transcribe-1`; Cloudflare (Neurons/ngày) và OpenRouter (free-tier RPD) từ console.
- [ ] Sau đó Step 5: chốt `BUDGET_*` (≈ 80% RPD), xóa `spikes/` (giữ ảnh, chuyển sang `e2e/fixtures/`), và thử lại OpenRouter + STT webm/opus thật.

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

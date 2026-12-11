# Xu hướng 30 ngày (2026-11-11 → 2026-12-11): app AI đa phương thức

Tóm tắt từ `~/Documents/Last30Days/multimodal-ai-app-projects-voice-vision-image-text-raw-v3.md` (last30days v3.28.0; nguồn có dữ liệu: Reddit, HN, TikTok, GitHub; YouTube lỗi). Mẫu nhỏ và nhiều tiếng ồn nên chỉ dùng để định hướng cách kể chuyện trong README, không dùng làm bằng chứng thị trường.

## Điều rút ra cho Soi

1. **Chỉ "chạy trong trình duyệt bằng WebGPU" thì không còn mới.** Bài Show HN "AI tools that run in browser via WebGPU with no uploads" (40 điểm) có comment top: *"half the things on show hn can be described as 'AI tools that run in browser via WebGPU with no uploads'"*, và một comment khác: *"'with no uploads' is so slop core"* ([HN](https://offlaneai.com/)). Vì vậy model trên máy (tiền, OCR offline) là **tính năng phụ có lý do cụ thể** (riêng tư, mất mạng, $0), không phải tiêu đề.
2. **Tín hiệu tuyển dụng là kỹ thuật vận hành chứ không phải framework.** Các bài tổng hợp portfolio 2026 nhấn mạnh retry/backoff, **cost cap, guardrail, tracing** và eval (AI Agents Kit, Landed, Codebasics, trong phần WebSearch bổ sung của file raw). TikTok "Stop building basic chatbots", có nhắc dự án OCR + structured output + validation ([TikTok](https://www.tiktok.com/@legitalgorithmswithpeter/video/7716623022509018381); xem file raw, cụm "5 portfolio projects").
3. **VLM nhỏ chạy trên điện thoại đang được nói nhiều** (LFM2-VL-450M, SmolVLM-256M trong trình duyệt "works offline after 200MB–4GB download"; [TikTok](https://www.tiktok.com/@mindonchip0/video/7717351711207066902), phần HN trong file raw). Con số 200 MB trở lên khớp với số đo Florence-2 và SmolVLM ở `reports/vision-assistant-research.md` §4, nên VLM trên máy chỉ để ở phase tùy chọn.
4. **Hạ tầng WebGPU tiếp tục chín:** ExecuTorch WebGPU ([PyTorch blog](https://pytorch.org/blog/executorch-webgpu-pytorch-models-on-the-gpu-in-the-browser/)), Futhark WebGPU ([blog](https://futhark-lang.org/blog/2026-12-04-webgpu.html)), webgpu-torch đọc safetensors ([issue](https://github.com/praeclarum/webgpu-torch/issues/63)). Không cần dùng trong dự án, nhưng đáng nhắc một dòng trong README.
5. **Model đa phương thức open-weight mới** (MiniMax-M4, 569 điểm HN, [GitHub](https://github.com/MiniMax-AI/MiniMax-M4), [HN](https://news.ycombinator.com/item?id=50748680)) bị nghi "benchmaxed" ([HN](https://news.ycombinator.com/item?id=50748727)). Đây là lý do nên **tự eval trên dữ liệu thật của người khiếm thị** thay vì trích benchmark của nhà cung cấp.
6. **Giới hạn free không minh bạch** là chủ đề hay gặp: "neither publishes exact numbers" ([TikTok](https://www.tiktok.com/@everyday.ai.official/video/7716209624348822807)), "AI Subscription Index" ([Reddit](https://www.reddit.com/r/OpenAI/comments/1yii6o0/the_ai_subscription_index_which_plan_gets_you_the/)). Điều này khớp với việc Gemini không công bố RPD free. App nên **hiện ngân sách còn lại trong ngày** cho minh bạch.
7. Gemini Transcribe 1 được giới thiệu trên blog và TikTok ([blog](https://themodernaiguide.blogspot.com/2026/12/gemini-transcribe-1-in-2026-turn-8.html), [TikTok](https://www.tiktok.com/@modernaiguidepk/video/7718101097885322527)), nên dùng làm STT dự phòng là hợp lý.

## Không áp dụng

Qwen-SVG (chưa có weights), các bài TikTok giải thích "multimodal là gì", các bài Reddit bị xóa.

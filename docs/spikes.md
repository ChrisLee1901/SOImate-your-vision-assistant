# Spikes

## Provider (task 0.2)

| Provider | Model id | Latency | RPD (AI Studio) | Nhận ảnh |
|---|---|---|---|---|
| | | | | |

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

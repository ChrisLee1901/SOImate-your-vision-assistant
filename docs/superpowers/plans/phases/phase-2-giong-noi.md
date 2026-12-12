# Phase 2: Giọng nói (TTS + STT, VI/EN)

> Plan tổng: `../2026-12-12-vn-vision-assistant.md` · Ràng buộc chung, kiểu dữ liệu: `00-shared.md` · Spec: `../../specs/2026-12-12-vn-vision-assistant-design.md` (§5, §7)

**Mục tiêu phase:** Kết quả được đọc lên bằng giọng tự nhiên (Gemini TTS), có dự phòng `speechSynthesis` rồi đến screen reader. Câu hỏi nhập bằng giọng nói (Web Speech rồi đến Gemini Transcribe), luôn có ô nhập chữ. Có chế độ đọc `screenreader | app` để không có hai giọng chồng nhau.

**Phụ thuộc:** 1.1 (schema), 1.2 (cổng), 0.3 (kết luận thiết bị)

**Song song:** 2.1 ∥ 2.2; 2.3 sau 2.1. Cả phase song song với 3 và 4.

**Phase xong khi:** test `tts-client`, `stt-client`, `speak-vnd`, route `/api/tts` và `/api/stt` pass; demo tay trên 1 Android: chụp → nghe tiếng Việt.

| Task | Nội dung | Ai làm |
|---|---|---|
| 2.1 | `/api/tts` + `speak()` + `speakVnd()` + audio hệ thống | 🤖 Sonnet |
| 2.2 | `listen()` (Web Speech) + `/api/stt` (Gemini Transcribe) | 🤖 Sonnet |
| 2.3 | Chế độ đọc + dừng đọc + cài đặt | 🤖 Sonnet; 👤 Bạn test với TalkBack (Step 3) |

## Ghi chú từ Phase 1 (finding đã chốt)

- TTS free chỉ 10 RPD và RPM 3 (`docs/spikes.md`): `speechSynthesis` của thiết bị là đường chính, Gemini TTS chỉ là nâng cấp hiếm dùng. `BUDGET_GEMINI_TTS` mặc định trong code là 8 (spec §7 ghi 300, chưa sửa).
- STT chính là `gemini-transcribe-1` (300 RPD). Chưa thử với webm/opus thật từ `MediaRecorder`: kiểm ở 2.2.
- Route TTS/STT đi theo đúng khuôn `app/api/vision/route.ts`: BotID → ratelimit → validate → geo → DEMO_ONLY → chain. `limit(ip, 2)` cho weight; `limit()`, `budget.*` có thể ném lỗi khi Redis sập, route phải bắt và trả replay chứ không trả 500; `verifyHuman` ném lỗi thì 403 ở production.
- Câu hỏi STT vẫn đi qua `detectRestricted`. Từ khóa traffic/identity thay cả câu trả lời bằng cảnh báo cố định (xem `applySafety`).
- Replay hiện chưa có audio (`Recording.audio` tùy chọn). Audio ghi ở 2.1 Step 5; `pnpm record` đã có (`scripts/record.ts`).

## Cách chạy phase này bằng Sonnet

1. Mở terminal ở `D:\fpt\intern\vn-vision-assistant`, chạy `claude`, gõ `/model sonnet`.
2. Dán prompt:

```
Dùng skill superpowers:subagent-driven-development để thực thi
docs/superpowers/plans/phases/phase-2-giong-noi.md.
Chỉ đọc: CLAUDE.md, docs/superpowers/plans/phases/00-shared.md, docs/spikes.md và file phase này.
Mỗi task theo superpowers:test-driven-development.
Làm trên nhánh `phase-2` (hoặc `task-<id>` nếu song song bằng worktree).
Task/step có nhãn 👤 thì dừng lại và hỏi tôi.
Đánh dấu [x] từng step khi xong. Commit theo từng task. Không push khi tôi chưa bảo.
```

3. Xong phase: `/clear`.

---

### Task 2.1: TTS (∥ 2.2)

- **Goal:** `speak(text, locale, readout)` phát được trong ≤ 1,5 s với câu ngắn, kể cả khi Gemini lỗi.
- **Xong khi:** test pass; `/api/tts` trả `audio/wav`.

**Files:**
- Create: `app/api/tts/route.ts`, `lib/speech/tts-client.ts`, `lib/speech/speak-vnd.ts`, `public/audio/{vi,en}/*.wav` (câu hệ thống: "Đang xem", "Không có mạng"…), `scripts/gen-system-audio.ts`
- Test: `app/api/tts/route.test.ts`, `lib/speech/tts-client.test.ts`, `lib/speech/speak-vnd.test.ts`

- [x] **Step 1:** Test `speakVnd`: `50000, vi` → "năm mươi nghìn đồng"; `500000, en` → "five hundred thousand dong"; `1000, vi` → "một nghìn đồng". Chỉ cần 9 mệnh giá ở `VND_LABELS`, dùng bảng tra (không viết bộ đọc số tổng quát).
- [x] **Step 2:** Route `/api/tts`:
  - cổng như vision, `weight` 1;
  - body `{text ≤ 600, locale}`;
  - gọi `gemini-3.8-flash-lite-tts` theo cách đã chốt ở 0.2, chọn một voice cố định cho mỗi locale;
  - trả WAV (`Cache-Control: private, max-age=0`); lỗi hoặc hết ngân sách thì 204 kèm header `x-soi-tts: fallback`.

  Test với mock `@google/genai`.
- [x] **Step 3:** `tts-client.speak`:
  - `readout==='screenreader'` thì không phát gì (vùng live tự đọc);
  - `'app'` thì fetch `/api/tts` → `new Audio(blobURL)`;
  - 204, lỗi hoặc offline thì `speechSynthesis` với voice `lang` bắt đầu bằng `vi`/`en`; **không có voice đúng ngôn ngữ thì không phát** (tránh giọng Anh đọc tiếng Việt) và trả `'no_voice'` để UI nhắc bật screen reader.

  `stopSpeaking()` dừng cả hai. Test bằng mock `fetch`, `Audio`, `speechSynthesis`.
- [ ] **Step 4:** (đã viết `scripts/gen-system-audio.ts` + `pnpm gen:audio`, có throttle 21 s, bỏ qua file đã có, `--limit N`; PHẦN CHẠY thật chưa làm vì quota Gemini TTS 10 RPD: chạy dần vài lượt mỗi ngày rồi commit WAV) `scripts/gen-system-audio.ts` sinh WAV cho khoảng 12 câu hệ thống mỗi locale (chạy một lần, commit file). Câu hệ thống phát từ file tĩnh, không gọi API.
- [ ] **Step 5:** (đã thêm cờ `--audio --limit N` vào `scripts/record.ts`, throttle + resumable; PHẦN CHẠY lại 10 cảnh chưa làm vì quota TTS 10 RPD) Mở rộng `scripts/record.ts`: ghi WAV cho `speech` của mỗi recording vào `public/replay/<id>/<mode>-<locale>.wav`. Chạy lại cho 10 cảnh. Commit `feat(speech): gemini tts + fallbacks + system audio`.

### Task 2.2: STT (∥ 2.1)

- **Goal:** `listen(locale)` trả câu hỏi dạng chữ, không phụ thuộc một API duy nhất.
- **Xong khi:** test pass; trên Android nói "đây là món gì" ra đúng chữ.

**Files:**
- Create: `lib/speech/stt-client.ts`, `app/api/stt/route.ts`
- Test: `lib/speech/stt-client.test.ts`, `app/api/stt/route.test.ts`

- [x] **Step 1:** Route `/api/stt`:
  - cổng như vision;
  - body `{audio base64 ≤ 300 KB, mime, locale}`;
  - kiểm magic bytes webm (`1A 45 DF A3`), mp4 (`ftyp` ở offset 4) và wav (`RIFF`);
  - gọi `gemini-transcribe-1` với hint ngôn ngữ;
  - trả `{text}`.

  Hết ngân sách thì 429 `budget_exhausted`. Test với mock.
- [x] **Step 2:** `listen()`:
  - Web Speech có (theo kết luận 0.3) thì dùng `lang` `vi-VN`/`en-US`, `interimResults:false`, timeout 15 s;
  - không có hoặc lỗi `not-allowed` / `language-not-supported` thì `MediaRecorder` (ưu tiên `audio/webm;codecs=opus`, iOS dùng `audio/mp4`), tự dừng sau 15 s hoặc khi bấm lại, rồi POST `/api/stt`.

  Trả chuỗi đã `normalize('NFC')`.
- [x] **Step 3:** Test với mock `SpeechRecognition`, `MediaRecorder`, `fetch`: nhánh Web Speech OK; nhánh fallback; huỷ giữa chừng thì reject `AbortError`. Commit `feat(speech): stt via web speech + gemini transcribe`.

### Task 2.3: Chế độ đọc

- **Goal:** Người dùng screen reader không bị hai giọng chồng nhau; người không dùng screen reader vẫn nghe được.
- **Xong khi:** test pass; 👤 test TalkBack đạt.

**Files:**
- Create: `components/ReadoutSetting.tsx`, `lib/speech/readout.ts` (đọc/ghi localStorage, mặc định `null` = chưa hỏi)
- Test: `lib/speech/readout.test.ts`

- [x] **Step 1:** `ReadoutSetting` là radiogroup 2 lựa chọn (nhãn i18n `readout.screenreader`, `readout.app`). Dùng ở Onboarding (3.4) và `/settings`.
- [ ] **Step 2:** Bấm vào vùng kết quả hoặc nút "Dừng" thì `stopSpeaking()`. Chụp ảnh mới cũng dừng câu đang đọc.
  - Ghi chú: nối dây hoãn sang Task 3.3 (ResultRegion/CaptureButton chưa tồn tại). Key `readout.stop` đã có sẵn trong messages.
- [ ] **👤 Step 3:** (chỉ test trên iPhone, dùng VoiceOver thay TalkBack; làm ở Task 3.5 khi đã có `ResultRegion` + `ReadoutSetting` gắn vào trang, vì hiện chưa có UI nào gọi `speak()`) Bật TalkBack. Ở chế độ `screenreader`, xác nhận chỉ nghe TalkBack đọc. Chuyển sang `app` và tắt TalkBack, xác nhận nghe giọng Gemini. Ghi kết quả vào `docs/spikes.md`. Commit `feat(speech): readout mode`.

---

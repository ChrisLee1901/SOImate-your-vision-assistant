// Fixed system sentences, played from static files in public/audio/<locale>/<id>.wav (no API at runtime).
export const SYSTEM_SENTENCES = {
  vi: {
    looking: "Đang xem",
    reading: "Đang đọc chữ",
    listening: "Đang nghe",
    thinking: "Đang suy nghĩ",
    offline: "Không có mạng",
    retry: "Có lỗi, hãy thử lại",
    rate_limited: "Bạn thử nhiều quá, hãy đợi một lát",
    budget_exhausted: "Hôm nay đã hết lượt, đang dùng bản mẫu",
    camera_denied: "Chưa có quyền dùng camera",
    mic_denied: "Chưa có quyền dùng micro",
    not_recognized: "Chưa nhận ra",
    ready: "Sẵn sàng",
  },
  en: {
    looking: "Looking",
    reading: "Reading the text",
    listening: "Listening",
    thinking: "Thinking",
    offline: "No connection",
    retry: "Something went wrong, please try again",
    rate_limited: "Too many tries, please wait a moment",
    budget_exhausted: "Out of requests for today, using sample answers",
    camera_denied: "Camera permission is missing",
    mic_denied: "Microphone permission is missing",
    not_recognized: "Not recognized",
    ready: "Ready",
  },
} as const;

export type Locale = keyof typeof SYSTEM_SENTENCES;

export const audioPath = (locale: Locale, id: string) => `public/audio/${locale}/${id}.wav`;

/** Files still to generate (skips existing = resumable), capped at `limit` because Gemini TTS is 10 RPD. */
export function pending(exists: (path: string) => boolean, limit: number) {
  const out: { locale: Locale; id: string; text: string; path: string }[] = [];
  for (const locale of ["vi", "en"] as const) {
    for (const [id, text] of Object.entries(SYSTEM_SENTENCES[locale])) {
      const path = audioPath(locale, id);
      if (!exists(path)) out.push({ locale, id, text, path });
    }
  }
  return out.slice(0, limit);
}

/** Replay narration file for a recording id like "<scene>-<mode>-<locale>[-n]". */
export const replayAudioPath = (scene: string, recId: string) =>
  `public/replay/${scene}/${recId.slice(scene.length + 1)}.wav`;

/** Gemini TTS is 3 RPM: wait this long between calls. */
export const TTS_GAP_MS = 21_000;

/** `--limit N` from argv, default 8 (BUDGET_GEMINI_TTS), because the free tier is 10 RPD. */
export function limitArg(argv: string[]): number {
  const i = argv.indexOf("--limit");
  const n = i >= 0 ? Number(argv[i + 1]) : 8;
  return Number.isInteger(n) && n > 0 ? n : 8;
}

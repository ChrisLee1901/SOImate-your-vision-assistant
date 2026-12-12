export type Readout = "screenreader" | "app";
// played = audio started; silent = screenreader mode, live region speaks; no_voice = no device voice for locale (UI should suggest a screen reader)
export type SpeakResult = "played" | "silent" | "no_voice";

let audio: HTMLAudioElement | undefined;

export function stopSpeaking() {
  audio?.pause();
  audio = undefined;
  if (typeof speechSynthesis !== "undefined") speechSynthesis.cancel();
}

// Chrome returns [] on first call; wait for voiceschanged, then give up.
function voicesFor(locale: string): Promise<SpeechSynthesisVoice[]> {
  const pick = () =>
    speechSynthesis.getVoices().filter((v) => v.lang.toLowerCase().startsWith(locale));
  const now = pick();
  if (now.length || speechSynthesis.getVoices().length) return Promise.resolve(now);
  return new Promise((resolve) => {
    const done = () => {
      clearTimeout(t);
      speechSynthesis.removeEventListener("voiceschanged", done);
      resolve(pick());
    };
    const t = setTimeout(done, 1500);
    speechSynthesis.addEventListener("voiceschanged", done);
  });
}

async function viaDevice(text: string, locale: string): Promise<SpeakResult> {
  const [voice] = await voicesFor(locale);
  if (!voice) return "no_voice"; // never let an English voice read Vietnamese
  const u = new SpeechSynthesisUtterance(text);
  u.voice = voice;
  u.lang = voice.lang;
  speechSynthesis.speak(u);
  return "played";
}

export async function speak(
  text: string,
  locale: "vi" | "en",
  readout: Readout,
): Promise<SpeakResult> {
  if (readout === "screenreader") return "silent";
  stopSpeaking();
  try {
    const res = await fetch("/api/tts", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ text, locale }),
    });
    if (res.status === 200) {
      audio = new Audio(URL.createObjectURL(await res.blob()));
      await audio.play();
      return "played";
    }
  } catch {
    // offline, server error or autoplay blocked: use the device voice
  }
  return viaDevice(text, locale);
}

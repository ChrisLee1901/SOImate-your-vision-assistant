export type Readout = "screenreader" | "app";
// played = audio started; silent = screenreader mode, live region speaks; no_voice = no device voice for locale (UI should suggest a screen reader)
export type SpeakResult = "played" | "silent" | "no_voice";

let audio: HTMLAudioElement | undefined;

// Bumped by every stop/speak so a reply still loading can tell it was superseded.
let gen = 0;
// shortcut: per-session memory (reset on reload), upgrade to Pacific-day expiry if sessions get long.
let serverTtsOff = false;

export function stopSpeaking() {
  gen++;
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

async function viaDevice(text: string, locale: string, g: number): Promise<SpeakResult> {
  const [voice] = await voicesFor(locale);
  if (g !== gen) return "silent";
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
  const g = gen;
  if (!serverTtsOff) {
    try {
      const res = await fetch("/api/tts", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ text, locale }),
      });
      if (g !== gen) return "silent";
      if (res.status === 200) {
        const url = URL.createObjectURL(await res.blob());
        if (g !== gen) return "silent";
        audio = new Audio(url);
        await audio.play();
        return "played";
      }
      if (res.status === 429 || res.headers.get("x-soi-tts") === "fallback") serverTtsOff = true;
    } catch {
      // offline, server error or autoplay blocked: use the device voice
      if (g !== gen) return "silent";
    }
  }
  return viaDevice(text, locale, g);
}

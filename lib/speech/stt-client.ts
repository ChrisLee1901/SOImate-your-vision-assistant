export type ListenState = "listening" | "stopped";
export type ListenOptions = {
  /** Abort rejects with AbortError and discards audio. */
  signal?: AbortSignal;
  /** Mic indicator hook for the UI (a11y: never rely on the browser's dot alone). */
  onState?: (s: ListenState) => void;
};

const MAX_MS = 15_000;
const abortError = () => new DOMException("listen aborted", "AbortError");

let stopCurrent: (() => void) | undefined;
/** "Press again to stop": ends the current listen() early and still returns what was heard. */
export const stopListening = () => stopCurrent?.();

// `end` finishes gracefully (result delivered); abort is wired by the caller through signal.
// Callers check signal.aborted before calling.
function session(o: ListenOptions, end: () => void, abort: () => void): () => void {
  const t = setTimeout(end, MAX_MS);
  const onAbort = () => abort();
  o.signal?.addEventListener("abort", onAbort);
  stopCurrent = end;
  o.onState?.("listening");
  return () => {
    clearTimeout(t);
    o.signal?.removeEventListener("abort", onAbort);
    if (stopCurrent === end) stopCurrent = undefined;
    o.onState?.("stopped");
  };
}

// Not in lib.dom: only the members used here.
type SR = {
  lang: string;
  interimResults: boolean;
  onresult:
    | ((e: { resultIndex: number; results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void)
    | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
};
const recognitionCtor = (): (new () => SR) | undefined =>
  (globalThis as { SpeechRecognition?: new () => SR; webkitSpeechRecognition?: new () => SR })
    .SpeechRecognition ??
  (globalThis as { webkitSpeechRecognition?: new () => SR }).webkitSpeechRecognition;

function viaWebSpeech(Ctor: new () => SR, locale: "vi" | "en", o: ListenOptions): Promise<string> {
  return new Promise((resolve, reject) => {
    const rec = new Ctor();
    rec.lang = locale === "vi" ? "vi-VN" : "en-US";
    rec.interimResults = false;
    let text = "";
    let failure: Error | undefined;
    let aborted = false;
    const done = session(
      o,
      () => rec.stop(),
      () => {
        aborted = true;
        rec.abort();
      },
    );
    rec.onresult = (e) => {
      for (let i = e.resultIndex; i < e.results.length; i++) text += e.results[i][0].transcript;
    };
    rec.onerror = (e) => {
      if (e.error !== "no-speech") failure = new Error(e.error);
    };
    rec.onend = () => {
      done();
      if (aborted) reject(abortError());
      else if (failure) reject(failure);
      else resolve(text.trim().normalize("NFC"));
    };
    rec.start();
  });
}

const FALLBACK_ERRORS = ["not-allowed", "language-not-supported", "service-not-allowed"];

async function viaRecorder(locale: "vi" | "en", o: ListenOptions): Promise<string> {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  const release = () => {
    for (const t of stream.getTracks()) t.stop(); // no stuck mic indicator
  };
  let rec: MediaRecorder;
  let mime: string | undefined;
  let done = () => {};
  const chunks: Blob[] = [];
  let aborted = false;
  try {
    // Cancelled while the permission prompt was open.
    if (o.signal?.aborted) throw abortError();
    mime = ["audio/webm;codecs=opus", "audio/mp4"].find((m) => MediaRecorder.isTypeSupported(m));
    rec = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
    const stopped = new Promise<void>((resolve, reject) => {
      rec.onstop = () => resolve();
      rec.onerror = () => reject(new Error("recorder_error"));
    });
    rec.ondataavailable = (e) => chunks.push(e.data);
    done = session(
      o,
      () => rec.state !== "inactive" && rec.stop(),
      () => {
        aborted = true;
        if (rec.state !== "inactive") rec.stop();
      },
    );
    rec.start();
    await stopped;
  } finally {
    release();
    done();
  }
  if (aborted) throw abortError();

  const blob = new Blob(chunks, { type: rec.mimeType || mime });
  const bytes = new Uint8Array(await blob.arrayBuffer());
  // shortcut: base64 via btoa on 300 KB max, fine; chunk it if the cap ever grows.
  let bin = "";
  for (let i = 0; i < bytes.length; i += 0x8000) {
    bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  const res = await fetch("/api/stt", {
    method: "POST",
    signal: o.signal,
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ audio: btoa(bin), mime: blob.type, locale }),
  });
  const json = (await res.json().catch(() => ({}))) as { text?: string; error?: string };
  if (!res.ok || typeof json.text !== "string")
    throw new Error(json.error ?? "all_providers_failed");
  return json.text.normalize("NFC");
}

/** Spoken question as NFC text. Web Speech when usable, else record + POST /api/stt.
 *  Rejects: AbortError on cancel; Error(message = server error code, e.g. budget_exhausted) when /api/stt refuses.
 *  In the recorder path a denied mic rejects with the browser's DOMException (name NotAllowedError) and offline
 *  with a TypeError, so callers (AskBar) must map by error name as well as message. */
export async function listen(locale: "vi" | "en", o: ListenOptions = {}): Promise<string> {
  if (o.signal?.aborted) throw abortError();
  const Ctor = recognitionCtor();
  if (Ctor) {
    try {
      return await viaWebSpeech(Ctor, locale, o);
    } catch (e) {
      if (!(e instanceof Error) || !FALLBACK_ERRORS.includes(e.message)) throw e;
    }
  }
  return viaRecorder(locale, o);
}

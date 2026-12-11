"use client";

// Throwaway device spike (Task 0.3). Delete after phase 0.
import { useRef, useState } from "react";
import { captureFrame } from "@/components/camera/capture";

const btn = { minHeight: 48, padding: "0 16px", margin: 4 } as const;

export default function Spike() {
  const [log, setLog] = useState<Record<string, string>>({});
  const [status, setStatus] = useState("");
  const [shot, setShot] = useState("");
  const video = useRef<HTMLVideoElement>(null);
  const set = (k: string, v: string) => setLog((l) => ({ ...l, [k]: v }));
  const err = (k: string) => (e: unknown) =>
    set(k, `ERROR ${e instanceof Error ? `${e.name}: ${e.message}` : String(e)}`);
  const show = async (k: string, src: HTMLVideoElement | File) => {
    const r = await captureFrame(src);
    setShot(`data:${r.mime};base64,${r.base64}`);
    set(k, `${r.width}x${r.height} ${r.mime} ${Math.round(r.bytes / 1024)} KB`);
  };

  async function a() {
    try {
      const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
      const v = video.current;
      if (!v) return;
      v.srcObject = s;
      await v.play();
      await show("a", v);
      for (const t of s.getTracks()) t.stop();
    } catch (e) {
      err("a")(e);
    }
  }

  function c() {
    const synth = window.speechSynthesis;
    if (!synth) return set("c", "speechSynthesis unsupported");
    const vi = synth.getVoices().filter((v) => v.lang.toLowerCase().startsWith("vi"));
    set(
      "c",
      `vi voices: ${vi.map((v) => `${v.name} (${v.lang})`).join(", ") || "none"} / total ${synth.getVoices().length}`,
    );
    const u = new SpeechSynthesisUtterance("Năm mươi nghìn đồng");
    u.lang = "vi-VN";
    synth.speak(u);
  }

  function d() {
    type Rec = {
      lang: string;
      start(): void;
      onresult: (e: { results: { transcript: string }[][] }) => void;
      onerror: (e: { error: string }) => void;
    };
    const w = window as unknown as Record<string, new () => Rec>;
    const SR = w.SpeechRecognition ?? w.webkitSpeechRecognition;
    if (!SR) return set("d", "SpeechRecognition unsupported");
    const r = new SR();
    r.lang = "vi-VN";
    r.onresult = (e) => set("d", `transcript: ${e.results[0][0].transcript}`);
    r.onerror = (e) => set("d", `ERROR ${e.error}`);
    r.start();
    set("d", "listening...");
  }

  function f() {
    setStatus("");
    setTimeout(() => setStatus(`Cập nhật lúc ${new Date().toLocaleTimeString()}`), 1000);
  }

  return (
    <main style={{ padding: 16 }}>
      <h1>Spike camera + speech</h1>
      <video ref={video} playsInline muted style={{ maxWidth: "100%", maxHeight: 160 }} />
      <div>
        <button type="button" style={btn} onClick={a}>
          (a) getUserMedia + chụp
        </button>
        <label
          style={{ ...btn, display: "inline-flex", alignItems: "center", border: "1px solid" }}
        >
          (b) input capture
          <input
            type="file"
            accept="image/*"
            capture="environment"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) show("b", file).catch(err("b"));
            }}
          />
        </label>
        <button type="button" style={btn} onClick={c}>
          (c) giọng vi + đọc
        </button>
        <button type="button" style={btn} onClick={d}>
          (d) SpeechRecognition vi-VN
        </button>
        <button
          type="button"
          style={btn}
          onClick={() => set("e", `vibrate: ${navigator.vibrate?.(50) ?? "unsupported"}`)}
        >
          (e) vibrate
        </button>
        <button type="button" style={btn} onClick={f}>
          (f) cập nhật status sau 1 s
        </button>
      </div>
      <p role="status">{status}</p>
      <pre>
        {Object.entries(log)
          .map(([k, v]) => `(${k}) ${v}`)
          .join("\n")}
      </pre>
      {/* biome-ignore lint/performance/noImgElement: spike */}
      {shot && <img src={shot} alt="Ảnh vừa chụp" style={{ maxWidth: "100%" }} />}
    </main>
  );
}

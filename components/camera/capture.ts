export type Captured = {
  base64: string;
  mime: "image/jpeg";
  bytes: number;
  width: number;
  height: number;
};

const MAX_SIDE = 1024;
const QUALITY = 0.8;

export async function captureFrame(
  source: HTMLVideoElement | File,
  makeCanvas: () => HTMLCanvasElement = () => document.createElement("canvas"),
): Promise<Captured> {
  const img = source instanceof File ? await createImageBitmap(source) : source;
  const sw = "videoWidth" in img ? img.videoWidth : img.width;
  const sh = "videoHeight" in img ? img.videoHeight : img.height;
  const scale = Math.min(1, MAX_SIDE / Math.max(sw, sh));
  const width = Math.round(sw * scale);
  const height = Math.round(sh * scale);
  const canvas = makeCanvas();
  canvas.width = width;
  canvas.height = height;
  canvas.getContext("2d")?.drawImage(img, 0, 0, width, height);
  // Redrawing through a canvas drops EXIF (GPS, orientation tags) from the output.
  const base64 = canvas.toDataURL("image/jpeg", QUALITY).split(",")[1] ?? "";
  const pad = base64.endsWith("==") ? 2 : base64.endsWith("=") ? 1 : 0;
  return { base64, mime: "image/jpeg", bytes: (base64.length * 3) / 4 - pad, width, height };
}

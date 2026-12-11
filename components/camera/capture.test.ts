import { describe, expect, it } from "vitest";
import { captureFrame } from "./capture";

const PAYLOAD = Buffer.alloc(200_000, 1).toString("base64");

function fakeCanvas() {
  const c = {
    width: 0,
    height: 0,
    drawn: null as unknown,
    getContext: () => ({ drawImage: (...a: unknown[]) => (c.drawn = a) }),
    toDataURL: (type: string, q: number) => {
      c.type = type;
      c.q = q;
      return `data:${type};base64,${PAYLOAD}`;
    },
    type: "",
    q: 0,
  };
  return c;
}

describe("captureFrame", () => {
  it("scales 4000x3000 to long side 1024 and returns small JPEG", async () => {
    const canvas = fakeCanvas();
    const video = { videoWidth: 4000, videoHeight: 3000 } as HTMLVideoElement;
    const r = await captureFrame(video, () => canvas as unknown as HTMLCanvasElement);
    expect(r.width).toBe(1024);
    expect(r.height).toBe(768);
    expect(canvas.width).toBe(1024);
    expect(r.mime).toBe("image/jpeg");
    expect(canvas.q).toBe(0.8);
    expect(r.base64.startsWith("data:")).toBe(false);
    expect(r.bytes).toBe(200_000);
    expect(r.bytes).toBeLessThanOrEqual(400 * 1024);
  });

  it("does not upscale small images", async () => {
    const video = { videoWidth: 640, videoHeight: 480 } as HTMLVideoElement;
    const r = await captureFrame(video, () => fakeCanvas() as unknown as HTMLCanvasElement);
    expect([r.width, r.height]).toEqual([640, 480]);
  });
});

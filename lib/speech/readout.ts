import type { Readout } from "./tts-client";

export type { Readout };

const KEY = "soi:readout";

// null = not asked yet (also when storage is unavailable or holds junk)
export function getReadout(): Readout | null {
  try {
    const v = localStorage.getItem(KEY);
    return v === "screenreader" || v === "app" ? v : null;
  } catch {
    return null;
  }
}

export function setReadout(r: Readout) {
  try {
    localStorage.setItem(KEY, r);
  } catch {
    // private mode / storage denied: the choice lasts only for this page
  }
}

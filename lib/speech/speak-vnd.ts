// Lookup over the 9 VND denominations; no general number reader on purpose.
const WORDS: Record<number, { vi: string; en: string }> = {
  1000: { vi: "một nghìn", en: "one thousand" },
  2000: { vi: "hai nghìn", en: "two thousand" },
  5000: { vi: "năm nghìn", en: "five thousand" },
  10000: { vi: "mười nghìn", en: "ten thousand" },
  20000: { vi: "hai mươi nghìn", en: "twenty thousand" },
  50000: { vi: "năm mươi nghìn", en: "fifty thousand" },
  100000: { vi: "một trăm nghìn", en: "one hundred thousand" },
  200000: { vi: "hai trăm nghìn", en: "two hundred thousand" },
  500000: { vi: "năm trăm nghìn", en: "five hundred thousand" },
};

/** Spoken form of a banknote amount; "" for an unknown amount. */
export function speakVnd(amount: number, locale: "vi" | "en"): string {
  const w = WORDS[amount]?.[locale];
  if (!w) return "";
  return (locale === "vi" ? `${w} đồng` : `${w} dong`).normalize("NFC");
}

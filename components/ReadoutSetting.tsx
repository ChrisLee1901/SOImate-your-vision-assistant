"use client";

import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { getReadout, type Readout, setReadout } from "@/lib/speech/readout";

const OPTIONS: Readout[] = ["screenreader", "app"];

export function ReadoutSetting({ onChange }: { onChange?: (r: Readout) => void }) {
  const t = useTranslations("readout");
  const [value, setValue] = useState<Readout | null>(null);
  useEffect(() => setValue(getReadout()), []);

  return (
    <div role="radiogroup" aria-labelledby="readout-legend">
      <div id="readout-legend">{t("legend")}</div>
      {OPTIONS.map((r) => (
        <label key={r} style={{ display: "flex", gap: 12, alignItems: "center", minHeight: 48 }}>
          <input
            type="radio"
            name="readout"
            value={r}
            checked={value === r}
            onChange={() => {
              setValue(r);
              setReadout(r);
              onChange?.(r);
            }}
            style={{ width: 24, height: 24 }}
          />
          <span>
            {t(r)}
            <br />
            <small>{t(`${r}_hint`)}</small>
          </span>
        </label>
      ))}
    </div>
  );
}

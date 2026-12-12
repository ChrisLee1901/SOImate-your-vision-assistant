// EEA (EU-27 + IS, LI, NO) + CH + GB: free-tier terms differ there, serve replay only.
const REPLAY = new Set(
  "AT BE BG HR CY CZ DK EE FI FR DE GR HU IE IT LV LT LU MT NL PL PT RO SK SI ES SE IS LI NO CH GB".split(
    " ",
  ),
);

export function geoMode(country: string | undefined): "live" | "replay" {
  return country && REPLAY.has(country.toUpperCase()) ? "replay" : "live";
}

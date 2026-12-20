export type NumeralPref = "latin" | "arabic";

let numeralPref: NumeralPref = "latin";

const ARABIC_INDIC = "٠١٢٣٤٥٦٧٨٩";
const PERSIAN_INDIC = "۰۱۲۳۴۵۶۷۸۹";

export function setNumeralPreference(pref: NumeralPref): void {
  numeralPref = pref === "arabic" ? "arabic" : "latin";
}

export function getNumeralPreference(): NumeralPref {
  return numeralPref;
}

/** Converts Arabic-Indic (٠-٩) and Persian (۰-۹) digits to ASCII, Arabic decimal separator to `.`, and strips thousands separator. */
export function normalizeDigits(raw: string): string {
  if (!raw) return "";
  let out = "";
  for (const ch of raw) {
    const arIdx = ARABIC_INDIC.indexOf(ch);
    if (arIdx !== -1) {
      out += String(arIdx);
      continue;
    }
    const faIdx = PERSIAN_INDIC.indexOf(ch);
    if (faIdx !== -1) {
      out += String(faIdx);
      continue;
    }
    if (ch === "\u066B") {
      out += ".";
      continue;
    }
    if (ch === "\u066C") {
      continue;
    }
    out += ch;
  }
  return out;
}

/** Maps ASCII digits `0-9` to Eastern Arabic numerals `٠-٩` when the active preference is `"arabic"`. */
export function toLocalizedDigits(text: string, system?: NumeralPref): string {
  const mode = system ?? numeralPref;
  if (mode !== "arabic" || !text) return text;
  return text.replace(/[0-9]/g, (d) => ARABIC_INDIC[Number(d)]);
}

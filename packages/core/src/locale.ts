// Locale-aware number, percentage, date, relative-time and list formatting.
// Pure TypeScript (browser + Bun); uses Intl with EN/FA/ES tags and safe
// fallbacks when Intl data is unavailable. Also parses Persian/Arabic digits.

export type LocaleLang = "en" | "fa" | "es";

export function localeTag(lang: string): string {
  if (lang === "fa") return "fa-IR";
  if (lang === "es") return "es-ES";
  return "en-US";
}

function safeFormat(fn: () => string, fallback: string): string {
  try {
    const out = fn();
    return out && out !== "NaN" ? out : fallback;
  } catch {
    return fallback;
  }
}

export function formatNumber(value: number, lang: string, options?: Intl.NumberFormatOptions): string {
  const n = Number(value);
  if (!Number.isFinite(n)) return "—";
  return safeFormat(
    () => new Intl.NumberFormat(localeTag(lang), options).format(n),
    String(n),
  );
}

export function formatInteger(value: number, lang: string): string {
  return formatNumber(Math.round(value), lang, { maximumFractionDigits: 0 });
}

/** Formats a 0..1 ratio as a localized percentage (e.g. 0.42 → 42% / ۴۲٪). */
export function formatPercent(ratio: number, lang: string): string {
  const v = Number.isFinite(ratio) ? ratio : 0;
  return safeFormat(
    () => new Intl.NumberFormat(localeTag(lang), { style: "percent", maximumFractionDigits: 0 }).format(v),
    `${Math.round(v * 100)}%`,
  );
}

export function formatDate(value: string | number | Date, lang: string, options: Intl.DateTimeFormatOptions = { year: "numeric", month: "short", day: "numeric" }): string {
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  return safeFormat(() => new Intl.DateTimeFormat(localeTag(lang), options).format(d), d.toISOString().slice(0, 10));
}

export function formatTime(value: string | number | Date, lang: string): string {
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  return safeFormat(() => new Intl.DateTimeFormat(localeTag(lang), { hour: "2-digit", minute: "2-digit" }).format(d), "");
}

const RELATIVE_UNITS: Array<[Intl.RelativeTimeFormatUnit, number]> = [
  ["year", 365 * 24 * 60 * 60 * 1000],
  ["month", 30 * 24 * 60 * 60 * 1000],
  ["week", 7 * 24 * 60 * 60 * 1000],
  ["day", 24 * 60 * 60 * 1000],
  ["hour", 60 * 60 * 1000],
  ["minute", 60 * 1000],
  ["second", 1000],
];

/** Friendly relative time like “2 hours ago” / «۲ ساعت پیش». */
export function formatRelativeTime(value: string | number | Date, lang: string, now: number | Date = Date.now()): string {
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  const nowMs = now instanceof Date ? now.getTime() : Number(now);
  let diff = d.getTime() - nowMs;
  const abs = Math.abs(diff);
  if (abs < 45_000) {
    return safeFormat(() => new Intl.RelativeTimeFormat(localeTag(lang), { numeric: "auto" }).format(0, "second"), lang === "fa" ? "همین حالا" : "just now");
  }
  for (const [unit, ms] of RELATIVE_UNITS) {
    if (abs >= ms || unit === "second") {
      diff = Math.round(diff / ms);
      return safeFormat(
        () => new Intl.RelativeTimeFormat(localeTag(lang), { numeric: "auto" }).format(diff, unit),
        String(diff),
      );
    }
  }
  return "";
}

export function formatDuration(seconds: number, lang: string): string {
  const s = Math.max(0, Math.round(seconds));
  if (s < 60) return formatNumber(s, lang) + (lang === "fa" ? " ثانیه" : "s");
  const mins = Math.floor(s / 60);
  const rest = s % 60;
  return `${formatInteger(mins, lang)}:${formatInteger(rest, lang).padStart(2, lang === "fa" ? "۰" : "0")}`;
}

export function formatList(items: string[], lang: string): string {
  const list = items.filter((x) => typeof x === "string" && x.trim() !== "");
  if (list.length === 0) return "";
  return safeFormat(
    () => new Intl.ListFormat(localeTag(lang), { style: "long", type: "conjunction" }).format(list),
    list.join(", "),
  );
}

const DIGIT_MAP: Record<string, string> = {
  "۰": "0", "۱": "1", "۲": "2", "۳": "3", "۴": "4", "۵": "5", "۶": "6", "۷": "7", "۸": "8", "۹": "9",
  "٠": "0", "١": "1", "٢": "2", "٣": "3", "٤": "4", "٥": "5", "٦": "6", "٧": "7", "٨": "8", "٩": "9",
  "٫": ".", "٬": "",
};

/** Converts Persian/Arabic-Indic digits and separators to ASCII digits. */
export function toAsciiDigits(input: string): string {
  return String(input ?? "").replace(/[۰-۹٠-٩٫٬]/g, (ch) => DIGIT_MAP[ch] ?? ch);
}

/** Parses a number typed with Persian, Arabic or Latin digits; null if invalid. */
export function parseLocalizedNumber(input: string): number | null {
  const text = toAsciiDigits(input).trim().replace(/,/g, "");
  if (!/^-?\d+(\.\d+)?$/.test(text)) return null;
  const n = Number(text);
  return Number.isFinite(n) ? n : null;
}

/** Bidi-safe wrapper for mixing LTR code inside RTL text. */
export function bidiIsolate(text: string, lang: string): string {
  if (lang !== "fa") return String(text ?? "");
  return `\u2066${text}\u2069`;
}

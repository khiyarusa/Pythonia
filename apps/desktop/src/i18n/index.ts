import { en, type Dictionary } from "./en";
import { es as esPartial } from "./es";

export type Language = "en" | "fa" | "es";
export type ContentLanguage = "en" | "fa";

export const LANGUAGES: Array<{ id: Language; label: string; dir: "ltr" | "rtl" }> = [
  { id: "en", label: "English", dir: "ltr" },
  { id: "fa", label: "فارسی", dir: "rtl" },
  { id: "es", label: "Español", dir: "ltr" },
];

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return !!v && typeof v === "object" && !Array.isArray(v);
}

export function deepMerge<T>(base: T, override: any): T {
  if (!isPlainObject(base) || !isPlainObject(override)) return (override === undefined ? base : override) as T;
  const out: Record<string, unknown> = { ...base };
  for (const [k, v] of Object.entries(override)) {
    if (v === undefined) continue;
    out[k] = isPlainObject(v) && isPlainObject(out[k]) ? deepMerge(out[k], v) : v;
  }
  return out as T;
}

export const dictionaries: Record<Language, Dictionary> = {
  en,
  fa: en,
  es: deepMerge(en, esPartial) as Dictionary,
};

let faLoaded = false;

/** Stage 65: Persian dictionary loads on demand (saves ~15 KB gzip for EN users). */
export async function loadLanguageDictionary(lang: Language): Promise<Dictionary> {
  if (lang === "fa" && !faLoaded) {
    const mod = await import("./fa");
    dictionaries.fa = mod.fa as Dictionary;
    faLoaded = true;
  }
  return dictionaries[lang];
}

/** Long-form core content (lessons, templates, friendly errors) is EN/FA today. */
export function contentLang(lang: Language): ContentLanguage {
  return lang === "fa" ? "fa" : "en";
}

export function localizedText(value: { en: string; fa: string; es?: string }, lang: Language): string {
  if (lang === "fa") return value.fa;
  if (lang === "es") return value.es ?? value.en;
  return value.en;
}

export function detectLanguage(): Language {
  try {
    const qp = new URLSearchParams(location.search).get("lang");
    if (qp === "en" || qp === "fa" || qp === "es") return qp;
    const saved = localStorage.getItem("pythonia.lang");
    if (saved === "en" || saved === "fa" || saved === "es") return saved;
    const nav = typeof navigator !== "undefined" ? navigator.language ?? "" : "";
    if (nav.startsWith("fa")) return "fa";
    if (nav.startsWith("es")) return "es";
  } catch {
    /* storage unavailable */
  }
  return "en";
}

export function dirFor(lang: Language): "ltr" | "rtl" {
  return lang === "fa" ? "rtl" : "ltr";
}

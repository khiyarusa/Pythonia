import { en, type Dictionary } from "./en";
import { fa } from "./fa";

export type Language = "en" | "fa";

export const dictionaries: Record<Language, Dictionary> = { en, fa };

export function detectLanguage(): Language {
  try {
    const qp = new URLSearchParams(location.search).get("lang");
    if (qp === "en" || qp === "fa") return qp;
    const saved = localStorage.getItem("pythonia.lang");
    if (saved === "en" || saved === "fa") return saved;
    if (typeof navigator !== "undefined" && navigator.language?.startsWith("fa")) return "fa";
  } catch {
    /* storage unavailable */
  }
  return "en";
}

export function dirFor(lang: Language): "ltr" | "rtl" {
  return lang === "fa" ? "rtl" : "ltr";
}

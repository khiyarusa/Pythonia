/// <reference types="bun-types" />
import { describe, expect, test } from "bun:test";
import { en } from "../src/i18n/en";
import { fa } from "../src/i18n/fa";
import { es } from "../src/i18n/es";
import { LANGUAGES, contentLang, deepMerge, detectLanguage, dictionaries, dirFor, localizedText } from "../src/i18n";

function keys(obj: Record<string, unknown>, prefix = ""): string[] {
  return Object.entries(obj).flatMap(([k, v]) => {
    const key = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === "object" && !Array.isArray(v)) {
      return keys(v as Record<string, unknown>, key);
    }
    return [key];
  });
}

describe("i18n dictionaries", () => {
  test("English and Persian dictionaries have identical keys", () => {
    expect(keys(fa).sort()).toEqual(keys(en).sort());
  });
  test("merged Spanish dictionary has the same full key set as English", () => {
    const merged = dictionaries.es as Record<string, unknown>;
    expect(keys(merged).sort()).toEqual(keys(en).sort());
    // partial override keys must be valid keys from en
    expect(keys(es).every((k) => keys(en).includes(k))).toBe(true);
  });
  test("every value is a non-empty string", () => {
    for (const dict of [en, fa, dictionaries.es] as Record<string, unknown>[]) {
      const walk = (o: Record<string, unknown>) => {
        for (const v of Object.values(o)) {
          if (v && typeof v === "object") walk(v as Record<string, unknown>);
          else expect(typeof v === "string" && (v as string).trim().length > 0).toBe(true);
        }
      };
      walk(dict);
    }
  });
  test("EN/FA placeholder tokens match for every key and FA copy is translated", () => {
    const get = (dict: Record<string, unknown>, path: string) => path.split(".").reduce((o: any, p) => o?.[p], dict) as string;
    const ph = (s: string) => [...s.matchAll(/\{[a-zA-Z0-9_]+\}/g)].map((m) => m[0]).sort().join(",");
    for (const k of keys(en)) {
      const e = get(en as any, k);
      const f = get(fa as any, k);
      expect(ph(f)).toBe(ph(e));
      if (!["meta.name", "meta.lang", "meta.dir", "a11y.runShortcut", "data.engines.postgres", "data.tabs.sql", "gallery.ratingSummary", "marketplace.ratingSummary", "marketplace.packCodePlaceholder", "shell.langSwitch", "repl.prompt"].includes(k)) {
        expect(/[\u0600-\u06FF]/.test(f)).toBe(true);
      }
    }
  });
  test("Persian dictionary contains Persian text and Persian is RTL", () => {
    expect(/[\u0600-\u06FF]/.test(fa.hero.title)).toBe(true);
    expect(dirFor("fa")).toBe("rtl");
    expect(dirFor("en")).toBe("ltr");
    expect(dirFor("es")).toBe("ltr");
  });
  test("Spanish dictionary covers main UI screens and contains Spanish text", () => {
    const required = [
      "hero.title", "nav.home", "nav.settings", "home.projectsTitle", "wizard.title",
      "workspace.treeTitle", "editor.title", "live.title", "problems.title", "runner.title",
      "export.title", "importer.title", "packages.title", "templates.title", "learn.title",
      "gallery.title", "updates.title", "debugger.title", "testingPanel.title", "settings.title",
      "a11y.skipToContent", "common.save",
    ];
    const get = (k: string) => k.split(".").reduce((o: any, p) => o?.[p], dictionaries.es);
    for (const k of required) expect(typeof get(k)).toBe("string");
    const overrideCount = keys(es).length;
    expect(overrideCount).toBeGreaterThan(180);
    expect(/[áéíóúñ¿¡]/.test(JSON.stringify(es))).toBe(true);
    expect(get("hero.title")).toContain("bloques");
    expect(get("nav.settings")).toBe("Ajustes");
  });
  test("deepMerge preserves base keys and overrides nested values", () => {
    const merged = deepMerge({ a: { b: 1, c: 2 }, d: 3 } as any, { a: { b: 9 } });
    expect(merged).toEqual({ a: { b: 9, c: 2 }, d: 3 });
  });
  test("content language fallback maps Spanish to English long-form content", () => {
    expect(contentLang("en")).toBe("en");
    expect(contentLang("fa")).toBe("fa");
    expect(contentLang("es")).toBe("en");
    expect(localizedText({ en: "Hello", fa: "سلام" }, "es")).toBe("Hello");
    expect(localizedText({ en: "Hello", fa: "سلام" }, "fa")).toBe("سلام");
    expect(LANGUAGES.map((l) => l.id)).toEqual(["en", "fa", "es"]);
    expect(LANGUAGES.find((l) => l.id === "fa")?.dir).toBe("rtl");
  });
  test("detectLanguage honors ?lang= query and defaults safely", () => {
    (globalThis as any).location = { search: "?lang=es" };
    expect(detectLanguage()).toBe("es");
    (globalThis as any).location = { search: "?lang=fa" };
    expect(detectLanguage()).toBe("fa");
    (globalThis as any).location = { search: "" };
    expect(["en", "fa", "es"]).toContain(detectLanguage());
  });
});

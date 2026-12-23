import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { GLOSSARY_KEYS, glossaryText } from "../src/glossary";
import { en } from "../src/i18n/en";
import { fa } from "../src/i18n/fa";

const BANNED = /\b(venv|virtual environment|traceback|module|modules|dependency|dependencies|runtime|repository|stdout|stderr|interpreter|executable|compiler|environment)\b/i;

function flatten(obj: unknown, prefix = ""): Record<string, string> {
  const out: Record<string, string> = {};
  if (!obj || typeof obj !== "object") return out;
  for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
    const key = prefix ? `${prefix}.${k}` : k;
    if (typeof v === "string") out[key] = v;
    else Object.assign(out, flatten(v, key));
  }
  return out;
}

describe("plain language (Stage 34)", () => {
  test("no banned jargon appears in EN/FA UI values", () => {
    for (const [k, v] of Object.entries(flatten(en))) {
      const m = v.replace(/\{\w+\}/g, "").match(BANNED);
      if (m) throw new Error(`banned EN jargon in ${k}: ${m[0]}`);
    }
    for (const [k, v] of Object.entries(flatten(fa))) {
      if (/ماژول|وابستگی|محیط اجرا|محیط پایتون|ردپا/.test(v.replace(/\{\w+\}/g, ""))) throw new Error(`scary FA jargon in ${k}`);
    }
  });

  test("glossary covers every key term with plain EN and Persian explanations", () => {
    expect(GLOSSARY_KEYS.length).toBeGreaterThanOrEqual(12);
    for (const key of ["environment", "manifest", "checksum", "signature", "raw_code", "traceback"] as const) {
      expect(GLOSSARY_KEYS).toContain(key);
    }
    for (const key of GLOSSARY_KEYS) {
      const e = glossaryText(key, "en");
      const f = glossaryText(key, "fa");
      expect(e.plain.length).toBeGreaterThan(25);
      expect(f.plain.length).toBeGreaterThan(25);
      expect(/[\u0600-\u06FF]/.test(f.plain)).toBe(true);
      expect(e.plain.match(BANNED)).toBeNull();
    }
  });

  test("glossary tooltips are wired into real screens and audit script is wired", () => {
    for (const file of ["components/BlockEditor.tsx", "components/PackagesDialog.tsx", "components/Settings.tsx", "components/RunConsole.tsx", "components/DataDialog.tsx"]) {
      const src = readFileSync(new URL(`../src/${file}`, import.meta.url), "utf8");
      expect(src).toContain("GlossaryTip");
      expect(src).toContain("data-testid"); // sanity
    }
    const pkg = readFileSync(new URL("../../../package.json", import.meta.url), "utf8");
    expect(pkg).toContain("audit:plain");
    const review = readFileSync(new URL("../../../docs/plain-language-review.md", import.meta.url), "utf8");
    expect(review).toContain("Glossary tooltips");
    expect(review).toContain("Release info link");
  });
});

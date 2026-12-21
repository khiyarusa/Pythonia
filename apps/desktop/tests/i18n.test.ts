/// <reference types="bun-types" />
import { describe, expect, test } from "bun:test";
import { en } from "../src/i18n/en";
import { fa } from "../src/i18n/fa";

function keys(obj: Record<string, unknown>, prefix = ""): string[] {
  return Object.entries(obj).flatMap(([k, v]) => {
    const key = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === "object" && !Array.isArray(v)) {
      return keys(v as Record<string, unknown>, key);
    }
    return [key];
  });
}

describe("i18n skeleton", () => {
  test("English and Persian dictionaries have identical keys", () => {
    expect(keys(fa).sort()).toEqual(keys(en).sort());
  });
  test("every value is a non-empty string", () => {
    for (const dict of [en, fa] as Record<string, unknown>[]) {
      const walk = (o: Record<string, unknown>) => {
        for (const v of Object.values(o)) {
          if (v && typeof v === "object") walk(v as Record<string, unknown>);
          else expect(typeof v === "string" && (v as string).trim().length > 0).toBe(true);
        }
      };
      walk(dict);
    }
  });
  test("Persian dictionary actually contains Persian text", () => {
    expect(/[\u0600-\u06FF]/.test(fa.hero.title)).toBe(true);
  });
});

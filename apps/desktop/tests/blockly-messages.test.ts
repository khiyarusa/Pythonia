import { describe, expect, test } from "bun:test";
import { BLOCK_MESSAGES, blockMeta, familyMeta } from "../src/blockly/messages";

describe("blockly block catalog", () => {
  test("English and Persian block catalogs cover the same block types and families", () => {
    const en = blockMeta("en");
    const fa = blockMeta("fa");
    expect(fa.map((b) => b.type)).toEqual(en.map((b) => b.type));
    expect(familyMeta("fa").map((f) => f.id)).toEqual(familyMeta("en").map((f) => f.id));
  });
  test("every block has localized name and description", () => {
    for (const lang of ["en", "fa"] as const) {
      for (const b of blockMeta(lang)) {
        expect(b.name.trim().length).toBeGreaterThan(0);
        expect(b.desc.trim().length).toBeGreaterThan(0);
      }
    }
  });
  test("statement container messages include the statement input placeholder %1", () => {
    for (const lang of ["en", "fa"] as const) {
      for (const key of ["if", "for", "while"]) {
        expect(BLOCK_MESSAGES[lang][key]).toContain("%1");
        expect(BLOCK_MESSAGES[lang][`${key}Body`]).toContain("%1");
      }
    }
  });
  test("Persian block labels contain Persian text", () => {
    const persian = /[\u0600-\u06FF]/;
    for (const b of blockMeta("fa")) expect(persian.test(b.name)).toBe(true);
    for (const f of familyMeta("fa")) expect(persian.test(f.name)).toBe(true);
  });
});

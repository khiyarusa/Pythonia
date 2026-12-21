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
        expect(b.example.trim().length).toBeGreaterThan(0);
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
  test("core packs include flow, data, text and IO blocks", () => {
    const types = new Set(blockMeta("en").map((b) => b.type));
    for (const t of ["py_ifelse", "py_break", "py_continue", "py_augassign", "py_list_get", "py_list_append", "py_fstring", "py_join", "py_len", "py_to_str", "py_to_num", "py_not", "py_boolop", "py_print", "py_input"]) {
      expect(types.has(t)).toBe(true);
    }
  });
  test("Persian block labels contain Persian text", () => {
    const persian = /[\u0600-\u06FF]/;
    for (const b of blockMeta("fa")) expect(persian.test(b.name)).toBe(true);
    for (const f of familyMeta("fa")) expect(persian.test(f.name)).toBe(true);
  });
});

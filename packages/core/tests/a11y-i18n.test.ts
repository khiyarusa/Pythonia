import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import {
  BLOCKLY_STYLE_FAMILY,
  DYSLEXIA_FONT_STACK,
  PALETTES,
  PALETTE_IDS,
  auditPalettes,
  blocklyStyleColours,
  contrastRatio,
  paletteFamilyColours,
  relativeLuminance,
} from "../src/accessibility";
import {
  bidiIsolate,
  formatDate,
  formatDuration,
  formatInteger,
  formatList,
  formatNumber,
  formatPercent,
  formatRelativeTime,
  localeTag,
  parseLocalizedNumber,
  toAsciiDigits,
} from "../src/locale";
import {
  narrateExpression,
  narrateFileSummary,
  narrateNodeById,
  narrateStatement,
} from "../src/narration";
import { createProjectIR, nameExpr, constInt, constStr, callExpr, type FileNode } from "../src/ir";

const ROOT = require("node:url").fileURLToPath(new URL("../../..", import.meta.url));

describe("stage 27: colorblind-safe palettes", () => {
  test("all palettes define every family and pass WCAG AA contrast", () => {
    expect(PALETTE_IDS).toEqual(["standard", "deuteranopia", "tritanopia"]);
    const families = ["structure", "definitions", "flow", "data", "text", "io", "advanced", "raw"];
    for (const id of PALETTE_IDS) {
      const pal = PALETTES[id];
      expect(pal.id).toBe(id);
      expect(pal.name.en.length).toBeGreaterThan(3);
      expect(/[\u0600-\u06FF]/.test(pal.name.fa)).toBe(true);
      expect(Object.keys(pal.families).sort()).toEqual([...families].sort());
      for (const f of families) {
        expect(pal.families[f as keyof typeof pal.families].main).toMatch(/^#[0-9a-f]{6}$/i);
        expect(pal.families[f as keyof typeof pal.families].ink).toMatch(/^#[0-9a-f]{6}$/i);
      }
    }
    expect(auditPalettes()).toEqual([]);
    expect(auditPalettes(7).length).toBeGreaterThan(0);
  });

  test("contrast ratio math matches WCAG reference values", () => {
    expect(contrastRatio("#000000", "#ffffff")).toBeCloseTo(21, 1);
    expect(contrastRatio("#ffffff", "#ffffff")).toBeCloseTo(1, 3);
    expect(relativeLuminance("#ffffff")).toBeCloseTo(1, 3);
    expect(relativeLuminance("#000000")).toBeCloseTo(0, 3);
    expect(contrastRatio("bad", "#000")).toBeCloseTo(1, 2);
  });

  test("colorblind palettes change distinct families and map to Blockly styles", () => {
    const std = paletteFamilyColours("standard");
    const deu = paletteFamilyColours("deuteranopia");
    expect(deu.data.main).not.toBe(std.data.main);
    expect(deu.io.main).not.toBe(std.io.main);
    const styles = blocklyStyleColours("tritanopia");
    for (const style of Object.keys(BLOCKLY_STYLE_FAMILY)) {
      expect(styles[style]).toBeTruthy();
      expect(styles[style].primary).toMatch(/^#[0-9a-f]{6}$/i);
    }
    expect(styles.data.primary).toBe(paletteFamilyColours("tritanopia").data.main);
    expect(blocklyStyleColours("unknown" as any).data.primary).toBe(std.data.main);
  });

  test("CSS tokens define palette overrides and dyslexia typography", () => {
    const css = readFileSync(require("node:path").join(ROOT, "apps/desktop/src/styles/tokens.css"), "utf8");
    expect(css).toContain('[data-palette="deuteranopia"]');
    expect(css).toContain('[data-palette="tritanopia"]');
    expect(css).toContain("[data-dyslexia");
    expect(css).toContain("letter-spacing");
    expect(DYSLEXIA_FONT_STACK).toContain("Atkinson");
    for (const id of ["deuteranopia", "tritanopia"]) {
      for (const colour of Object.values(PALETTES[id as "deuteranopia" | "tritanopia"].families)) {
        expect(css.toLowerCase()).toContain(colour.main.toLowerCase());
      }
    }
  });
});

describe("stage 27: locale number, date and list formats", () => {
  test("language tags and Persian digits work", () => {
    expect(localeTag("en")).toBe("en-US");
    expect(localeTag("fa")).toBe("fa-IR");
    expect(localeTag("es")).toBe("es-ES");
    expect(formatInteger(12345, "en")).toBe("12,345");
    const fa = formatInteger(12345, "fa");
    expect(/[۰-۹]/.test(fa)).toBe(true);
    expect(fa).not.toContain("12345");
    expect(formatNumber(NaN, "en")).toBe("—");
    expect(formatPercent(0.42, "en")).toContain("42");
    expect(/[۰-۹]/.test(formatPercent(0.42, "fa"))).toBe(true);
  });

  test("dates, relative times, durations and lists localize safely", () => {
    const d = "2026-03-15T12:00:00.000Z";
    expect(formatDate(d, "en")).toContain("2026");
    expect(/[۰-۹]/.test(formatDate(d, "fa"))).toBe(true);
    expect(formatDate("not a date", "en")).toBe("");
    const now = new Date("2026-03-15T14:00:00.000Z");
    expect(formatRelativeTime("2026-03-15T12:00:00.000Z", "en", now)).toContain("2 hours ago");
    expect(/[۰-۹]/.test(formatRelativeTime("2026-03-15T12:00:00.000Z", "fa", now))).toBe(true);
    expect(formatRelativeTime("2026-03-15T14:00:00.000Z", "en", now)).toContain("now");
    expect(formatDuration(45, "en")).toBe("45s");
    expect(formatDuration(125, "en")).toBe("2:05");
    expect(formatDuration(45, "fa")).toContain("۴۵");
    expect(formatList(["a", "b"], "en")).toContain("and");
    expect(formatList(["a", "b"], "fa").length).toBeGreaterThan(2);
    expect(formatList([], "en")).toBe("");
  });

  test("Persian/Arabic digits parse to numbers and bidi isolate wraps FA code", () => {
    expect(toAsciiDigits("۱۲۳۴۵۶۷۸۹۰")).toBe("1234567890");
    expect(toAsciiDigits("١٢٣")).toBe("123");
    expect(parseLocalizedNumber("۱۲٫۵")).toBe(12.5);
    expect(parseLocalizedNumber(" 1,234 ")).toBe(1234);
    expect(parseLocalizedNumber("-42")).toBe(-42);
    expect(parseLocalizedNumber("12abc")).toBeNull();
    expect(parseLocalizedNumber("")).toBeNull();
    expect(bidiIsolate("print(x)", "fa")).toBe("\u2066print(x)\u2069");
    expect(bidiIsolate("print(x)", "en")).toBe("print(x)");
  });
});

describe("stage 27: screen-reader block narration", () => {
  test("narrates assignments, control flow, functions and classes in EN/FA", () => {
    const assign = { id: "s1", kind: "assign" as const, targets: [nameExpr("x")], value: constInt(5) };
    expect(narrateStatement(assign, "en")).toBe("Set x to the number 5.");
    expect(narrateStatement(assign, "fa")).toContain("x");
    expect(narrateStatement(assign, "fa")).toContain("۵");
    expect(narrateStatement(assign, "fa")).toMatch(/[\u0600-\u06FF]/);

    const pr = { id: "s2", kind: "expr" as const, value: callExpr("print", [constStr("Hello")]) };
    expect(narrateStatement(pr, "en")).toBe("Print the text “Hello”.");
    expect(narrateStatement(pr, "fa")).toContain("Hello");

    const ifStmt: any = {
      id: "s3", kind: "if", test: { id: "e1", kind: "compare", left: nameExpr("x"), ops: [">"], comparators: [constInt(3)] },
      body: [{ id: "p1", kind: "pass" }], orelse: [{ id: "p2", kind: "pass" }, { id: "p3", kind: "break" }],
    };
    const ifEn = narrateStatement(ifStmt, "en");
    expect(ifEn).toContain("If variable x is greater than the number 3");
    expect(ifEn).toContain("Otherwise 2 steps");
    expect(narrateStatement(ifStmt, "fa")).toContain("اگر");

    const fn: any = { id: "s4", kind: "functiondef", name: "greet", params: [{ name: "name" }, { name: "age" }], body: [{ id: "p4", kind: "pass" }] };
    expect(narrateStatement(fn, "en")).toContain("Define function greet with inputs name, age");
    expect(narrateStatement(fn, "fa")).toContain("تابع greet");

    const cls: any = { id: "s5", kind: "classdef", name: "Dog", bases: ["Animal"], body: [] };
    expect(narrateStatement(cls, "en")).toContain("Define class Dog, inheriting from Animal");
    expect(narrateStatement(cls, "fa")).toContain("کلاس Dog");

    const loop: any = { id: "s6", kind: "for", target: nameExpr("n"), iter: { id: "e2", kind: "call", func: nameExpr("range"), args: [constInt(3)] }, body: [{ id: "p5", kind: "pass" }] };
    expect(narrateStatement(loop, "en")).toContain("Repeat for each n in a range from the number 3");
    expect(narrateStatement(loop, "fa")).toContain("برای هر n");
  });

  test("narrates every statement/expression kind and malformed nodes safely", () => {
    const kinds: any[] = [
      { id: "a", kind: "raw", code: "print('raw')" },
      { id: "b", kind: "return", value: constInt(1) },
      { id: "c", kind: "return" },
      { id: "d", kind: "pass" }, { id: "e", kind: "break" }, { id: "f", kind: "continue" },
      { id: "g", kind: "while", test: { id: "t", kind: "const", value: true }, body: [{ id: "p", kind: "pass" }] },
      { id: "h", kind: "import", names: [{ module: "os" }] },
      { id: "i", kind: "fromimport", module: "os", names: [{ name: "path" }] },
      { id: "j", kind: "with", items: [], body: [] },
      { id: "k", kind: "try", body: [], handlers: [{ body: [] }] },
      { id: "l", kind: "raise" },
      { id: "m", kind: "assert", test: { id: "z", kind: "const", value: false } },
      { id: "n", kind: "delete", targets: [nameExpr("x")] },
      { id: "o", kind: "global", names: ["x"] },
      { id: "p", kind: "nonlocal", names: ["x"] },
      { id: "q", kind: "match", subject: nameExpr("x"), cases: [{ pattern: "case 1", body: [] }] },
      { id: "r", kind: "augassign", target: nameExpr("x"), op: "+", value: constInt(1) },
    ];
    for (const stmt of kinds) {
      const en = narrateStatement(stmt, "en");
      const fa = narrateStatement(stmt, "fa");
      expect(en.length).toBeGreaterThan(3);
      expect(/[\u0600-\u06FF]/.test(fa)).toBe(true);
    }
    const exprs: any[] = [
      { id: "e1", kind: "const", value: null }, { id: "e2", kind: "const", value: true },
      { id: "e3", kind: "unaryop", op: "not", operand: { id: "x", kind: "const", value: false } },
      { id: "e4", kind: "boolop", op: "and", values: [{ id: "x", kind: "const", value: true }, { id: "y", kind: "const", value: false }] },
      { id: "e5", kind: "attribute", value: nameExpr("dog"), attr: "name" },
      { id: "e6", kind: "subscript", value: nameExpr("items"), index: constInt(0) },
      { id: "e7", kind: "list", elts: [constInt(1), constInt(2)] },
      { id: "e8", kind: "dict", keys: [constStr("a")], values: [constInt(1)] },
      { id: "e9", kind: "joinedstr", parts: [] },
      { id: "e10", kind: "ifexp", test: { id: "c", kind: "const", value: true }, body: constInt(1), orelse: constInt(2) },
      { id: "e11", kind: "lambda", params: [], body: constInt(1) },
      { id: "e12", kind: "listcomp", elt: constInt(1), generators: [] },
      { id: "e13", kind: "await", value: callExpr("work", []) },
      { id: "e14", kind: "yield", value: constInt(1) },
      { id: "e15", kind: "yieldfrom", value: nameExpr("items") },
      { id: "e16", kind: "namedexpr", target: nameExpr("n"), value: constInt(1) },
      { id: "e17", kind: "starred", value: nameExpr("items") },
      { id: "e18", kind: "rawexpr", code: "x if y else z" },
    ];
    for (const expr of exprs) {
      expect(narrateExpression(expr, "en").length).toBeGreaterThan(2);
      expect(/[\u0600-\u06FF]/.test(narrateExpression(expr, "fa"))).toBe(true);
    }
    expect(narrateStatement(null, "en")).toContain("empty");
    expect(narrateStatement({ kind: "weird" } as any, "fa")).toMatch(/[\u0600-\u06FF]/);
    expect(narrateExpression(null, "fa")).toMatch(/[\u0600-\u06FF]/);
  });

  test("narrateNodeById finds statements and nested expressions", () => {
    const p = createProjectIR("p", "Narrate", "greeter");
    const file = p.tree[0] as FileNode;
    expect(narrateFileSummary(file.body, "main.py", "en")).toContain("top-level blocks");
    expect(narrateFileSummary(file.body, "main.py", "fa")).toMatch(/[\u0600-\u06FF]/);
    const stmtId = file.body[0].id;
    expect(narrateNodeById(file.body, stmtId, "en")).toContain("Set name to");
    const exprId = (file.body[0] as any).value.id;
    expect(narrateNodeById(file.body, exprId, "en")).toContain("ask the user");
    expect(narrateNodeById(file.body, "missing", "en")).toBe("");
    // Deeply nested / cyclic structures must not overflow the stack.
    const cyclic: any = { id: "loop", kind: "list", elts: [] };
    cyclic.elts.push(cyclic);
    expect(narrateNodeById([cyclic], "nope", "en")).toBe("");
  });
});

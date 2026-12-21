import { describe, expect, test } from "bun:test";
import { highlightPython } from "../src/pythonHighlight";

const flat = (code: string) => highlightPython(code).map((line) => line.map((t) => `${t.t}:${t.v}`).join("|"));

describe("python syntax highlighter", () => {
  test("keywords, builtins, numbers, strings and comments", () => {
    const out = flat('print("hi", 42) # note');
    expect(out[0]).toContain("builtin:print");
    expect(out[0]).toContain("str:\"hi\"");
    expect(out[0]).toContain("num:42");
    expect(out[0]).toContain("comment:# note");
  });
  test("preserves line count and handles triple-quoted docstrings across lines", () => {
    const code = 'def greet():\n    """Say\n    hello."""\n    for x in [1, 2]:\n        pass\n';
    const lines = highlightPython(code);
    expect(lines.length).toBe(5);
    expect(lines[0].some((t) => t.t === "kw" && t.v === "def")).toBe(true);
    expect(lines[1].some((t) => t.t === "str")).toBe(true);
    expect(lines[2].some((t) => t.t === "str" && t.v.includes("hello"))).toBe(true);
    expect(lines[3].some((t) => t.t === "kw" && t.v === "for")).toBe(true);
    expect(lines[4].some((t) => t.t === "kw" && t.v === "pass")).toBe(true);
  });
  test("handles f-strings, escaped quotes and Persian identifiers", () => {
    const code = 'name = "Ada\\"s"\nprint(f"Hello {name}!")\nسلام = 5';
    const out = flat(code);
    const lines = highlightPython(code);
    expect(out[0]).toContain("ident:name");
    expect(out[0]).toContain('str:"Ada\\"s"');
    expect(lines[1].some((t) => t.t === "str" && t.v.startsWith('f"'))).toBe(true);
    expect(out[2]).toContain("ident:سلام");
    expect(out[2]).toContain("num:5");
  });
  test("empty code yields no lines", () => {
    expect(highlightPython("")).toEqual([]);
    expect(highlightPython("\n")).toEqual([]);
  });
});

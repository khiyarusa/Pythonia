import { describe, expect, test, afterAll } from "bun:test";
import { readFileSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { startServer } from "../src/server";
import {
  createProjectIR,
  exportPreviewEntries,
  findTreeNode,
  isValidProjectIR,
  moveTreeNode,
  parseProject,
  renameTreeNode,
  deleteTreeNode,
  addTreeNode,
  serializeProject,
  type ProjectIR,
  type TreeNode,
} from "../src/ir";
import { validateProject, applyFix } from "../src/validator";
import { generateFileCode, generateProjectFiles } from "../src/codegen";
import { exportProjectFiles } from "../src/export";
import { comparePythonAst, importPythonFiles, importPythonSource } from "../src/importer";
import { stopAllRuns } from "../src/runner";

afterAll(() => stopAllRuns());

// Deterministic PRNG so failures are reproducible.
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a += 0x6d2b79f5;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function allNodes(tree: TreeNode[]): TreeNode[] {
  const out: TreeNode[] = [];
  const walk = (nodes: TreeNode[]) => {
    for (const n of nodes) {
      out.push(n);
      if (n.kind !== "file") walk(n.children);
    }
  };
  walk(tree);
  return out;
}

function compileBatch(codes: string[]): Array<string | null> {
  const script = `
import json, sys
codes = json.load(sys.stdin)
out = []
for code in codes:
    try:
        compile(code, "<gen>", "exec")
        out.append(None)
    except SyntaxError as e:
        out.append(f"{e.msg} (line {e.lineno})")
print(json.dumps(out))
`;
  const r = Bun.spawnSync(["python3", "-c", script], { stdin: new TextEncoder().encode(JSON.stringify(codes)), stdout: "pipe", stderr: "pipe" });
  if (r.exitCode !== 0) throw new Error("compile batch failed: " + r.stderr.toString());
  return JSON.parse(r.stdout.toString());
}

describe("importer conformance: tricky Python constructs round-trip by AST", () => {
  const snippets: Array<[string, string]> = [
    ["chained compare", "x = 1 < 2 < 3\n"],
    ["mixed bool precedence", "a = True\nb = False\nc = True\nx = a and b or c\ny = (a or b) and c\nz = not a and b\n"],
    ["power/negation precedence", "x = -2 ** 2\ny = (-2) ** 2\nz = 2 ** 3 ** 2\nw = (2 ** 3) ** 2\n"],
    ["slices", "a = [1, 2, 3, 4]\nb = a[1:2]\nc = a[::-1]\nd = a[:]\ne = a[::2]\n"],
    ["dict unpack and call kwargs", "def f(*args, **kwargs):\n    return args, kwargs\nbase = {\"a\": 1}\nd = {**base, \"b\": 2}\nr = f(*[1, 2], **{\"x\": 3})\n"],
    ["starred assignment", "a, *rest, b = [1, 2, 3, 4]\n"],
    ["signature kinds", "def g(a, b=2, /, c=3, *args, d, e=5, **kwargs) -> int:\n    return a\n"],
    ["defaults referencing names", "X = 5\ndef f(a=X, b=[1, 2], c={\"k\": X}):\n    return a\n"],
    ["fstring formats and conversion", "name = \"Ada\"\nx = f\"{name!r:>10}\"\ny = f\"{{{name}}}\"\nz = f\"{name=}\"\n"],
    ["fstring nested quotes", "x = f\"{'yes' if True else 'no'}\"\n"],
    ["docstring quotes", "def f():\n    \"\"\"Say \"hi\"\"\"\n    return 1\n"],
    ["single quote docstring", "def g():\n    '''it's fine'''\n    return 2\n"],
    ["docstring with backslash", "def h():\n    \"\"\"line1\\\\nline2\"\"\"\n    return 3\n"],
    ["lambda and call", "f = lambda x, y=2: x + y\nr = f(3)\n"],
    ["ifexp nested", "x = 1 if True else 2 if False else 3\n"],
    ["comprehensions multi", "a = [x + y for x in range(3) for y in range(2) if x != y]\nb = {k: v for k, v in [(1, 2), (3, 4)]}\nc = {x for x in [1, 1, 2]}\nd = sum(x for x in range(4))\n"],
    ["try except tuple", "try:\n    x = 1\nexcept (ValueError, TypeError) as exc:\n    raise RuntimeError(\"bad\") from exc\nelse:\n    x += 1\nfinally:\n    pass\n"],
    ["with multiple items", "with open(\"/tmp/a\") as a, open(\"/tmp/b\") as b:\n    pass\n"],
    ["async constructs", "async def main(items):\n    async with lock() as l:\n        pass\n    async for item in items:\n        await work(item)\n    return [x async for x in items]\n"],
    ["yield and yield from", "def gen():\n    yield 1\n    yield from [2, 3]\n    x = yield\n"],
    ["global nonlocal delete", "x = 1\ndef f():\n    global x\n    x += 1\n    del x\n"],
    ["relative imports", "from . import helper\nfrom .sub import thing as t\nfrom .. import parent\nfrom .a.b import c\n"],
    ["imports grouped", "import os, sys as system, a.b.c\nfrom x import (a, b as c,)\n"],
    ["decorators with calls", "import app\ndef deco(x):\n    return x\n@app.route(\"/x\", methods=[\"GET\"])\n@deco\ndef handler(a: int) -> str:\n    return str(a)\n"],
    ["annotated attrs", "class A:\n    x: int\n    y: str = \"hi\"\n\nclass B:\n    def f(self, a: list[int]) -> dict[str, int]:\n        self.z: int = 1\n        return {}\n"],
    ["matrix multiply and augassigns", "a = [[1]]\nb = [[2]]\nc = a @ b\nc += a\nc **= 2\nc >>= 1\nc &= 3\n"],
    ["bytes complex ellipsis", "b = b\"hello\"\nc = 1 + 2j\nd = ...\ne = ...\n"],
    ["numeric literal forms", "a = 0x10\nb = 0b101\nc = 0o17\nd = 1_000\nе = 1.5e-3\nf = .5\n"],
    ["unicode identifiers and strings", "سلام = \"دنیا\"\nprint(f\"سلام {سلام}!\")\n"],
    ["single line suites", "if True: x = 1\nwhile False: pass\nfor i in range(2): print(i)\n"],
    ["comments everywhere", "# top\nx = 1\ndef f():\n    # inside comment\n    return x\n# trailing\n"],
    ["comment only file", "# only a comment\n# second\n"],
    ["empty file", ""],
    ["global raw constructs", "match 1:\n    case 1:\n        x = 1\n"],
    ["raise bare and from", "try:\n    raise\nfinally:\n    pass\n"],
    ["assert with message", "assert 1 + 1 == 2, \"math\"\n"],
    ["nested functions classes", "class Outer:\n    class Inner:\n        def m(self):\n            def local(y=1):\n                return y\n            return local()\n"],
    ["chained call and subscript", "x = \" a b \".strip().split()[0]\n"],
    ["print star args", "print(*[1, 2], sep=\", \", end=\"\\n\")\n"],
    ["sets tuples dicts", "s = {1, 2, 3}\nt = (1,)\nu = ()\nv = {\"a\": 1, \"b\": 2}\n"],
    ["dict comp conditional", "d = {k: v for k, v in [(1, 2)] if k > 0}\n"],
    ["conditional lambda call", "r = (lambda x: x * 2)(5)\n"],
    ["yield from generator", "def wrap(it):\n    yield from it\n"],
    ["boolean constants", "a = True\nb = False\nc = None\n"],
    ["pep695 generic function", "def identity[T](value: T) -> T:\n    return value\n"],
    ["pep695 generic class", "class Box[T]:\n    def __init__(self, item: T):\n        self.item = item\n"],
    ["pep695 type alias", "type Pair = tuple[int, int]\n"],
    ["unicode string prefix", "x = u\"hello\"\ny = U'world'\n"],
    ["multidimensional slices", "a = [1, 2, 3]\nx = a[1:2, 3]\ny = a[1:2,]\nz = a[:, None]\n"],
    ["raw nested in functions", "def f(x):\n    match x:\n        case 1:\n            return \"one\"\n        case _:\n            return \"other\"\n"],
    ["raw nested in loops", "for i in range(2):\n    match i:\n        case 0:\n            print(\"zero\")\n"],
    ["multiline decorator", "@deco(\n    1,\n    2,\n)\ndef f():\n    return 1\n"],
    ["multiline decorator in class", "class C:\n    @deco(\n        1,\n        2,\n    )\n    def m(self):\n        return 1\n"],
    ["loop else and if elif", "for i in range(2):\n    pass\nelse:\n    print(i)\nwhile False:\n    pass\nelse:\n    pass\nif True:\n    pass\nelif False:\n    pass\nelse:\n    pass\n"],
    ["bare except and raise from None", "try:\n    pass\nexcept:\n    raise ValueError(\"x\") from None\n"],
    ["nonlocal and from star", "def outer():\n    x = 1\n    def inner():\n        nonlocal x\n        x += 1\n    return inner\nfrom os import *\n"],
    ["del multiple and walrus while", "a = [1, 2]\nb = 1\ndel a[0], b\nwhile (n := len(a)) > 0:\n    a.pop()\n"],
    ["multi if comprehension", "x = [i for i in range(5) if i > 1 if i % 2 == 1]\n"],
    ["lambda varargs", "f = lambda *args, **kw: (args, kw)\n"],
    ["yield in assignment", "def g():\n    x = yield 5\n    y = (yield from [1])\n    return x, y\n"],
    ["string annotation and defaults", "def f(a: \"int\" = 1, b: list[int] = []):\n    return a\n"],
    ["nested fstring format", "width = 5\ns = f\"{42:{width}}\"\n"],
    ["single element tuple assign", "x = 1,\n(a,) = x\n"],
    ["docstring trailing double quote", "def f():\n    '''abc\"'''\n    return 1\n"],
    ["docstring trailing double doublequote", "def f():\n    '''abc\"\"'''\n    return 1\n"],
    ["docstring with both quote styles", "def f():\n    '''has \"\"\" and 'quote' '''\n    return 1\n"],
    ["numeric constant attribute", "x = (1).bit_length()\n"],
    ["fstring string expression", "a = f\"{'yes' if True else 'no'}\"\nb = f\"{'it\\'s'}\"\n"],
    ["big integer literal", "big = 123456789012345678901234567890\nsmall = 42\n"],
  ];

  test("every tricky snippet imports and re-exports AST-equivalent Python", () => {
    const files = snippets.map(([label, source], i) => ({ path: `snippet_${i}.py`, content: source }));
    const res = importPythonFiles(files);
    // The project is valid as long as at least one file parsed; inspect per-file errors:
    if (!res.ok) {
      throw new Error("Import failed (" + res.errorCode + "): " + res.report.errors.map((e) => `${e.path}: ${e.message} @${e.line}`).join(" | "));
    }
    expect(res.ok).toBe(true);
    const mismatches: string[] = [];
    const byPath = new Map<string, any>();
    for (const f of res.report.files) {
      if (f.error) mismatches.push(`${snippets[Number(f.path.match(/_(\d+)/)?.[1])]?.[0]}: import failed (${f.error.message})`);
      byPath.set(f.path, f.fileId);
    }
    // Find exported code per file in importer input order by matching tree file names with same order via collect:
    const exportedByPath = new Map<string, string>();
    const walkTree = (nodes: TreeNode[], prefix: string) => {
      for (const n of nodes) {
        if (n.kind === "file") {
          const rel = prefix ? `${prefix}/${n.name}.py` : `${n.name}.py`;
          exportedByPath.set(rel, generateFileCode(n));
        } else {
          walkTree(n.children, prefix ? `${prefix}/${n.name}` : n.name);
        }
      }
    };
    walkTree(res.project!.tree, "");
    const relevant: Array<{ label: string; path: string; a: string; b?: string }> = [];
    snippets.forEach(([label, source], i) => {
      const path = `snippet_${i}.py`;
      if (exportedByPath.has(path)) relevant.push({ label, path, a: source, b: exportedByPath.get(path) });
    });
    const cmp = comparePythonAst(relevant.map((r) => ({ a: r.a, b: r.b ?? "" })));
    for (let i = 0; i < relevant.length; i++) {
      if (!cmp[i].ok) mismatches.push(`${relevant[i].label}: AST mismatch (${cmp[i].errorA ?? ""} ${cmp[i].errorB ?? ""})\n--- exported ---\n${relevant[i].b}`);
    }
    const compiled = compileBatch(relevant.map((r) => r.b ?? ""));
    compiled.forEach((err, i) => {
      if (err) mismatches.push(`${relevant[i].label}: exported does not compile: ${err}\n${relevant[i].b}`);
    });
    if (mismatches.length) {
      throw new Error("Conformance mismatches:\n" + mismatches.join("\n\n"));
    }
  });

  test("unsupported constructs stay verbatim Raw Code and comments are never dropped", () => {
    const source = `x = 1
type Alias = int
# keep this comment
try:
    pass
except* ValueError:
    pass
`;
    const res = importPythonSource(source, "raw.py");
    expect(res.ok).toBe(true);
    const file = res.project!.tree[0] as any;
    const raws = file.body.filter((s: any) => s.kind === "raw");
    expect(raws.length).toBeGreaterThanOrEqual(2);
    expect(raws.some((r: any) => r.code.includes("type Alias = int"))).toBe(true);
    expect(raws.some((r: any) => r.code.includes("except* ValueError:"))).toBe(true);
    const exported = generateFileCode(file);
    expect(exported).toContain("type Alias = int");
    expect(exported).toContain("except* ValueError:");
    expect(exported).toContain("keep this comment");
    expect(comparePythonAst([{ a: source, b: exported }])[0].ok).toBe(true);
    expect(res.report.rawStatements).toBeGreaterThanOrEqual(2);
    expect(res.report.commentsPreserved).toBeGreaterThanOrEqual(1);
  });

  test("random mutations never crash the importer; every parseable result round-trips", () => {
    const r = rng(987654);
    const bases = snippets.map(([, src]) => src).filter((x) => x.length > 0);
    const alphabet = "abc123()[]{}\"'#:,.=+-*/ \\n\\tسلام_";
    const files: Array<{ path: string; content: string }> = [];
    for (let i = 0; i < 50; i++) {
      let text = bases[Math.floor(r() * bases.length)];
      const edits = 1 + Math.floor(r() * 3);
      for (let e = 0; e < edits; e++) {
        const pos = Math.floor(r() * (text.length + 1));
        const kind = Math.floor(r() * 3);
        const ch = alphabet[Math.floor(r() * alphabet.length)];
        if (kind === 0 && text.length > 0) text = text.slice(0, pos) + text.slice(Math.min(pos + 1, text.length));
        else if (kind === 1) text = text.slice(0, pos) + ch + text.slice(pos);
        else if (text.length > 0) text = text.slice(0, pos) + ch + text.slice(Math.min(pos + 1, text.length));
      }
      files.push({ path: `mut_${i}.py`, content: text });
    }
    const res = importPythonFiles(files);
    expect(res).toBeTruthy();
    for (const err of res.report.errors) {
      expect(typeof err.path).toBe("string");
      expect(err.line).toBeGreaterThanOrEqual(1);
      expect(err.message.length).toBeGreaterThan(0);
    }
    const exportedByPath = new Map<string, string>();
    const walkTree = (nodes: TreeNode[], prefix: string) => {
      for (const n of nodes) {
        if (n.kind === "file") exportedByPath.set(prefix ? `${prefix}/${n.name}.py` : `${n.name}.py`, generateFileCode(n));
        else walkTree(n.children, prefix ? `${prefix}/${n.name}` : n.name);
      }
    };
    if (res.project) walkTree(res.project.tree, "");
    const okPaths = new Set(res.report.files.filter((f) => !f.error).map((f) => f.path));
    expect(okPaths.size).toBeGreaterThan(0);
    const pairs: Array<{ label: string; a: string; b: string }> = [];
    for (const f of files) {
      if (!okPaths.has(f.path)) continue;
      const b = exportedByPath.get(f.path);
      expect(b).toBeDefined();
      pairs.push({ label: f.path, a: f.content, b: b! });
    }
    const cmp = comparePythonAst(pairs.map((p) => ({ a: p.a, b: p.b })));
    const mismatches: string[] = [];
    cmp.forEach((c, i) => {
      if (!c.ok) mismatches.push(`${pairs[i].label}: AST mismatch (${c.errorA ?? ""} ${c.errorB ?? ""})\n---src---\n${pairs[i].a}\n---out---\n${pairs[i].b}`);
    });
    const compiled = compileBatch(pairs.map((p) => p.b));
    compiled.forEach((err, i) => { if (err) mismatches.push(`${pairs[i].label}: compile failed: ${err}\n${pairs[i].b}`); });
    if (mismatches.length) throw new Error("Mutation mismatch:\n" + mismatches.slice(0, 5).join("\n\n"));
  });
});

// ---------- random project generator for property tests ----------

function makeExpr(r: () => number, vars: string[], depth = 0): any {
  const pick = (n: number) => Math.floor(r() * n);
  const kinds = depth > 2
    ? ["num", "str", "bool", "var", "list"]
    : ["num", "str", "bool", "var", "math", "cmp", "not", "boolop", "ifexp", "list", "dict", "tuple", "fstring", "len", "to_str", "to_num", "index"];
  const kind = kinds[pick(kinds.length)];
  const id = "e" + Math.random().toString(36).slice(2);
  switch (kind) {
    case "num": return { id, kind: "const", value: pick(20) - 5, ctype: "int" };
    case "str": return { id, kind: "const", value: ["hi", "سلام", "", "a b", "x\"y"][pick(5)], ctype: "str" };
    case "bool": return { id, kind: "const", value: pick(2) === 0, ctype: "bool" };
    case "var": return { id, kind: "name", name: vars.length ? vars[pick(vars.length)] : "undefined_safe" };
    case "math": {
      const ops = ["+", "-", "*", "//", "%"];
      const op = ops[pick(ops.length)];
      const a = makeExpr(r, vars, depth + 1), b = makeExpr(r, vars, depth + 1);
      const zeroSafe = (x: any) => (x.kind === "const" && typeof x.value === "number" ? { ...x, value: Math.abs(x.value) + 1 } : x);
      const norm = (x: any) => (x.kind === "const" && typeof x.value === "string" ? { ...x, kind: "const", value: 1, ctype: "int" } : x.kind === "const" && typeof x.value === "boolean" ? { ...x, value: 1, ctype: "int" } : x);
      const left = zeroSafe(norm(a)), right = zeroSafe(norm(b));
      return { id, kind: "binop", op, left, right };
    }
    case "cmp": {
      const ops = ["==", "!=", "<", ">", "<=", ">="];
      return { id, kind: "compare", left: { id: id + "a", kind: "const", value: pick(10), ctype: "int" }, ops: [ops[pick(ops.length)]], comparators: [{ id: id + "b", kind: "const", value: pick(10), ctype: "int" }] };
    }
    case "not":
      return { id, kind: "unaryop", op: "not", operand: { id: id + "x", kind: "const", value: pick(2) === 0, ctype: "bool" } };
    case "boolop":
      return { id, kind: "boolop", op: pick(2) === 0 ? "and" : "or", values: [{ id: id + "a", kind: "const", value: pick(2) === 0, ctype: "bool" }, { id: id + "b", kind: "const", value: pick(2) === 0, ctype: "bool" }] };
    case "ifexp":
      return { id, kind: "ifexp", test: { id: id + "t", kind: "const", value: pick(2) === 0, ctype: "bool" }, body: makeExpr(r, vars, depth + 1), orelse: makeExpr(r, vars, depth + 1) };
    case "list":
      return { id, kind: "list", elts: Array.from({ length: pick(4) }, () => ({ id: id + Math.random(), kind: "const", value: pick(10), ctype: "int" })) };
    case "dict":
      return { id, kind: "dict", keys: [{ id: id + "k", kind: "const", value: "k" + pick(5), ctype: "str" }], values: [{ id: id + "v", kind: "const", value: pick(10), ctype: "int" }] };
    case "tuple":
      return { id, kind: "tuple", elts: [{ id: id + "a", kind: "const", value: pick(5), ctype: "int" }] };
    case "fstring":
      return { id, kind: "joinedstr", parts: [{ text: "v=" }, { expr: { id: id + "v", kind: "const", value: pick(10), ctype: "int" } }] };
    case "len":
      return { id, kind: "call", func: { id: id + "f", kind: "name", name: "len" }, args: [{ id: id + "l", kind: "list", elts: [{ id: id + "e", kind: "const", value: 1, ctype: "int" }] }] };
    case "to_str":
      return { id, kind: "call", func: { id: id + "f", kind: "name", name: "str" }, args: [{ id: id + "n", kind: "const", value: pick(10), ctype: "int" }] };
    case "to_num":
      return { id, kind: "call", func: { id: id + "f", kind: "name", name: "int" }, args: [{ id: id + "s", kind: "const", value: String(pick(10)), ctype: "str" }] };
    default:
      return { id, kind: "subscript", value: { id: id + "l", kind: "list", elts: [{ id: id + "e", kind: "const", value: pick(9), ctype: "int" }] }, index: { id: id + "i", kind: "const", value: 0, ctype: "int" } };
  }
}

function makeStmts(r: () => number, vars: string[], depth = 0, functionAllowed = true): any[] {
  const pick = (n: number) => Math.floor(r() * n);
  const count = 1 + pick(4);
  const out: any[] = [];
  for (let i = 0; i < count; i++) {
    const id = "s" + Math.random().toString(36).slice(2);
    const which = pick(depth > 1 ? 4 : 9);
    if (which <= 1) {
      const name = "v" + out.length + "_" + i;
      out.push({ id, kind: "assign", targets: [{ id: id + "t", kind: "name", name }], value: makeExpr(r, vars) });
      vars.push(name);
    } else if (which === 2) {
      out.push({ id, kind: "expr", value: { id: id + "p", kind: "call", func: { id: id + "pf", kind: "name", name: "print" }, args: [makeExpr(r, vars)] } });
    } else if (which === 3) {
      out.push({ id, kind: "assert", test: { id: id + "t", kind: "const", value: true, ctype: "bool" }, msg: { id: id + "m", kind: "const", value: "ok", ctype: "str" } });
    } else if (which === 4) {
      const name = "v" + out.length + "_" + i;
      out.push({ id, kind: "assign", targets: [{ id: id + "t", kind: "name", name }], type: "int", value: { id: id + "n", kind: "const", value: pick(10), ctype: "int" } });
      vars.push(name);
    } else if (which === 5) {
      out.push({ id, kind: "if", test: { id: id + "c", kind: "const", value: pick(2) === 0, ctype: "bool" }, body: makeStmts(r, vars, depth + 1), ...(pick(2) === 0 ? { orelse: makeStmts(r, vars, depth + 1) } : {}) });
    } else if (which === 6) {
      out.push({ id, kind: "for", target: { id: id + "v", kind: "name", name: "item" }, iter: { id: id + "l", kind: "list", elts: [{ id: id + "e", kind: "const", value: 1, ctype: "int" }] }, body: makeStmts(r, vars, depth + 1) });
    } else if (which === 7) {
      out.push({ id, kind: "try", body: makeStmts(r, vars, depth + 1), handlers: [{ type: "Exception", body: [{ id: id + "p", kind: "pass" }] }] });
    } else if (which === 8 && functionAllowed) {
      const fname = "fn" + i;
      out.push({ id, kind: "functiondef", name: fname, params: [{ name: "arg", type: "int" }], returns: "int", body: [{ id: id + "r", kind: "return", value: { id: id + "n", kind: "name", name: "arg" } }] });
    } else {
      out.push({ id, kind: "while", test: { id: id + "c", kind: "const", value: false, ctype: "bool" }, body: [{ id: id + "p", kind: "pass" }] });
    }
  }
  return out;
}

describe("property tests: generated programs compile, mirror and round-trip", () => {
  test("40 random programs compile and survive export -> import -> export", () => {
    const r = rng(20260101);
    const codes: string[] = [];
    const projects: ProjectIR[] = [];
    for (let i = 0; i < 40; i++) {
      const p = createProjectIR("p" + i, "Fuzz " + i, "blank");
      const file = p.tree[0];
      if (file.kind === "file") file.body = makeStmts(r, [], 0, true);
      projects.push(p);
      codes.push(generateFileCode(file));
    }
    const comp = compileBatch(codes);
    const bad = comp.map((err, i) => (err ? `program ${i}: ${err}\n${codes[i]}` : null)).filter(Boolean);
    expect(bad).toEqual([]);

    // Round-trip a subset through the importer in one batch
    const files = projects.slice(0, 12).map((p, i) => ({ path: `fuzz_${i}.py`, content: generateProjectFiles(p)[0].content }));
    const res = importPythonFiles(files);
    expect(res.ok).toBe(true);
    const exportedAgain = res.project!.tree.filter((n) => n.kind === "file").map((f: any) => generateFileCode(f));
    const originals = files.map((f) => f.content);
    const pairs = originals.map((a, i) => ({ a, b: exportedAgain[i] }));
    const cmp = comparePythonAst(pairs);
    const diffs = cmp.map((c, i) => (c.ok ? null : `file ${i}: ${c.errorA ?? ""} ${c.errorB ?? ""}\n---A---\n${pairs[i].a}\n---B---\n${pairs[i].b}`)).filter(Boolean);
    expect(diffs).toEqual([]);
    // export determinism
    for (const p of projects) {
      expect(JSON.stringify(exportProjectFiles(p))).toBe(JSON.stringify(exportProjectFiles(p)));
    }
  });
});

describe("property tests: tree operations preserve invariants", () => {
  test("random add/rename/delete/move sequences keep valid unique names and IDs", () => {
    const r = rng(424242);
    let project = createProjectIR("p", "Tree Fuzz", "blank");
    const names = ["alpha", "beta", "gamma", "delta", "سلام", "eps", "zeta", "class", "2bad", "bad name", "__init__"];
    const kinds = ["file", "file", "folder", "package"] as const;
    for (let step = 0; step < 350; step++) {
      const nodes = allNodes(project.tree);
      const pick = (n: number) => Math.floor(r() * n);
      const op = pick(10);
      if (op < 4) {
        const parent = nodes.length && pick(2) === 0 ? nodes[pick(nodes.length)] : null;
        const kind = kinds[pick(kinds.length)];
        const name = names[pick(names.length)] + (pick(2) === 0 ? "" : String(pick(5)));
        let parentId: string | null = null;
        if (parent && parent.kind !== "file") parentId = parent.id;
        const res = addTreeNode(project, parentId, kind, name);
        if (res.ok && res.project) project = res.project;
      } else if (op < 6 && nodes.length) {
        const target = nodes[pick(nodes.length)];
        const res = renameTreeNode(project, target.id, names[pick(names.length)] + String(pick(9)));
        if (res.ok && res.project) project = res.project;
      } else if (op < 8 && nodes.length) {
        const target = nodes[pick(nodes.length)];
        const folders = nodes.filter((n) => n.kind !== "file" || n.id === target.id);
        const dest = pick(3) === 0 ? null : folders[pick(folders.length)]?.id ?? null;
        const res = moveTreeNode(project, target.id, dest);
        if (res.ok && res.project) project = res.project;
      } else if (nodes.length > 1) {
        const target = nodes[pick(nodes.length)];
        const res = deleteTreeNode(project, target.id);
        if (res.ok && res.project) project = res.project;
      }
      // invariants
      expect(isValidProjectIR(project)).toBe(true);
      const parsed = parseProject(serializeProject(project));
      expect(parsed.ok).toBe(true);
      const all = allNodes(project.tree);
      const ids = all.map((n) => n.id);
      expect(new Set(ids).size).toBe(ids.length);
      const preview = exportPreviewEntries(project.tree);
      expect(new Set(preview.map((p) => p.path)).size).toBe(preview.length);
      const diags = validateProject(project);
      for (const code of ["duplicate-name", "invalid-name", "keyword-name", "reserved-name"]) {
        expect(diags.some((d) => d.code === code)).toBe(false);
      }
      if (step % 25 === 0) {
        const files = generateProjectFiles(project);
        expect(files.map((f) => f.path)).toEqual(preview.filter((p) => /\.py$/.test(p.name)).map((p) => p.path));
        // Every diagnostic fix that exists must apply without crashing and yield a valid IR.
        for (const d of validateProject(project).filter((x) => x.fix)) {
          const res = applyFix(project, d);
          if (res.ok) {
            expect(isValidProjectIR(res.project)).toBe(true);
            expect(parseProject(serializeProject(res.project)).ok).toBe(true);
          }
        }
      }
    }
  });

  test("parseProject and validator reject junk without throwing", () => {
    const r = rng(77);
    const chars = "{}[]\":,abc123\\n \\u0000سلام";
    for (let i = 0; i < 120; i++) {
      let s = "";
      const len = Math.floor(r() * 80);
      for (let k = 0; k < len; k++) s += chars[Math.floor(r() * chars.length)];
      const parsed = parseProject(s);
      expect(parsed.ok).toBe(false);
    }
    expect(parseProject("null").ok).toBe(false);
    expect(parseProject("[]").ok).toBe(false);
    expect(parseProject("{\"schemaVersion\":1}").ok).toBe(false);
    const wrong = { schemaVersion: 99, id: "x", name: "x", tree: [], settings: {}, createdAt: "", updatedAt: "" };
    expect(parseProject(JSON.stringify(wrong)).ok).toBe(false);
    const diags = validateProject(wrong as any);
    expect(diags.some((d) => d.code === "unsupported-schema")).toBe(true);
    // applying a fix to a diagnostic without fix is handled
    const noFix = applyFix(createProjectIR("p", "x", "blank"), { id: "d", severity: "error", code: "x" });
    expect(noFix.ok).toBe(false);
  });
});

describe("server API robustness", () => {
  // The venv endpoint can take a few seconds on slow CI runners because it
  // creates a real virtual environment; keep a generous timeout for that real
  // boundary check instead of timing out at Bun's 5s default.
  test("malformed/unknown API requests return JSON errors, not crashes", async () => {
    const port = 4950 + Math.floor(Math.random() * 40);
    const server = startServer(port);
    try {
      const base = `http://127.0.0.1:${port}`;
      const health = await fetch(`${base}/api/health`).then((r) => r.json());
      expect(health.ok).toBe(true);
      const badImport = await fetch(`${base}/api/import`, { method: "POST", headers: { "content-type": "application/json" }, body: "{not json" });
      expect(badImport.status).toBe(400);
      const emptyImport = await fetch(`${base}/api/import`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ files: [] }) });
      expect(emptyImport.status).toBe(400);
      const badStatus = await fetch(`${base}/api/packages/status`);
      expect(badStatus.status).toBe(400);
      const badDebug = await fetch(`${base}/api/debug`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ project: { nope: true } }) });
      expect(badDebug.status).toBe(400);
      const badRun = await fetch(`${base}/api/run`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ project: 1 }) });
      expect(badRun.status).toBe(400);
      const badTests = await fetch(`${base}/api/tests/run`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ project: null }) });
      expect(badTests.status).toBe(400);
      const missingRun = await fetch(`${base}/api/run/does-not-exist?since=0`);
      expect(missingRun.status).toBe(404);
      const badVenv = await fetch(`${base}/api/packages/venv`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ projectId: "../../etc" }) });
      // projectId is just hashed into a venv folder name, but ensure it still responds safely
      expect([200, 400]).toContain(badVenv.status);
    } finally {
      server.stop(true);
    }
  }, 30000);
});

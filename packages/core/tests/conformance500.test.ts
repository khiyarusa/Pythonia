import { describe, expect, test } from "bun:test";
import { CONFORMANCE_CORPUS, buildConformanceCorpus } from "./corpus";
import { comparePythonAst, importPythonFiles, importPythonSource } from "../src/importer";
import { generateFileCode } from "../src/codegen";
import { exportProjectFiles } from "../src/export";
import { validateProject } from "../src/validator";
import { isValidProjectIR, type TreeNode } from "../src/ir";

function compileBatch(codes: string[]): Array<string | null> {
  const script = `
import json, sys
codes = json.load(sys.stdin)
out = []
for code in codes:
    try:
        compile(code, "<corpus>", "exec")
        out.append(None)
    except SyntaxError as e:
        out.append(f"{e.msg} (line {e.lineno})")
print(json.dumps(out))
`;
  const r = Bun.spawnSync(["python3", "-c", script], {
    stdin: new TextEncoder().encode(JSON.stringify(codes)),
    stdout: "pipe",
    stderr: "pipe",
  });
  if (r.exitCode !== 0) throw new Error("compile batch failed: " + r.stderr.toString());
  return JSON.parse(r.stdout.toString());
}

function exportedByPath(tree: TreeNode[]): Map<string, { code: string; file: any }> {
  const out = new Map<string, { code: string; file: any }>();
  const walk = (nodes: TreeNode[], prefix: string) => {
    for (const n of nodes) {
      if (n.kind === "file") {
        const p = prefix ? `${prefix}/${n.name}.py` : `${n.name}.py`;
        out.set(p, { code: generateFileCode(n), file: n });
      } else {
        walk(n.children, prefix ? `${prefix}/${n.name}` : n.name);
      }
    }
  };
  walk(tree, "");
  return out;
}

describe("Stage 22: 500-program Python conformance corpus", () => {
  const corpus = buildConformanceCorpus();

  test("corpus has exactly 500 unique programs covering the promised constructs", () => {
    expect(CONFORMANCE_CORPUS).toEqual(corpus);
    expect(corpus.length).toBe(500);
    expect(new Set(corpus.map((p) => p.name)).size).toBe(500);
    expect(new Set(corpus.map((p) => p.code)).size).toBe(500);
    const all = corpus.map((p) => p.name).join("\n");
    for (const needle of [
      "match-literal",
      "match-sequence",
      "match-mapping",
      "match-class",
      "metaclass-",
      "descriptor-",
      "property-",
      "abc-",
      "dataclass-",
      "typing-protocol",
      "typing-typeddict",
      "typing-self",
      "typing-literal",
      "contextlib-",
      "functools-",
      "itertools-",
      "decorator-args-",
      "star-args-",
      "walrus-",
      "fstring-spec-",
    ]) {
      expect(all).toContain(needle);
    }
  });

  test("all 500 programs import without raw fallback, validate, and export AST-identical compilable Python", () => {
    const files = corpus.map((p, i) => ({ path: `prog_${String(i).padStart(3, "0")}.py`, content: p.code }));
    const res = importPythonFiles(files, { name: "Conformance 500" });
    expect(res.ok).toBe(true);
    expect(res.report.errors).toEqual([]);
    expect(res.report.files.filter((f) => f.error)).toEqual([]);
    expect(res.report.files.length).toBe(500);
    // Every Stage 22 construct must be represented with real IR, not Raw Code.
    expect(res.report.rawStatements).toBe(0);
    expect(res.report.rawExpressions).toBe(0);
    expect(isValidProjectIR(res.project)).toBe(true);
    const diags = validateProject(res.project!);
    expect(diags.filter((d) => d.severity === "error")).toEqual([]);

    const exported = exportedByPath(res.project!.tree);
    expect(exported.size).toBe(500);
    const pairs = files.map((f) => ({ path: f.path, a: f.content, b: exported.get(f.path)?.code ?? "" }));
    for (const p of pairs) expect(p.b.length).toBeGreaterThan(0);

    const cmp = comparePythonAst(pairs.map((p) => ({ a: p.a, b: p.b })));
    const mismatches: string[] = [];
    cmp.forEach((c, i) => {
      if (!c.ok) {
        mismatches.push(`${pairs[i].path}: AST mismatch (${c.errorA ?? ""} ${c.errorB ?? ""})\n--- source ---\n${pairs[i].a}\n--- exported ---\n${pairs[i].b}`);
      }
    });
    if (mismatches.length) throw new Error("500 corpus AST mismatches:\n" + mismatches.slice(0, 3).join("\n\n"));

    const compiled = compileBatch(pairs.map((p) => p.b));
    const bad = compiled
      .map((err, i) => (err ? `${pairs[i].path}: compile failed: ${err}\n${pairs[i].b}` : null))
      .filter(Boolean);
    if (bad.length) throw new Error("500 corpus compile failures:\n" + bad.slice(0, 5).join("\n\n"));

    // Export determinism at the project level.
    const a = exportProjectFiles(res.project!, { includeMeta: false });
    const b = exportProjectFiles(res.project!, { includeMeta: false });
    expect(a.length).toBe(500);
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
  });

  test("structured IR for match and class keywords round-trips through Project IR", () => {
    const src = `class Meta(type):\n    pass\n\nclass Widget(metaclass=Meta):\n    value = 1\n\ndef classify(x):\n    match x:\n        case [a, b] if a > b:\n            return a\n        case {"k": value}:\n            return value\n        case Widget(value=thing):\n            return thing\n        case _:\n            return 0\n`;
    const res = importPythonSource(src, "structured.py");
    expect(res.ok).toBe(true);
    expect(res.report.rawStatements).toBe(0);
    expect(res.report.rawExpressions).toBe(0);
    const file: any = res.project!.tree[0];
    const cls = file.body.find((s: any) => s.kind === "classdef" && s.name === "Widget");
    expect(cls.keywords).toHaveLength(1);
    expect(cls.keywords[0].name).toBe("metaclass");
    expect(cls.keywords[0].value).toMatchObject({ kind: "name", name: "Meta" });
    const fn = file.body.find((s: any) => s.kind === "functiondef");
    const match = fn.body.find((s: any) => s.kind === "match");
    expect(match.cases.map((c: any) => c.pattern)).toEqual(["[a, b]", '{"k": value}', "Widget(value=thing)", "_"]);
    expect(match.cases[0].guard).toMatchObject({ kind: "compare", ops: [">"] });
    const exported = generateFileCode(file);
    expect(comparePythonAst([{ a: src, b: exported }])[0].ok).toBe(true);
    expect(validateProject(res.project!).filter((d) => d.severity === "error")).toEqual([]);
  });
});

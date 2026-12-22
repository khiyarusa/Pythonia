import { describe, expect, test } from "bun:test";
import { mkdtempSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createProjectIR, newFile, newFolder, type FileNode, type ProjectIR } from "../src/ir";
import { generateFileCode, generateProjectFiles } from "../src/codegen";
import { exportProjectFiles, exportSingleFile } from "../src/export";
import { comparePythonAst, importPythonFiles, importPythonSource, importErrorText } from "../src/importer";
import { importPythonDirectory } from "../src/importer-fs";

function structureOf(tree: any[], prefix = ""): string[] {
  const out: string[] = [];
  for (const n of tree) {
    if (n.kind === "file") out.push((prefix ? prefix + "/" : "") + n.name + ".py");
    else {
      const p = prefix ? prefix + "/" + n.name : n.name;
      if (n.kind === "package") out.push(p + "/__init__.py");
      out.push(...structureOf(n.children, p));
    }
  }
  return out.sort();
}

describe("importer: supported Python -> IR -> export", () => {
  const sample = `"""Tiny demo module."""
from __future__ import annotations
import os, sys as system
from dataclasses import dataclass
from enum import Enum


# A top-level comment
@dataclass
class Point:
    x: int
    y: int = 0


class Color(Enum):
    RED = 1
    BLUE = 2


class Animal:
    def __init__(self, name: str):
        self.name = name

    def speak(self) -> str:
        return f"{self.name} makes a sound"


class Dog(Animal):
    def speak(self) -> str:
        return f"{self.name} says woof"

    @staticmethod
    def kind() -> str:
        return "dog"


def squares(n: int) -> list[int]:
    return [i * i for i in range(n) if i % 2 == 0]


def counter(limit: int):
    for i in range(limit):
        yield i


async def main() -> str:
    await asyncio.sleep(0)
    return "async"


def read_head(path: str) -> str:
    with open(path) as fh:
        return fh.readline()


numbers = [1, 2, 3]
doubled = [n * 2 for n in numbers]
lookup = {n: n * n for n in numbers}
total = sum(x for x in numbers)
result = squares(5)
if total > 5 and not False:
    print(f"Total is {total}")
else:
    print("small")
try:
    value = int("4")
except ValueError as exc:
    raise RuntimeError("bad") from exc
finally:
    pass
`;
  test("imports a rich Python file and re-exports AST-equivalent code", () => {
    const res = importPythonSource(sample, "demo.py");
    expect(res.ok).toBe(true);
    expect(res.project).toBeTruthy();
    const file = res.project!.tree[0] as FileNode;
    expect(file.name).toBe("demo");
    // supported constructs should become real IR nodes
    const kinds = file.body.map((s) => s.kind);
    expect(kinds).toContain("classdef");
    expect(kinds).toContain("functiondef");
    expect(kinds).toContain("if");
    expect(kinds).toContain("try");
    expect(kinds).toContain("import");
    expect(kinds).toContain("fromimport");
    const allKinds = JSON.stringify(file.body);
    for (const kind of ["for", "listcomp", "dictcomp", "genexp", "yield", "await", "with", "try", "classdef", "functiondef"]) {
      expect(allKinds).toContain(`"kind":"${kind}"`);
    }
    const exported = generateFileCode(file);
    const cmp = comparePythonAst([{ a: sample, b: exported }]);
    expect(cmp[0].errorA).toBeNull();
    expect(cmp[0].errorB).toBeNull();
    expect(cmp[0].ok).toBe(true);
    expect(exported).toContain("# A top-level comment");
    const point = file.body.find((s) => s.kind === "classdef" && s.name === "Point") as any;
    expect(point.decorators).toEqual(["dataclass"]);
    expect(point.body[0]).toMatchObject({ kind: "assign", type: "int" });
    expect(point.body[0].value).toBeUndefined();
    const dog = file.body.find((s) => s.kind === "classdef" && s.name === "Dog") as any;
    expect(dog.bases).toEqual(["Animal"]);
    const mainFn = file.body.find((s) => s.kind === "functiondef" && s.name === "main") as any;
    expect(mainFn.isAsync).toBe(true);
    expect(mainFn.returns).toBe("str");
    expect(res.report.commentsPreserved).toBeGreaterThanOrEqual(1);
  });

  test("starters survive export -> import -> export (AST equal, structure equal)", () => {
    for (const starter of ["hello", "greeter", "data"]) {
      const original = createProjectIR("p", "Starter", starter);
      const exported = generateProjectFiles(original);
      const res = importPythonFiles(exported.map((f) => ({ path: f.path, content: f.content })));
      expect(res.ok).toBe(true);
      const again = generateProjectFiles(res.project!);
      expect(again.map((f) => f.path)).toEqual(exported.map((f) => f.path));
      for (let i = 0; i < exported.length; i++) {
        const cmp = comparePythonAst([{ a: exported[i].content, b: again[i].content }]);
        expect(cmp[0].ok).toBe(true);
      }
    }
  });

  test("nested folders, packages, non-empty __init__.py and Persian identifiers round-trip", () => {
    const project: ProjectIR = createProjectIR("p", "Package Demo", "blank");
    const pkg = newFolder("برنامه", "package");
    pkg.initBody = [
      { id: "init_s", kind: "raw", code: '"""Package docs."""' },
      { id: "init_a", kind: "assign", targets: [{ id: "init_t", kind: "name", name: "version" }], value: { id: "init_v", kind: "const", value: 1, ctype: "int" } },
    ];
    const util = newFolder("tools", "folder");
    const helper = newFile("کمکی", [
      { id: "f1", kind: "functiondef", name: "سلام", params: [{ name: "نام", type: "str" }], returns: "str", body: [
        { id: "r1", kind: "return", value: { id: "fs1", kind: "joinedstr", parts: [{ text: "سلام " }, { expr: { id: "n1", kind: "name", name: "نام" } }] } },
      ] },
    ]);
    util.children.push(helper);
    const main = newFile("main", [
      { id: "i1", kind: "fromimport", module: "برنامه.tools.کمکی", names: [{ name: "سلام" }] },
      { id: "i2", kind: "fromimport", module: "برنامه", names: [{ name: "version" }] },
      { id: "e1", kind: "expr", value: { id: "c1", kind: "call", func: { id: "c2", kind: "name", name: "print" }, args: [{ id: "c3", kind: "call", func: { id: "c4", kind: "name", name: "سلام" }, args: [{ id: "c5", kind: "const", value: "دنیا", ctype: "str" }] }] } },
    ]);
    pkg.children.push(util);
    project.tree = [pkg, main];
    const files = exportProjectFiles(project, { includeMeta: false });
    const res = importPythonFiles(files.map((f) => ({ path: f.path, content: f.content })));
    expect(res.ok).toBe(true);
    // imported project mirrors paths exactly, including __init__.py content
    expect(structureOf(res.project!.tree)).toEqual(structureOf(project.tree));
    const files2 = exportProjectFiles(res.project!, { includeMeta: false });
    expect(files2.map((f) => f.path)).toEqual(files.map((f) => f.path));
    for (let i = 0; i < files.length; i++) {
      expect(comparePythonAst([{ a: files[i].content, b: files2[i].content }])[0].ok).toBe(true);
    }
    const initFile = files2.find((f) => f.path.endsWith("__init__.py"))!;
    expect(initFile.content).not.toBe("");
    expect(initFile.content).toContain("version = 1");
  });
});

describe("importer: Raw Code fallback and comments", () => {
  test("match statements map to structured IR while inline-comment statements stay Raw Code", () => {
    const source = `x = 1  # keep me
match x:
    case 1:
        y = "one"
    case _:
        y = "other"
print(y)
`;
    const res = importPythonSource(source, "raw_demo.py");
    expect(res.ok).toBe(true);
    const file = res.project!.tree[0] as FileNode;
    const raws = file.body.filter((s) => s.kind === "raw") as any[];
    expect(raws.length).toBe(1);
    expect(raws[0].code).toBe("x = 1  # keep me");
    const match: any = file.body.find((s) => s.kind === "match");
    expect(match).toBeTruthy();
    expect(match.cases.length).toBe(2);
    expect(match.cases[0].pattern).toBe("1");
    expect(match.cases[1].pattern).toBe("_");
    expect(match.cases[0].body[0]).toMatchObject({ kind: "assign" });
    expect(res.report.rawStatements).toBe(1);
    expect(res.report.commentsPreserved).toBe(1);
    const exported = generateFileCode(file);
    expect(exported).toContain("x = 1  # keep me");
    expect(exported).toContain("    case _:");
    const cmp = comparePythonAst([{ a: source, b: exported }]);
    expect(cmp[0].ok).toBe(true);
  });

  test("comment-only lines between statements are preserved and never dropped", () => {
    const source = `# first comment
x = 1
# middle comment
y = 2
# trailing comment
`;
    const res = importPythonSource(source, "comments.py");
    expect(res.ok).toBe(true);
    const exported = generateFileCode(res.project!.tree[0] as FileNode);
    expect(exported).toContain("# first comment");
    expect(exported).toContain("# middle comment");
    expect(exported).toContain("# trailing comment");
    expect(exported).toContain("x = 1");
    expect(exported).toContain("y = 2");
  });

  test("unsupported expressions become RawExpr and preserve behavior", () => {
    const source = `w = (n := 5)\nprint(w)\nz = complex(1, 2)\nprint(z)\n`;
    const res = importPythonSource(source, "expr.py");
    expect(res.ok).toBe(true);
    const file = res.project!.tree[0] as FileNode;
    expect(file.body.some((s) => s.kind === "assign" && (s as any).value?.kind === "namedexpr" || (s as any).value?.kind === "rawexpr")).toBe(true);
    const exported = generateFileCode(file);
    expect(comparePythonAst([{ a: source, b: exported }])[0].ok).toBe(true);
  });

  test("syntax errors return friendly details and do not crash", () => {
    const bad = "def broken(:\n    pass\n";
    const res = importPythonSource(bad, "broken.py");
    expect(res.ok).toBe(false);
    expect(res.errorCode).toBe("parse_error");
    expect(res.error?.path).toBe("broken.py");
    expect(res.error?.line).toBe(1);
    expect(res.error?.type).toBe("SyntaxError");
    expect(importErrorText(res.error!, "en")).toContain("broken.py");
    expect(importErrorText(res.error!, "fa")).toContain("broken.py");
  });

  test("empty file list is rejected cleanly", () => {
    const res = importPythonFiles([]);
    expect(res.ok).toBe(false);
    expect(res.errorCode).toBe("no_files");
  });
});

describe("importer: filesystem directory import", () => {
  test("imports a directory recursively, skips caches and non-python files, preserves __init__.py", () => {
    const dir = mkdtempSync(join(tmpdir(), "pythonia-imp-"));
    mkdirSync(join(dir, "pkg", "sub"), { recursive: true });
    mkdirSync(join(dir, "pkg", "__pycache__"), { recursive: true });
    mkdirSync(join(dir, "__pycache__"), { recursive: true });
    writeFileSync(join(dir, "main.py"), "from pkg import helper\nprint(helper.value)\n");
    writeFileSync(join(dir, "pkg", "__init__.py"), "from .helper import value\n");
    writeFileSync(join(dir, "pkg", "helper.py"), "value = 42\n");
    writeFileSync(join(dir, "pkg", "__pycache__", "helper.py"), "junk");
    writeFileSync(join(dir, "README.md"), "# docs");
    const res = importPythonDirectory(dir, { name: "My Folder", maxTotalBytes: 100000 });
    expect(res.ok).toBe(true);
    expect(res.project!.name).toBe("My Folder");
    expect(structureOf(res.project!.tree)).toEqual([
      "main.py",
      "pkg/__init__.py",
      "pkg/helper.py",
    ]);
    expect(res.report.skipped.some((s) => s.includes("README.md"))).toBe(true);
    expect(res.report.skipped.some((s) => s.includes("__pycache__"))).toBe(true);
    const files = exportProjectFiles(res.project!, { includeMeta: false });
    const init = files.find((f) => f.path === "pkg/__init__.py")!;
    expect(init.content).toContain("from .helper import value");
    // exported project runs
    const outDir = mkdtempSync(join(tmpdir(), "pythonia-imp-out-"));
    const { exportProjectToDirectory } = require("../src/export-fs");
    exportProjectToDirectory(res.project!, join(outDir, "app"));
    const run = Bun.spawnSync(["python3", join(outDir, "app", "main.py")], { stdout: "pipe", stderr: "pipe" });
    expect(run.stderr.toString()).toBe("");
    expect(run.stdout.toString()).toBe("42\n");
  });
});

describe("importer CLI", () => {
  test("imports a .py file to project JSON and reports friendly syntax errors", () => {
    const dir = mkdtempSync(join(tmpdir(), "pythonia-impcli-"));
    const pyPath = join(dir, "hello_import.py");
    writeFileSync(pyPath, '# hi\nprint("imported ok")\n');
    const outPath = join(dir, "out.json");
    const cli = join(import.meta.dir, "..", "src", "cli.ts");
    const ok = Bun.spawnSync(["bun", "run", cli, "import", pyPath, "--out", outPath], { stdout: "pipe", stderr: "pipe" });
    expect(ok.stderr.toString()).toBe("");
    expect(ok.exitCode).toBe(0);
    expect(ok.stdout.toString()).toContain("Imported 1 file");
    expect(ok.stdout.toString()).toContain("kept 1 comment");
    const parsed = require("../src/ir").parseProject(require("node:fs").readFileSync(outPath, "utf8"));
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.project.tree[0].name).toBe("hello_import");
      const run = Bun.spawnSync(["bun", "run", cli, "run", outPath], { stdout: "pipe", stderr: "pipe" });
      expect(run.exitCode).toBe(0);
      expect(run.stdout.toString()).toBe("imported ok\n");
    }
    const badPath = join(dir, "broken.py");
    writeFileSync(badPath, "def broken(:\n    pass\n");
    const bad = Bun.spawnSync(["bun", "run", cli, "import", badPath, "--fa"], { stdout: "pipe", stderr: "pipe" });
    expect(bad.exitCode).toBe(1);
    expect(bad.stderr.toString()).toContain("broken.py");
    expect(/[\u0600-\u06FF]/.test(bad.stderr.toString())).toBe(true);
  });
});

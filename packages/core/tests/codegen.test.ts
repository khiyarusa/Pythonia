import { describe, expect, test } from "bun:test";
import { createProjectIR, newFile, newFolder, type ProjectIR } from "../src/ir";
import { generateFileCode, generateProjectFiles, generateStatement, printExpr } from "../src/codegen";

function pyCompiles(code: string): { ok: boolean; err: string } {
  const r = Bun.spawnSync(["python3", "-c", "import sys; compile(sys.stdin.read(), '<gen>', 'exec')"], {
    stdin: new TextEncoder().encode(code),
    stdout: "pipe",
    stderr: "pipe",
  });
  return { ok: r.exitCode === 0, err: r.stderr.toString() };
}

describe("codegen starters", () => {
  test("all starter projects compile and run", () => {
    const cases: Array<[string, string]> = [
      ["blank", ""],
      ["hello", "Hello, world!\n"],
      ["greeter", "What's your name? Hello, Ada! Nice to meet you.\n"],
      ["data", "Total: 14\n"],
    ];
    for (const [starter, expected] of cases) {
      const p = createProjectIR("p", "Test", starter);
      const files = generateProjectFiles(p);
      expect(files.length).toBe(1);
      const code = files[0].content;
      const comp = pyCompiles(code);
      expect(comp.ok).toBe(true);
      if (starter !== "blank") {
        const run = Bun.spawnSync(["python3", "-c", code], { stdin: new TextEncoder().encode("Ada\n"), stdout: "pipe", stderr: "pipe" });
        expect(run.exitCode).toBe(0);
        expect(run.stdout.toString()).toBe(expected);
      }
    }
  });
});

describe("codegen expressions", () => {
  const E = (e: any) => printExpr(e, 0);
  test("precedence and parentheses", () => {
    const add = { kind: "binop", op: "+", left: { kind: "name", name: "a" }, right: { kind: "name", name: "b" } };
    const mul = { kind: "binop", op: "*", left: add, right: { kind: "name", name: "c" } };
    expect(E(mul)).toBe("(a + b) * c");
    const pow = { kind: "binop", op: "**", left: { kind: "name", name: "a" }, right: { kind: "binop", op: "**", left: { kind: "name", name: "b" }, right: { kind: "name", name: "c" } } };
    expect(E(pow)).toBe("a ** b ** c");
    const negPow = { kind: "unaryop", op: "-", operand: pow };
    expect(E(negPow)).toBe("-a ** b ** c");
    expect(E({ kind: "const", value: 42, ctype: "float" })).toBe("42.0");
    expect(E({ kind: "const", value: "سلام\n\"x\"" })).toBe('"سلام\\n\\"x\\""');
  });
  test("collections, comprehensions and lambdas", () => {
    expect(E({ kind: "tuple", elts: [{ kind: "const", value: 1 }] })).toBe("(1,)");
    expect(E({ kind: "set", elts: [] })).toBe("set()");
    expect(E({ kind: "dict", keys: [{ kind: "const", value: "a" }], values: [{ kind: "const", value: 1 }] })).toBe('{"a": 1}');
    expect(E({
      kind: "listcomp",
      elt: { kind: "name", name: "x" },
      generators: [{ target: { kind: "name", name: "x" }, iter: { kind: "name", name: "xs" }, ifs: [] }],
    })).toBe("[x for x in xs]");
    expect(E({
      kind: "joinedstr",
      parts: [{ text: "hi {" }, { expr: { kind: "name", name: "name" }, conversion: "r" }],
    })).toBe('f"hi {{{name!r}"');
  });
});

describe("codegen statements", () => {
  test("control flow, defs, classes, try/with/imports compile", () => {
    const code = [
      'from __future__ import annotations',
      'import os, sys as system',
      'from pathlib import Path',
      '',
      '',
      'class Greeter:',
      '    """A friendly greeter."""',
      '    def __init__(self, name: str, age: int = 0) -> None:',
      '        self.name = name',
      '        self.age = age',
      '',
      '    async def greet(self, *args: str, **kwargs: object) -> str:',
      '        if self.name:',
      '            return f"Hi {self.name}"',
      '        elif self.age > 0:',
      '            return "hi"',
      '        else:',
      '            return "hello"',
      '',
      '',
      'def loops(items: list[int]) -> int:',
      '    total = 0',
      '    for x in items:',
      '        if x < 0:',
      '            continue',
      '        total += x',
      '    while total > 100:',
      '        total -= 10',
      '    try:',
      '        return total // 2',
      '    except (ValueError, TypeError) as exc:',
      '        raise RuntimeError("bad") from exc',
      '    finally:',
      '        pass',
      '',
      '',
      'with open("x.txt") as f:',
      '    data = f.read()',
    ].join("\n");
    const r = pyCompiles(code + "\n");
    expect(r.err).toBe("");
    expect(r.ok).toBe(true);
  });

  test("project generation mirrors folders/files and packages get __init__.py", () => {
    const p: ProjectIR = createProjectIR("p", "Demo", "blank");
    const app = newFolder("app", "folder");
    const pkg = newFolder("utils", "package");
    pkg.children.push(newFile("helpers"));
    app.children.push(pkg);
    p.tree = [app, newFile("main")];
    const files = generateProjectFiles(p);
    expect(files.map((f) => f.path)).toEqual([
      "app/utils/__init__.py",
      "app/utils/helpers.py",
      "main.py",
    ]);
    expect(pyCompiles(files[2].content).ok).toBe(true);
  });
});

describe("code mapping", () => {
  test("mapped lines mirror code and map nested statements to their node ids", async () => {
    const { generateFileCodeMapped } = await import("../src/codegen");
    const p = createProjectIR("p", "Map", "data");
    const file = p.tree[0];
    if (file.kind !== "file") throw new Error();
    const mapped = generateFileCodeMapped(file);
    expect(mapped.lines.map((l) => l.text).join("\n") + "\n").toBe(mapped.code);
    const forStmt = file.body.find((s) => s.kind === "for")!;
    const forLine = mapped.lines.find((l) => l.text.startsWith("for number in numbers:"))!;
    expect(forLine.nodeIds).toEqual([forStmt.id]);
    const innerAssign = (forStmt as any).body[0];
    const innerLine = mapped.lines.find((l) => l.text.includes("total = total + number"))!;
    expect(innerLine.nodeIds).toEqual([innerAssign.id]);
    const printLine = mapped.lines.find((l) => l.text.startsWith("print("))!;
    expect(printLine.nodeIds.length).toBe(1);
  });
  test("imports map lines back to their import statements", async () => {
    const { generateFileCodeMapped } = await import("../src/codegen");
    const p = createProjectIR("p", "Map", "blank");
    const file = p.tree[0];
    if (file.kind !== "file") throw new Error();
    const imp = { id: "import_sys", kind: "import" as const, names: [{ module: "sys" }] };
    file.body = [imp];
    const mapped = generateFileCodeMapped(file);
    expect(mapped.code).toBe("import sys\n");
    expect(mapped.lines[0].nodeIds).toEqual(["import_sys"]);
  });
});

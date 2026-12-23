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

describe("core blocks generated Python", () => {
  test("if/elif/else, augassign, break/continue, fstring, helpers and list ops run", async () => {
    const p = createProjectIR("p", "CorePack", "blank");
    const f = p.tree[0];
    if (f.kind !== "file") throw new Error();
    const name = (n: string) => ({ id: "e_" + n + Math.random(), kind: "name" as const, name: n });
    const num = (n: number) => ({ id: "e_n" + Math.random(), kind: "const" as const, value: n, ctype: "int" as const });
    const str = (s: string) => ({ id: "e_s" + Math.random(), kind: "const" as const, value: s, ctype: "str" as const });
    const call = (fn: string, args: any[]) => ({ id: "c" + Math.random(), kind: "call" as const, func: name(fn), args });
    const print = (arg: any) => ({ id: "ps" + Math.random(), kind: "expr" as const, value: call("print", [arg]) });
    f.body = [
      {
        id: "s_list", kind: "assign", targets: [name("numbers")],
        value: { id: "e_list", kind: "list", elts: [num(3), num(1), num(4)] },
      },
      { id: "s_total", kind: "assign", targets: [name("total")], value: num(0) },
      {
        id: "s_for", kind: "for", target: name("n"), iter: name("numbers"),
        body: [
          { id: "s_aug", kind: "augassign", op: "+", target: name("total"), value: name("n") },
          {
            id: "s_if", kind: "if",
            test: { id: "e_cmp", kind: "compare", left: name("n"), ops: [">"], comparators: [num(3)] },
            body: [{ id: "s_brk", kind: "break" }],
          },
          { id: "s_cont", kind: "continue" },
        ],
      },
      {
        id: "s_append", kind: "expr",
        value: { id: "e_append", kind: "call", func: { id: "e_attr", kind: "attribute", value: name("numbers"), attr: "append" }, args: [num(5)] },
      },
      {
        id: "s_greet", kind: "assign", targets: [name("greeting")],
        value: { id: "e_fs", kind: "joinedstr", parts: [{ text: "Total is " }, { expr: name("total") }] },
      },
      print(name("greeting")),
      print(call("len", [name("numbers")])),
      {
        id: "s_ifelse", kind: "if",
        test: { id: "e_fs_cmp", kind: "compare", left: name("total"), ops: [">"], comparators: [num(5)] },
        body: [print(str("big"))],
        orelse: [{ id: "s_elif", kind: "if", test: { id: "e_t", kind: "const", value: true, ctype: "bool" }, body: [print(str("mid"))], orelse: [print(str("small"))] }],
      },
      print({ id: "e_add", kind: "binop", op: "+", left: call("int", [str("7")]), right: num(1) }),
      print(call("str", [name("total")])),
      print({ id: "e_sub", kind: "subscript", value: name("numbers"), index: num(3) }),
      {
        id: "s_boolif", kind: "if",
        test: {
          id: "e_boolop", kind: "boolop", op: "and",
          values: [
            { id: "e_not", kind: "unaryop", op: "not", operand: { id: "e_lt", kind: "compare", left: name("total"), ops: ["<"], comparators: [num(5)] } },
            { id: "e_gt", kind: "compare", left: call("len", [name("numbers")]), ops: [">"], comparators: [num(2)] },
          ],
        },
        body: [print(str("ok"))],
      },
    ];
    const code = generateFileCode(f);
    const comp = pyCompiles(code);
    expect(comp.err).toBe("");
    expect(comp.ok).toBe(true);
    const run = Bun.spawnSync(["python3", "-c", code], { stdout: "pipe", stderr: "pipe" });
    expect(run.stderr.toString()).toBe("");
    expect(run.exitCode).toBe(0);
    expect(run.stdout.toString()).toBe("Total is 8\n4\nbig\n8\n8\n5\nok\n");
  });
});

describe("OOP codegen", () => {
  test("classes, inheritance, dataclass, Enum, decorators, attributes and calls run cleanly", async () => {
    const p = createProjectIR("p", "OOP", "blank");
    const f = p.tree[0];
    if (f.kind !== "file") throw new Error();
    const name = (n: string) => ({ id: "e_" + n + Math.random(), kind: "name" as const, name: n });
    const str = (s: string) => ({ id: "e_s" + Math.random(), kind: "const" as const, value: s, ctype: "str" as const });
    const num = (n: number) => ({ id: "e_n" + Math.random(), kind: "const" as const, value: n, ctype: "int" as const });
    const call = (fn: string, args: any[]) => ({ id: "c" + Math.random(), kind: "call" as const, func: name(fn), args });
    const print = (arg: any) => ({ id: "ps" + Math.random(), kind: "expr" as const, value: call("print", [arg]) });
    const attr = (obj: any, a: string) => ({ id: "at" + Math.random(), kind: "attribute" as const, value: obj, attr: a });
    const joined = (...parts: any[]) => ({ id: "fs" + Math.random(), kind: "joinedstr" as const, parts });
    f.body = [
      {
        id: "cls_enum", kind: "classdef", name: "Color", bases: ["Enum"],
        body: [
          { id: "a_red", kind: "assign", targets: [name("RED")], value: num(1) },
          { id: "a_blue", kind: "assign", targets: [name("BLUE")], value: num(2) },
        ],
      },
      {
        id: "cls_point", kind: "classdef", name: "Point", bases: [], decorators: ["dataclass"],
        body: [
          { id: "fx", kind: "assign", targets: [name("x")], type: "int" },
          { id: "fy", kind: "assign", targets: [name("y")], type: "int", value: num(0) },
        ],
      },
      {
        id: "cls_animal", kind: "classdef", name: "Animal", bases: [],
        body: [
          {
            id: "m_init", kind: "functiondef", name: "__init__", params: [{ name: "self" }, { name: "name", type: "str" }], returns: "None",
            body: [{ id: "sa", kind: "assign", targets: [attr(name("self"), "name")], value: name("name") }],
          },
          {
            id: "m_speak", kind: "functiondef", name: "speak", params: [{ name: "self" }], returns: "str",
            body: [{ id: "r1", kind: "return", value: joined({ text: "" }, { expr: attr(name("self"), "name") }, { text: " makes a sound" }) }],
          },
        ],
      },
      {
        id: "cls_dog", kind: "classdef", name: "Dog", bases: ["Animal"],
        body: [
          {
            id: "m_speak2", kind: "functiondef", name: "speak", params: [{ name: "self" }], returns: "str",
            body: [{ id: "r2", kind: "return", value: joined({ text: "" }, { expr: attr(name("self"), "name") }, { text: " says woof" }) }],
          },
          {
            id: "m_kind", kind: "functiondef", name: "kind", params: [], returns: "str", decorators: ["staticmethod"],
            body: [{ id: "r3", kind: "return", value: str("dog") }],
          },
        ],
      },
      {
        id: "greeter_cls", kind: "classdef", name: "Greeter", bases: [],
        body: [
          {
            id: "g_init", kind: "functiondef", name: "__init__", params: [{ name: "self" }, { name: "name", type: "str" }],
            body: [{ id: "g_set", kind: "assign", targets: [attr(name("self"), "name")], value: name("name") }],
          },
          {
            id: "g_greet", kind: "functiondef", name: "greet", params: [{ name: "self" }, { name: "punct", default: str("!") }], returns: "str",
            body: [{ id: "g_ret", kind: "return", value: joined({ text: "Hello, " }, { expr: attr(name("self"), "name") }, { expr: name("punct") }) }],
          },
        ],
      },
      { id: "s_dog", kind: "assign", targets: [name("dog")], value: call("Dog", [str("Rex")]) },
      print({ id: "e_dog_speak", kind: "call", func: attr(name("dog"), "speak"), args: [] }),
      print({ id: "e_dog_kind", kind: "call", func: attr(name("Dog"), "kind"), args: [] }),
      { id: "s_pt", kind: "assign", targets: [name("pt")], value: call("Point", [num(3), num(4)]) },
      print(attr(name("pt"), "x")),
      print(attr(name("Color"), "BLUE")),
      { id: "s_g", kind: "assign", targets: [name("g")], value: call("Greeter", [str("Ada")]) },
      print({ id: "e_greet", kind: "call", func: attr(name("g"), "greet"), args: [] }),
      {
        id: "s_auto_import_class", kind: "classdef", name: "Shape", bases: [],
        body: [{
          id: "s_auto_method", kind: "functiondef", name: "area", params: [{ name: "self" }], returns: "int",
          decorators: ["property"], body: [{ id: "r_area", kind: "return", value: num(7) }],
        }],
      },
      { id: "s_shape", kind: "assign", targets: [name("sh")], value: call("Shape", []) },
      print(attr(name("sh"), "area")),
    ];
    const code = generateFileCode(f);
    // auto-managed imports
    expect(code).toContain("from dataclasses import dataclass");
    expect(code).toContain("from enum import Enum");
    expect(code).toContain("@staticmethod");
    expect(code).toContain("@property");
    expect(code).toContain("x: int");
    expect(code).toContain("y: int = 0");
    const comp = pyCompiles(code);
    expect(comp.err).toBe("");
    expect(comp.ok).toBe(true);
    const run = Bun.spawnSync(["python3", "-c", code], { stdout: "pipe", stderr: "pipe" });
    expect(run.stderr.toString()).toBe("");
    expect(run.exitCode).toBe(0);
    expect(run.stdout.toString()).toBe("Rex says woof\ndog\n3\nColor.BLUE\nHello, Ada!\n7\n");
  });
});

describe("advanced Python codegen", () => {
  test("async/await/async for, comprehensions, generator, with and type hints run", async () => {
    const p = createProjectIR("p", "Advanced", "blank");
    const f = p.tree[0];
    if (f.kind !== "file") throw new Error();
    const name = (n: string) => ({ id: "e_" + n + Math.random(), kind: "name" as const, name: n });
    const str = (s: string) => ({ id: "e_s" + Math.random(), kind: "const" as const, value: s, ctype: "str" as const });
    const num = (n: number) => ({ id: "e_n" + Math.random(), kind: "const" as const, value: n, ctype: "int" as const });
    const call = (fn: any, args: any[]) => ({ id: "c" + Math.random(), kind: "call" as const, func: typeof fn === "string" ? name(fn) : fn, args });
    const attr = (obj: any, a: string) => ({ id: "at" + Math.random(), kind: "attribute" as const, value: obj, attr: a });
    const print = (arg: any) => ({ id: "ps" + Math.random(), kind: "expr" as const, value: call("print", [arg]) });
    const gen = (target: string, iter: any, ifs: any[] = []) => [{ target: name(target), iter, ifs }];
    f.body = [
      { id: "imp", kind: "import", names: [{ module: "asyncio" }] },
      {
        id: "s_sq", kind: "assign", targets: [name("squares")],
        value: { id: "lc1", kind: "listcomp", elt: { id: "m1", kind: "binop", op: "*", left: name("n"), right: name("n") }, generators: gen("n", call("range", [num(5)])) },
      },
      print(name("squares")),
      {
        id: "s_even", kind: "assign", targets: [name("evens")],
        value: {
          id: "lc2", kind: "listcomp", elt: name("n"),
          generators: gen("n", call("range", [num(6)]), [{ id: "cmp", kind: "compare", left: { id: "mod", kind: "binop", op: "%", left: name("n"), right: num(2) }, ops: ["=="], comparators: [num(0)] }]),
        },
      },
      print(name("evens")),
      {
        id: "s_dict", kind: "assign", targets: [name("lookup")],
        value: { id: "dc", kind: "dictcomp", key: name("n"), elt: { id: "m2", kind: "binop", op: "*", left: name("n"), right: name("n") }, generators: gen("n", call("range", [num(3)])) },
      },
      print(name("lookup")),
      {
        id: "s_set", kind: "assign", targets: [name("unique")],
        value: { id: "sc", kind: "setcomp", elt: name("n"), generators: gen("n", call("range", [num(3)])) },
      },
      print(call("len", [name("unique")])),
      {
        id: "s_total", kind: "assign", targets: [name("total")],
        value: call("sum", [{ id: "ge", kind: "genexp", elt: { id: "m3", kind: "binop", op: "*", left: name("x"), right: name("x") }, generators: gen("x", call("range", [num(4)])) }]),
      },
      print(name("total")),
      { id: "s_count", kind: "assign", targets: [name("count")], type: "int", value: num(5) },
      print(name("count")),
      {
        id: "fn_double", kind: "functiondef", name: "double", params: [{ name: "x", type: "int" }], returns: "int",
        body: [{ id: "r_d", kind: "return", value: { id: "m4", kind: "binop", op: "*", left: name("x"), right: num(2) } }],
      },
      print(call("double", [num(5)])),
      {
        id: "fn_count", kind: "functiondef", name: "count_up", params: [{ name: "n", type: "int" }],
        body: [{
          id: "for_gen", kind: "for", target: name("i"), iter: call("range", [name("n")]),
          body: [{ id: "y1", kind: "expr", value: { id: "yd", kind: "yield", value: name("i") } }],
        }],
      },
      {
        id: "for_use", kind: "for", target: name("v"), iter: call("count_up", [num(3)]),
        body: [print(name("v"))],
      },
      {
        id: "with_open", kind: "with",
        items: [{ context: { id: "raw_open", kind: "rawexpr", code: 'open("demo.txt", "w")' }, target: name("fh") }],
        body: [
          { id: "write", kind: "expr", value: call(attr(name("fh"), "write"), [str("hi")]) },
          print(str("inside with")),
        ],
      },
      {
        id: "fn_main", kind: "functiondef", name: "main", params: [], returns: "str", isAsync: true,
        body: [
          { id: "aw1", kind: "expr", value: { id: "awv", kind: "await", value: call(attr(name("asyncio"), "sleep"), [num(0)]) } },
          { id: "r_main", kind: "return", value: str("async ok") },
        ],
      },
      {
        id: "fn_agen", kind: "functiondef", name: "agen", params: [], isAsync: true,
        body: [{
          id: "for_ag", kind: "for", target: name("i"), iter: call("range", [num(2)]),
          body: [{ id: "y2", kind: "expr", value: { id: "yd2", kind: "yield", value: name("i") } }],
        }],
      },
      {
        id: "fn_consume", kind: "functiondef", name: "consume", params: [], isAsync: true,
        body: [{
          id: "af", kind: "for", isAsync: true, target: name("item"), iter: call("agen", []),
          body: [print(name("item"))],
        }],
      },
      print(call(attr(name("asyncio"), "run"), [call("main", [])])),
      { id: "run_consume", kind: "expr", value: call(attr(name("asyncio"), "run"), [call("consume", [])]) },
    ];
    const code = generateFileCode(f);
    expect(code).toContain("async def main() -> str:");
    expect(code).toContain("await asyncio.sleep(0)");
    expect(code).toContain("async for item in agen():");
    expect(code).toContain("yield i");
    expect(code).toContain('with open("demo.txt", "w") as fh:');
    expect(code).toContain("count: int = 5");
    expect(code).toContain("def double(x: int) -> int:");
    expect(code).toContain("[n * n for n in range(5)]");
    expect(code).toContain("{n: n * n for n in range(3)}");
    const comp = pyCompiles(code);
    expect(comp.err).toBe("");
    expect(comp.ok).toBe(true);
    const run = Bun.spawnSync(["python3", "-c", code], { stdout: "pipe", stderr: "pipe", cwd: require("node:os").tmpdir() });
    expect(run.stderr.toString()).toBe("");
    expect(run.exitCode).toBe(0);
    expect(run.stdout.toString()).toBe(
      "[0, 1, 4, 9, 16]\n[0, 2, 4]\n{0: 0, 1: 1, 2: 4}\n3\n14\n5\n10\n0\n1\n2\ninside with\nasync ok\n0\n1\n",
    );
  });
});

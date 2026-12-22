// Test discovery + sample test file creation for Testing blocks and pytest export.
// Pure helpers (safe for the browser UI).

import {
  newFile,
  newId,
  type AssertStmt,
  type CompareExpr,
  type Expr,
  type FileNode,
  type FunctionDefStmt,
  type ProjectIR,
  type Stmt,
  type TreeNode,
} from "./ir";

export interface DetectedTest {
  id: string;
  fileId: string;
  filePath: string;
  module: string;
  name: string;
  nodeId: string;
  asserts: number;
}

export interface TestFileInfo {
  fileId: string;
  filePath: string;
  name: string;
  testCount: number;
}

export interface TestInventory {
  files: TestFileInfo[];
  tests: DetectedTest[];
  assertCount: number;
}

export function isTestFileName(name: string): boolean {
  return /^test_.+/.test(name) || /_test$/.test(name) || name === "test";
}

export function collectTests(project: ProjectIR): TestInventory {
  const files: TestFileInfo[] = [];
  const tests: DetectedTest[] = [];
  let assertCount = 0;

  const countAsserts = (stmts: Stmt[]): number => {
    let n = 0;
    for (const s of stmts) {
      if (s.kind === "assert") n += 1;
      else if (s.kind === "functiondef" || s.kind === "classdef" || s.kind === "with") n += countAsserts(s.body);
      else if (s.kind === "if" || s.kind === "for" || s.kind === "while") {
        n += countAsserts(s.body);
        if (s.orelse) n += countAsserts(s.orelse);
      } else if (s.kind === "try") {
        n += countAsserts(s.body);
        for (const h of s.handlers) n += countAsserts(h.body);
        if (s.orelse) n += countAsserts(s.orelse);
        if (s.finalbody) n += countAsserts(s.finalbody);
      } else if (s.kind === "match") {
        for (const c of s.cases) n += countAsserts(c.body);
      }
    }
    return n;
  };

  const walk = (nodes: TreeNode[], prefix: string[], dirPath: string) => {
    for (const node of nodes) {
      if (node.kind === "file") {
        assertCount += countAsserts(node.body);
        const inTestsDir = prefix.some((p) => p.toLowerCase() === "tests");
        if (isTestFileName(node.name) || inTestsDir) {
          const filePath = dirPath ? `${dirPath}/${node.name}.py` : `${node.name}.py`;
          const module = [...prefix, node.name].join(".");
          let fileTests = 0;
          for (const stmt of node.body) {
            if (stmt.kind === "functiondef" && stmt.name.startsWith("test_") && !stmt.isAsync && stmt.params.length === 0) {
              fileTests += 1;
              tests.push({
                id: `${filePath}::${stmt.name}`,
                fileId: node.id,
                filePath,
                module,
                name: stmt.name,
                nodeId: stmt.id,
                asserts: countAsserts(stmt.body),
              });
            }
          }
          files.push({ fileId: node.id, filePath, name: node.name, testCount: fileTests });
        }
      } else {
        walk(node.children, [...prefix, node.name], dirPath ? `${dirPath}/${node.name}` : node.name);
      }
    }
  };
  walk(project.tree, [], "");
  return { files, tests, assertCount };
}

export function hasPytestExports(project: ProjectIR): boolean {
  return collectTests(project).files.length > 0;
}

function makeSampleTestFile(): FileNode {
  const cmp = (left: Expr, op: any, right: Expr): CompareExpr => ({
    id: newId("e"), kind: "compare", left, ops: [op], comparators: [right],
  });
  const assertStmt = (test: Expr, msg?: Expr): AssertStmt => ({
    id: newId("s"), kind: "assert", test, ...(msg ? { msg } : {}),
  });
  const num = (v: number): Expr => ({ id: newId("e"), kind: "const", value: v, ctype: "int" });
  const str = (v: string): Expr => ({ id: newId("e"), kind: "const", value: v, ctype: "str" });
  const fn = (name: string, body: Stmt[]): FunctionDefStmt => ({
    id: newId("s"), kind: "functiondef", name, params: [], body,
  });
  return newFile("test_main", [
    fn("test_addition", [
      assertStmt(cmp({ id: newId("e"), kind: "binop", op: "+", left: num(1), right: num(1) }, "==", num(2))),
    ]),
    fn("test_text", [
      assertStmt(cmp(str("py"), "in", str("python")), str("py should be inside python")),
    ]),
  ]);
}

/** Adds a small sample test file (test_main.py) at the project root. */
export function addSampleTestFile(project: ProjectIR): ProjectIR {
  const existingRootNames = new Set(project.tree.map((n) => n.name.toLowerCase()));
  let name = "test_main";
  let n = 2;
  while (existingRootNames.has(name.toLowerCase())) name = `test_main_${n++}`;
  const file = makeSampleTestFile();
  file.name = name;
  return {
    ...project,
    tree: [...project.tree, file],
    updatedAt: new Date().toISOString(),
  };
}

/** Text summary used by tests/CLI. */
export function describeInventory(inv: TestInventory): string {
  return `${inv.tests.length} test(s) in ${inv.files.length} file(s), ${inv.assertCount} assert(s)`;
}

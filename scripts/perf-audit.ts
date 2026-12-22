#!/usr/bin/env bun
// Lightweight local performance report matching the Stage 20 budget tests.
import { createProjectIR, addTreeNode, parseProject, serializeProject, exportPreviewEntries } from "../packages/core/src/ir";
import { generateFileCode, generateProjectFiles } from "../packages/core/src/codegen";
import { validateProject } from "../packages/core/src/validator";
import { exportProjectFiles } from "../packages/core/src/export";

function time(label: string, fn: () => void): number {
  const t0 = performance.now();
  fn();
  const ms = performance.now() - t0;
  console.log(`${label}: ${ms.toFixed(2)} ms`);
  return ms;
}

// 1) 2,000 statements through codegen.
const big = createProjectIR("p", "Perf", "blank");
const file = big.tree[0];
if (file.kind !== "file") throw new Error("blank starter must have a file");
file.body = Array.from({ length: 2000 }, (_, i) => ({
  id: "s" + i,
  kind: "assign" as const,
  targets: [{ id: "t" + i, kind: "name" as const, name: "v" + i }],
  value: {
    id: "e" + i,
    kind: "binop" as const,
    op: "+" as const,
    left: { id: "a" + i, kind: "const" as const, value: i, ctype: "int" as const },
    right: { id: "b" + i, kind: "const" as const, value: 1, ctype: "int" as const },
  },
}));
time("codegen (2,000 statements)", () => {
  const code = generateFileCode(file);
  if (code.split("\n").length < 2000) throw new Error("unexpected code size");
});
time("parse + deep validate (2,000 statements)", () => {
  const parsed = parseProject(serializeProject(big));
  if (!parsed.ok) throw new Error("valid project rejected");
  validateProject(parsed.project);
});

// 2) 150 tree nodes with 500 statements.
let tree = createProjectIR("p", "Tree", "blank");
for (let i = 0; i < 150; i++) {
  const res = addTreeNode(tree, null, i % 3 === 0 ? "folder" : "file", "item" + i);
  if (res.ok) tree = res.project;
}
const firstFile = tree.tree.find((n) => n.kind === "file");
if (firstFile && firstFile.kind === "file") {
  firstFile.body = Array.from({ length: 500 }, (_, i) => ({ id: "st" + i, kind: "pass" as const }));
}
time("export + validate + preview (150 nodes, 500 statements)", () => {
  exportProjectFiles(tree, { includeMeta: true });
  validateProject(tree);
  exportPreviewEntries(tree.tree);
});

// 3) Full template export round-trip timing.
const output = generateProjectFiles(tree);
if (output.length === 0) throw new Error("no files generated");
console.log("budget tests are enforced in packages/core/tests/audit.test.ts");

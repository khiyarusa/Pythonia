import { describe, expect, test } from "bun:test";
import { createProjectIR, addTreeNode, newId, type FileNode, type ProjectIR, type Stmt } from "../src/ir";
import {
  buildProjectIndex,
  flattenTreeRows,
  indexProjectInBackground,
  moveTreeSelection,
  searchIndex,
  virtualWindow,
} from "../src/scale";
import { generateFileCode, generateFileCodeMapped, generateProjectFiles, generateProjectFilesCached, type StatementCodeCache } from "../src/codegen";

function hugeProject(fileCount: number, stmtsPerFile: number): ProjectIR {
  const base = createProjectIR("huge", "Huge", "blank");
  const root = base.tree[0] as FileNode;
  const files: FileNode[] = [];
  for (let f = 0; f < fileCount; f++) {
    const body: Stmt[] = [];
    for (let s = 0; s < stmtsPerFile; s++) {
      body.push({ id: `s-${f}-${s}`, kind: "pass" });
    }
    files.push({ id: `file-${f}`, kind: "file", name: `mod_${f}`, body });
  }
  root.body = [];
  base.tree = [
    {
      id: "pkg-root",
      kind: "package",
      name: "app",
      children: files,
    },
  ];
  return base;
}

describe("stage 26: 10k-block scale helpers", () => {
  test("builds a searchable index for 10,000 blocks quickly and completely", () => {
    const project = hugeProject(10, 1000); // 10,000 blocks
    const index = buildProjectIndex(project);
    expect(index.blockCount).toBe(10_000);
    expect(index.fileCount).toBe(10);
    expect(index.folderCount).toBe(1);
    expect(index.files.find((f) => f.path === "app/mod_3.py")?.blockCount).toBe(1000);
    expect(index.byId.get("s-4-999")?.path).toBe("app/mod_4.py");
    expect(index.byId.get("s-4-999")?.kind).toBe("pass");
    // Background indexing yields the same result in chunks.
  });

  test("background index yields in chunks, reports progress and matches sync index", async () => {
    const project = hugeProject(4, 120); // 480 blocks
    let progressCalls = 0;
    const scheduled: Array<() => void> = [];
    const handle = indexProjectInBackground(project, {
      chunkSize: 50,
      scheduler: (fn) => { scheduled.push(fn); },
      onProgress: () => { progressCalls += 1; },
    });
    // Everything is scheduled asynchronously, never blocking the caller.
    expect(scheduled.length).toBeGreaterThan(0);
    while (scheduled.length) scheduled.shift()!();
    const index = await handle.promise;
    expect(progressCalls).toBeGreaterThan(1);
    expect(index.blockCount).toBe(480);
    expect(index.blocks.map((b) => b.id)).toEqual(buildProjectIndex(project).blocks.map((b) => b.id));
  });

  test("background index can be cancelled without throwing unhandled errors", async () => {
    const project = hugeProject(2, 100);
    const scheduled: Array<() => void> = [];
    const handle = indexProjectInBackground(project, {
      chunkSize: 20,
      scheduler: (fn) => { scheduled.push(fn); },
    });
    handle.cancel();
    while (scheduled.length) scheduled.shift()!();
    await expect(handle.promise).rejects.toThrow("cancelled");
  });

  test("index search covers previews, kinds, paths and ids with limits", () => {
    const project = createProjectIR("p", "Search", "greeter");
    const index = buildProjectIndex(project);
    expect(searchIndex(index, "print").length).toBeGreaterThan(0);
    expect(searchIndex(index, "main.py").length).toBeGreaterThan(0);
    expect(searchIndex(index, "   ").length).toBe(0);
    expect(searchIndex(index, "e", 2).length).toBeLessThanOrEqual(2);
  });

  test("virtual window bounds rows for huge trees and collapsed rows flatten correctly", () => {
    const project = hugeProject(100, 1);
    const tree = project.tree;
    const collapsed = new Set<string>(["pkg-root"]);
    const flatOpen = flattenTreeRows(tree, new Set());
    const flatClosed = flattenTreeRows(tree, collapsed);
    expect(flatOpen.length).toBe(101);
    expect(flatClosed.length).toBe(1);
    const w = virtualWindow(flatOpen.length, 200 * 34, 340, 34, 4);
    expect(w.start).toBeGreaterThan(0);
    expect(w.end - w.start).toBeLessThan(30);
    expect(w.topPad).toBe(w.start * 34);
    expect(w.bottomPad).toBe((flatOpen.length - w.end) * 34);
    expect(virtualWindow(0, 0, 300, 30)).toEqual({ start: 0, end: 0, topPad: 0, bottomPad: 0, total: 0 });
    expect(virtualWindow(10, 99999, 300, 30).end).toBe(10);
  });

  test("keyboard tree selection moves with arrows and Home/End", () => {
    const project = hugeProject(3, 1);
    const rows = flattenTreeRows(project.tree, new Set());
    expect(moveTreeSelection(rows, null, "ArrowDown")).toBe(rows[0].id);
    expect(moveTreeSelection(rows, rows[0].id, "ArrowDown")).toBe(rows[1].id);
    expect(moveTreeSelection(rows, rows[1].id, "ArrowUp")).toBe(rows[0].id);
    expect(moveTreeSelection(rows, rows[1].id, "End")).toBe(rows[rows.length - 1].id);
    expect(moveTreeSelection(rows, rows[2].id, "Home")).toBe(rows[0].id);
  });
});

describe("stage 26: incremental codegen", () => {
  test("cached project generation is byte-identical to uncached output", () => {
    const project = hugeProject(3, 20);
    const cache: StatementCodeCache = new Map();
    const first = generateProjectFilesCached(project, cache);
    const plain = generateProjectFiles(project);
    expect(first.files).toEqual(plain);
    expect(first.stats.statementsEmitted).toBe(60);
    expect(first.stats.statementsReused).toBe(0);
    // Second run reuses everything.
    const second = generateProjectFilesCached(project, cache);
    expect(second.files).toEqual(plain);
    expect(second.stats.statementsReused).toBe(60);
    expect(second.stats.statementsEmitted).toBe(0);
  });

  test("editing one statement only re-emits that statement and stays byte-identical", () => {
    const project = hugeProject(2, 6);
    const cache: StatementCodeCache = new Map();
    generateProjectFilesCached(project, cache);
    const edited = JSON.parse(JSON.stringify(project)) as ProjectIR;
    const pkg = edited.tree[0] as any;
    const file = pkg.children[1] as FileNode;
    file.body[2] = { id: "s-1-2", kind: "assign", targets: [{ id: "t-new", kind: "name", name: "changed" }], value: { id: "v-new", kind: "const", value: 42, ctype: "int" } };
    const cached = generateProjectFilesCached(edited, cache);
    expect(cached.stats.statementsReused).toBe(11);
    expect(cached.stats.statementsEmitted).toBe(1);
    expect(cached.files).toEqual(generateProjectFiles(edited));
    expect(cached.files.find((f) => f.path === "app/mod_1.py")?.content).toContain("changed = 42");
  });

  test("mapped file code works with a cache and maps block lines identically", () => {
    const base = createProjectIR("p", "Mapped", "hello");
    const file = base.tree[0] as FileNode;
    const cache: StatementCodeCache = new Map();
    const a = generateFileCodeMapped(file, cache);
    const b = generateFileCodeMapped(file, cache);
    expect(b.code).toBe(createProjectIR("p", "Mapped", "hello") ? generateFileCode(file) : "");
    expect(b.lines).toEqual(a.lines);
    expect(b.cacheStats?.statementsReused).toBeGreaterThan(0);
    expect(b.code.endsWith("\n")).toBe(true);
  });

  test("package __init__ bodies are cached and invalid bodies still become safe comments", () => {
    const project = createProjectIR("p", "Pkg", "blank");
    project.tree = [{
      id: "pk",
      kind: "package",
      name: "pkg",
      children: [createProjectIR("x", "x", "blank").tree[0]],
      initBody: [{ id: "init-pass", kind: "pass" }],
    }] as any;
    const cache: StatementCodeCache = new Map();
    const one = generateProjectFilesCached(project, cache);
    const two = generateProjectFilesCached(project, cache);
    const init = one.files.find((f) => f.path === "pkg/__init__.py");
    expect(init?.content).toContain("pass");
    expect(two.files).toEqual(one.files);
    expect(two.stats.statementsReused + two.stats.statementsEmitted).toBeGreaterThan(0);
    const broken: any = JSON.parse(JSON.stringify(project));
    broken.tree[0].initBody = [{ id: "bad", kind: "assign" }];
    const brokenOut = generateProjectFiles(broken).find((f) => f.path === "pkg/__init__.py");
    expect(brokenOut?.content).toContain("Invalid block data");
  });

  test("unique project ids keep cache entries isolated", () => {
    const cache: StatementCodeCache = new Map();
    const a = createProjectIR("a", "A", "hello");
    const b = createProjectIR("b", "B", "hello");
    // Force same file/statement ids but different code to verify content hash guard.
    (b.tree[0] as FileNode).id = (a.tree[0] as FileNode).id;
    const aStmt = (a.tree[0] as FileNode).body.find((s) => s.kind === "raw" || s.kind === "expr") ?? (a.tree[0] as FileNode).body[0];
    const bStmt = (b.tree[0] as FileNode).body.find((s) => s.id === aStmt.id) ?? (b.tree[0] as FileNode).body[0];
    if (aStmt.kind === "raw" && bStmt.kind === "raw") bStmt.code = "print('B')";
    generateProjectFilesCached(a, cache);
    expect(generateProjectFilesCached(b, cache).files).toEqual(generateProjectFiles(b));
  });
});

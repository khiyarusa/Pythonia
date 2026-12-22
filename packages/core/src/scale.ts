// Scale helpers for huge projects: block indexing, virtualized tree rows,
// search over the index, and incremental codegen bookkeeping.
// Pure/TypeScript: safe for the browser UI and for headless tests.

import type { Expr, FileNode, ProjectIR, Stmt, TreeNode } from "./ir";

export interface IndexedBlock {
  id: string;
  fileId: string;
  path: string;
  kind: string;
  preview: string;
}

export interface ProjectIndex {
  builtAt: string;
  durationMs: number;
  fileCount: number;
  folderCount: number;
  blockCount: number;
  files: Array<{ id: string; path: string; blockCount: number }>;
  blocks: IndexedBlock[];
  byId: Map<string, IndexedBlock>;
}

function clip(text: string, max = 120): string {
  const clean = text.replace(/\s+/g, " ").trim();
  return clean.length > max ? clean.slice(0, max - 1) + "…" : clean;
}

function exprPreview(e: Expr | undefined): string {
  if (!e) return "";
  switch (e.kind) {
    case "const": return e.value === null ? "None" : typeof e.value === "string" ? JSON.stringify(e.value) : String(e.value);
    case "name": return e.name;
    case "attribute": return `${exprPreview(e.value)}.${e.attr}`;
    case "call": return `${exprPreview(e.func)}(…)`;
    case "binop": return `${exprPreview(e.left)} ${e.op} ${exprPreview(e.right)}`;
    case "compare": return `${exprPreview(e.left)} ${e.ops[0]} ${exprPreview(e.comparators[0])}`;
    case "joinedstr": return "f-string";
    case "list": return "[…]";
    case "dict": return "{…}";
    case "rawexpr": return clip(e.code, 60);
    default: return e.kind;
  }
}

function stmtPreview(s: Stmt): string {
  switch (s.kind) {
    case "assign": {
      const target = s.targets[0];
      return `${target && target.kind === "name" ? target.name : "value"} = ${exprPreview(s.value)}`;
    }
    case "expr": return `call ${exprPreview(s.value)}`;
    case "return": return `return ${exprPreview(s.value)}`;
    case "if": return `if ${exprPreview(s.test)}`;
    case "for": return `for ${exprPreview(s.target)} in ${exprPreview(s.iter)}`;
    case "while": return `while ${exprPreview(s.test)}`;
    case "functiondef": return `def ${s.name}(…)`;
    case "classdef": return `class ${s.name}`;
    case "raw": return clip(s.code, 80);
    case "import": return `import ${s.names.map((n) => n.module).join(", ")}`;
    case "fromimport": return `from ${s.module} import …`;
    case "with": return "with …";
    case "try": return "try";
    case "assert": return `assert ${exprPreview(s.test)}`;
    case "pass": return "pass";
    default: return s.kind;
  }
}

function childLists(s: any): Stmt[][] {
  const lists: Stmt[][] = [];
  for (const key of ["body", "orelse", "finalbody"]) {
    if (Array.isArray(s[key])) lists.push(s[key]);
  }
  if (Array.isArray(s.handlers)) for (const h of s.handlers) if (Array.isArray(h?.body)) lists.push(h.body);
  if (Array.isArray(s.cases)) for (const c of s.cases) if (Array.isArray(c?.body)) lists.push(c.body);
  return lists;
}

function walkStmts(body: Stmt[], visit: (s: Stmt, parent: Stmt | null) => void, parent: Stmt | null = null): void {
  if (!Array.isArray(body)) return;
  for (const s of body) {
    if (!s || typeof s !== "object") continue;
    visit(s, parent);
    for (const list of childLists(s)) walkStmts(list, visit, s);
  }
}

/** Synchronously builds a searchable index of every block in a project. */
export function buildProjectIndex(project: ProjectIR, now = () => Date.now()): ProjectIndex {
  const start = now();
  const blocks: IndexedBlock[] = [];
  const files: Array<{ id: string; path: string; blockCount: number }> = [];
  let folderCount = 0;

  const visitTree = (nodes: TreeNode[], prefix: string) => {
    if (!Array.isArray(nodes)) return;
    for (const n of nodes) {
      if (!n || typeof n !== "object") continue;
      if (n.kind === "file") {
        const path = prefix ? `${prefix}/${n.name}.py` : `${n.name}.py`;
        const before = blocks.length;
        const file = n as FileNode;
        walkStmts(file.body, (s) => {
          blocks.push({
            id: s.id,
            fileId: file.id,
            path,
            kind: s.kind,
            preview: stmtPreview(s),
          });
        });
        files.push({ id: file.id, path, blockCount: blocks.length - before });
      } else if (n.kind === "folder" || n.kind === "package") {
        folderCount += 1;
        const dir = prefix ? `${prefix}/${n.name}` : n.name;
        visitTree(n.children, dir);
      }
    }
  };
  visitTree(project?.tree ?? [], "");

  const byId = new Map<string, IndexedBlock>();
  for (const b of blocks) byId.set(b.id, b);
  const end = now();
  return {
    builtAt: new Date().toISOString(),
    durationMs: Math.max(0, end - start),
    fileCount: files.length,
    folderCount,
    blockCount: blocks.length,
    files,
    blocks,
    byId,
  };
}

export interface BackgroundIndexHandle {
  promise: Promise<ProjectIndex>;
  cancel: () => void;
}

/**
 * Indexes a huge project in chunks so the UI stays responsive. Each chunk
 * yields via the scheduler (setTimeout by default in browsers; tests can pass
 * a synchronous scheduler).
 */
export function indexProjectInBackground(
  project: ProjectIR,
  opts: {
    chunkSize?: number;
    scheduler?: (fn: () => void) => void;
    onProgress?: (done: number, total: number) => void;
    now?: () => number;
  } = {},
): BackgroundIndexHandle {
  const chunkSize = Math.max(20, opts.chunkSize ?? 250);
  const schedule = opts.scheduler ?? ((fn: () => void) => { setTimeout(fn, 0); });
  const now = opts.now ?? (() => Date.now());
  let cancelled = false;

  const promise = new Promise<ProjectIndex>((resolve, reject) => {
    try {
      const start = now();
      const work: Array<{ fileId: string; path: string; stmt: Stmt }> = [];
      let folderCount = 0;
      const files: Array<{ id: string; path: string; blockCount: number }> = [];

      const visitTree = (nodes: TreeNode[], prefix: string) => {
        if (!Array.isArray(nodes)) return;
        for (const n of nodes) {
          if (!n || typeof n !== "object") continue;
          if (n.kind === "file") {
            const path = prefix ? `${prefix}/${n.name}.py` : `${n.name}.py`;
            files.push({ id: n.id, path, blockCount: 0 });
            const file = n as FileNode;
            const stack: Stmt[] = [...(Array.isArray(file.body) ? file.body : [])].reverse();
            // Pre-order walk preserving source order.
            while (stack.length) {
              const s = stack.pop()!;
              if (!s || typeof s !== "object") continue;
              work.push({ fileId: file.id, path, stmt: s });
              const lists = childLists(s).reverse();
              for (const list of lists) {
                for (let i = list.length - 1; i >= 0; i--) stack.push(list[i]);
              }
            }
          } else if (n.kind === "folder" || n.kind === "package") {
            folderCount += 1;
            visitTree(n.children, prefix ? `${prefix}/${n.name}` : n.name);
          }
        }
      };
      visitTree(project?.tree ?? [], "");

      const blocks: IndexedBlock[] = [];
      const fileCountById = new Map<string, number>();
      let cursor = 0;

      const step = () => {
        if (cancelled) {
          reject(new Error("cancelled"));
          return;
        }
        try {
          const end = Math.min(work.length, cursor + chunkSize);
          for (; cursor < end; cursor++) {
            const item = work[cursor];
            blocks.push({
              id: item.stmt.id,
              fileId: item.fileId,
              path: item.path,
              kind: item.stmt.kind,
              preview: stmtPreview(item.stmt),
            });
            fileCountById.set(item.fileId, (fileCountById.get(item.fileId) ?? 0) + 1);
          }
          opts.onProgress?.(cursor, work.length);
          if (cursor < work.length) {
            schedule(step);
            return;
          }
          for (const f of files) f.blockCount = fileCountById.get(f.id) ?? 0;
          const byId = new Map<string, IndexedBlock>();
          for (const b of blocks) byId.set(b.id, b);
          resolve({
            builtAt: new Date().toISOString(),
            durationMs: Math.max(0, now() - start),
            fileCount: files.length,
            folderCount,
            blockCount: blocks.length,
            files,
            blocks,
            byId,
          });
        } catch (err) {
          reject(err);
        }
      };
      // Yield once even for small projects so callers never block first paint.
      if (work.length <= chunkSize) schedule(step);
      else step();
    } catch (err) {
      reject(err);
    }
  });

  return {
    promise,
    cancel: () => { cancelled = true; },
  };
}

export function searchIndex(index: ProjectIndex, query: string, limit = 50): IndexedBlock[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const max = Math.max(1, Math.min(limit, 500));
  const out: IndexedBlock[] = [];
  for (const b of index.blocks) {
    if (
      b.preview.toLowerCase().includes(q) ||
      b.kind.toLowerCase().includes(q) ||
      b.path.toLowerCase().includes(q) ||
      b.id.toLowerCase().includes(q)
    ) {
      out.push(b);
      if (out.length >= max) break;
    }
  }
  return out;
}

export interface TreeRow {
  id: string;
  node: TreeNode;
  depth: number;
  parentId: string | null;
  hasChildren: boolean;
}

/** Flattens the project tree into visible rows, respecting collapsed folders. */
export function flattenTreeRows(tree: TreeNode[], collapsed: Set<string> = new Set()): TreeRow[] {
  const rows: TreeRow[] = [];
  const visit = (nodes: TreeNode[], depth: number, parentId: string | null) => {
    if (!Array.isArray(nodes)) return;
    for (const node of nodes) {
      if (!node || typeof node !== "object") continue;
      const hasChildren = node.kind !== "file" && Array.isArray(node.children) && node.children.length > 0;
      rows.push({ id: node.id, node, depth, parentId, hasChildren });
      if (node.kind !== "file" && !collapsed.has(node.id)) {
        visit(node.children, depth + 1, node.id);
      }
    }
  };
  visit(tree, 0, null);
  return rows;
}

export interface VirtualWindow {
  start: number;
  end: number;
  topPad: number;
  bottomPad: number;
  total: number;
}

/** Computes a bounded render window for fixed-height virtualized rows. */
export function virtualWindow(
  count: number,
  scrollTop: number,
  viewportHeight: number,
  rowHeight: number,
  overscan = 6,
): VirtualWindow {
  const total = Math.max(0, count);
  if (total === 0 || rowHeight <= 0) return { start: 0, end: 0, topPad: 0, bottomPad: 0, total: 0 };
  const safeTop = Math.max(0, Math.min(scrollTop, total * rowHeight));
  const visible = Math.max(1, Math.ceil(Math.max(0, viewportHeight) / rowHeight) + 1);
  const start = Math.max(0, Math.floor(safeTop / rowHeight) - overscan);
  const end = Math.min(total, start + visible + overscan * 2);
  return {
    start,
    end,
    topPad: start * rowHeight,
    bottomPad: Math.max(0, (total - end) * rowHeight),
    total,
  };
}

/** Moves selection in a flattened row list with arrow/Home/End semantics. */
export function moveTreeSelection(rows: TreeRow[], currentId: string | null, key: "ArrowDown" | "ArrowUp" | "Home" | "End"): string | null {
  if (rows.length === 0) return null;
  const idx = currentId ? rows.findIndex((r) => r.id === currentId) : -1;
  if (key === "Home") return rows[0].id;
  if (key === "End") return rows[rows.length - 1].id;
  if (idx < 0) return rows[0].id;
  if (key === "ArrowDown") return rows[Math.min(rows.length - 1, idx + 1)].id;
  return rows[Math.max(0, idx - 1)].id;
}

// Project validation: names, definitions, imports, symbols, cycles and entries.
// Every diagnostic has a stable code, optional params, optional one-click fix,
// and plain-language EN/FA text (see diagnostics-i18n.ts).

import { isPythonIdentifier, isKeyword, suggestIdentifier, validateNodeName } from "./identifiers";
import { entryFile } from "./codegen";
import {
  isValidProjectIR,
  type FileNode,
  type FunctionDefStmt,
  type ProjectIR,
  type Stmt,
  type TreeNode,
  newId,
} from "./ir";

export type Severity = "error" | "warning";

export interface DiagnosticFix {
  kind: "rename-node" | "rename-def" | "rename-param" | "remove-import" | "set-entry";
  labelEn: string;
  labelFa: string;
  nodeId?: string;
  fileId?: string;
  value?: string;
  paramIndex?: number;
}

export interface Diagnostic {
  id: string;
  severity: Severity;
  code: string;
  nodeId?: string;
  fileId?: string;
  path?: string;
  params?: Record<string, string>;
  fix?: DiagnosticFix;
}

type Push = (d: Omit<Diagnostic, "id">) => void;

interface FileContext {
  file: FileNode;
  filePath: string;
  module: string;
  dirs: string[];
}

interface ModuleInfo {
  module: string;
  filePath: string;
  fileId?: string;
  file?: FileNode;
  isPackage: boolean;
  isFolder: boolean;
  raw: boolean;
  symbols: Set<string>;
  imports: Array<{ stmtId: string; target: string }>;
}

function walkFiles(tree: TreeNode[]): FileContext[] {
  const out: FileContext[] = [];
  const visit = (nodes: TreeNode[], prefix: string[], pathPrefix: string) => {
    for (const n of nodes) {
      if (n.kind === "file") {
        const filePath = pathPrefix ? `${pathPrefix}/${n.name}.py` : `${n.name}.py`;
        out.push({ file: n, filePath, module: [...prefix, n.name].join("."), dirs: prefix });
      } else {
        visit(n.children, [...prefix, n.name], pathPrefix ? `${pathPrefix}/${n.name}` : n.name);
      }
    }
  };
  visit(tree, [], "");
  return out;
}

function collectTopLevelNames(body: Stmt[]): Set<string> {
  const names = new Set<string>();
  for (const s of body) {
    if (s.kind === "functiondef" || s.kind === "classdef") names.add(s.name);
    else if (s.kind === "assign") {
      for (const t of s.targets) if (t.kind === "name") names.add(t.name);
    } else if (s.kind === "import") {
      for (const n of s.names) names.add(n.alias ?? n.module.split(".")[0]);
    } else if (s.kind === "fromimport") {
      for (const n of s.names) if (n.name !== "*") names.add(n.alias ?? n.name);
    }
  }
  return names;
}

function hasRaw(body: Stmt[]): boolean {
  return body.some((s) => s.kind === "raw");
}

function buildModules(tree: TreeNode[]): Map<string, ModuleInfo> {
  const modules = new Map<string, ModuleInfo>();
  const register = (
    module: string,
    filePath: string,
    opts: { fileId?: string; file?: FileNode; isPackage?: boolean; isFolder?: boolean; raw?: boolean; symbols?: Set<string> },
  ) => {
    if (!module) return;
    modules.set(module, {
      module,
      filePath,
      fileId: opts.fileId,
      file: opts.file,
      isPackage: !!opts.isPackage,
      isFolder: !!opts.isFolder,
      raw: !!opts.raw,
      symbols: opts.symbols ?? new Set(),
      imports: [],
    });
  };
  const visit = (nodes: TreeNode[], prefix: string[], pathPrefix: string) => {
    for (const n of nodes) {
      if (n.kind === "file") {
        const filePath = pathPrefix ? `${pathPrefix}/${n.name}.py` : `${n.name}.py`;
        register([...prefix, n.name].join("."), filePath, {
          fileId: n.id,
          file: n,
          raw: hasRaw(n.body),
          symbols: collectTopLevelNames(n.body),
        });
      } else {
        const module = [...prefix, n.name].join(".");
        const dirPath = pathPrefix ? `${pathPrefix}/${n.name}` : n.name;
        if (n.kind === "package") {
          register(module, `${dirPath}/__init__.py`, { fileId: n.id, isPackage: true, raw: true });
        } else {
          register(module, dirPath, { fileId: n.id, isFolder: true, raw: true });
        }
        visit(n.children, [...prefix, n.name], dirPath);
      }
    }
  };
  visit(tree, [], "");
  return modules;
}

/** Finds import statements anywhere in a file body (imports can be nested). */
function collectImportStmts(body: Stmt[], out: Array<{ id: string; stmt: Stmt }> = []): Array<{ id: string; stmt: Stmt }> {
  for (const s of body) {
    if (s.kind === "import" || s.kind === "fromimport") out.push({ id: s.id, stmt: s });
    if (s.kind === "if" || s.kind === "for" || s.kind === "while") {
      collectImportStmts(s.body, out);
      if (s.orelse) collectImportStmts(s.orelse, out);
    } else if (s.kind === "functiondef" || s.kind === "classdef" || s.kind === "with") {
      collectImportStmts(s.body, out);
    } else if (s.kind === "try") {
      collectImportStmts(s.body, out);
      for (const h of s.handlers) collectImportStmts(h.body, out);
      if (s.orelse) collectImportStmts(s.orelse, out);
      if (s.finalbody) collectImportStmts(s.finalbody, out);
    } else if (s.kind === "match") {
      for (const c of s.cases) collectImportStmts(c.body, out);
    }
  }
  return out;
}

function uniqueName(base: string, existingLower: Set<string>): string {
  let cand = base;
  let i = 2;
  while (existingLower.has(cand.toLowerCase())) {
    cand = `${base}_${i}`;
    i += 1;
  }
  return cand;
}

// ---------- Name diagnostics ----------

function checkTreeNames(tree: TreeNode[], push: Push) {
  const checkLevel = (nodes: TreeNode[], parentPath: string) => {
    for (const node of nodes) {
      const nodePath = parentPath ? `${parentPath}/${node.name}` : node.name;
      const others = nodes.filter((n) => n.id !== node.id);
      const siblingNames = others.map((n) => n.name);
      const existingLower = new Set(siblingNames.map((n) => n.toLowerCase()));
      const check = validateNodeName(node.name, node.kind, siblingNames);
      if (!check.ok) {
        const kindLabel = node.kind;
        let code = "invalid-name";
        let suggested = uniqueName(suggestIdentifier(node.name, node.kind), existingLower);
        if (check.code === "duplicate") code = "duplicate-name";
        else if (check.code === "keyword") {
          code = "keyword-name";
          suggested = uniqueName(suggestIdentifier(node.name + "_", node.kind), existingLower);
        } else if (check.code === "reserved") code = "reserved-name";
        const hasFix = check.code !== "reserved";
        push({
          severity: "error",
          code,
          nodeId: node.id,
          path: nodePath,
          params: { name: node.name || " ", kind: kindLabel, suggested },
          fix: hasFix
            ? {
                kind: "rename-node",
                nodeId: node.id,
                value: suggested,
                labelEn: `Rename to “${suggested}”`,
                labelFa: `تغییر نام به «${suggested}»`,
              }
            : undefined,
        });
      }
      if (node.kind !== "file") checkLevel(node.children, nodePath);
    }
  };
  checkLevel(tree, "");
}

// ---------- Definition + parameter diagnostics ----------

function checkParams(fn: FunctionDefStmt, fileCtx: FileContext, push: Push) {
  const seen = new Set<string>();
  fn.params.forEach((p, idx) => {
    if (!isPythonIdentifier(p.name)) {
      const suggested = suggestIdentifier(p.name + (isKeyword(p.name) ? "_" : ""), "file");
      push({
        severity: "error",
        code: isKeyword(p.name) ? "keyword-name" : "invalid-name",
        nodeId: fn.id,
        fileId: fileCtx.file.id,
        path: fileCtx.filePath,
        params: { name: p.name, kind: "parameter", suggested },
        fix: {
          kind: "rename-param",
          nodeId: fn.id,
          paramIndex: idx,
          value: suggested,
          labelEn: `Rename to “${suggested}”`,
          labelFa: `تغییر نام به «${suggested}»`,
        },
      });
    }
    const lower = p.name.toLowerCase();
    if (seen.has(lower)) {
      const suggested = uniqueName(p.name + "_2", seen);
      push({
        severity: "error",
        code: "duplicate-parameter",
        nodeId: fn.id,
        fileId: fileCtx.file.id,
        path: fileCtx.filePath,
        params: { name: p.name, suggested },
        fix: {
          kind: "rename-param",
          nodeId: fn.id,
          paramIndex: idx,
          value: suggested,
          labelEn: `Rename to “${suggested}”`,
          labelFa: `تغییر نام به «${suggested}»`,
        },
      });
    }
    seen.add(lower);
  });
}

function checkScopes(stmts: Stmt[], fileCtx: FileContext, push: Push, isModule: boolean) {
  const defs = new Map<string, string>();
  const moduleNames = isModule ? new Set<string>() : new Set<string>();
  for (const s of stmts) {
    if (s.kind === "assign" && isModule) {
      for (const t of s.targets) if (t.kind === "name") moduleNames.add(t.name);
    }
    if (s.kind !== "functiondef" && s.kind !== "classdef") continue;
    const kindName = s.kind === "functiondef" ? "function" : "class";
    const existingLower = new Set([...defs.keys(), ...moduleNames].map((x) => x.toLowerCase()));
    if (!isPythonIdentifier(s.name)) {
      const isKw = isKeyword(s.name);
      const suggested = uniqueName(suggestIdentifier(s.name + (isKw ? "_" : ""), "file"), existingLower);
      push({
        severity: "error",
        code: isKw ? "keyword-name" : "invalid-name",
        nodeId: s.id,
        fileId: fileCtx.file.id,
        path: fileCtx.filePath,
        params: { name: s.name, kind: kindName, suggested },
        fix: {
          kind: "rename-def",
          nodeId: s.id,
          value: suggested,
          labelEn: `Rename to “${suggested}”`,
          labelFa: `تغییر نام به «${suggested}»`,
        },
      });
    }
    const lower = s.name.toLowerCase();
    if (defs.has(lower)) {
      const suggested = uniqueName(suggestIdentifier(s.name + "_2", "file"), existingLower);
      push({
        severity: "warning",
        code: "duplicate-definition",
        nodeId: s.id,
        fileId: fileCtx.file.id,
        path: fileCtx.filePath,
        params: { name: s.name, suggested },
        fix: {
          kind: "rename-def",
          nodeId: s.id,
          value: suggested,
          labelEn: `Rename the second one to “${suggested}”`,
          labelFa: `تغییر نام دومی به «${suggested}»`,
        },
      });
    } else if (isPythonIdentifier(s.name)) {
      defs.set(lower, s.id);
    }
    if (s.kind === "functiondef") checkParams(s, fileCtx, push);
    checkScopes(s.body, fileCtx, push, false);
  }
  // nested block scopes (if/for/while/try/with) can also define functions/classes
  for (const s of stmts) {
    if (s.kind === "if" || s.kind === "for" || s.kind === "while" || s.kind === "with") {
      checkScopes(s.body, fileCtx, push, false);
      if ((s as any).orelse) checkScopes((s as any).orelse, fileCtx, push, false);
    } else if (s.kind === "try") {
      checkScopes(s.body, fileCtx, push, false);
      for (const h of s.handlers) checkScopes(h.body, fileCtx, push, false);
      if (s.orelse) checkScopes(s.orelse, fileCtx, push, false);
      if (s.finalbody) checkScopes(s.finalbody, fileCtx, push, false);
    } else if (s.kind === "match") {
      for (const c of s.cases) checkScopes(c.body, fileCtx, push, false);
    }
  }
}

// ---------- Import diagnostics + graph edges ----------

function checkImportsForFile(
  ctx: FileContext,
  modules: Map<string, ModuleInfo>,
  topNames: Set<string>,
  push: Push,
) {
  const info = modules.get(ctx.module);
  if (!info) return;
  const edges: Array<{ stmtId: string; target: string }> = [];
  const removeFix = (stmtId: string): DiagnosticFix => ({
    kind: "remove-import",
    nodeId: stmtId,
    fileId: ctx.file.id,
    labelEn: "Remove this import",
    labelFa: "حذف این import",
  });

  for (const { stmt } of collectImportStmts(ctx.file.body)) {
    if (stmt.kind === "import") {
      for (const n of stmt.names) {
        const target = n.module;
        const top = target.split(".")[0];
        if (!topNames.has(top) && !modules.has(target)) continue; // external/stdlib
        if (!modules.has(target)) {
          push({
            severity: "error",
            code: "missing-module",
            nodeId: stmt.id,
            fileId: ctx.file.id,
            path: ctx.filePath,
            params: { module: target },
            fix: removeFix(stmt.id),
          });
        } else {
          edges.push({ stmtId: stmt.id, target });
        }
      }
    } else if (stmt.kind === "fromimport") {
      const level = stmt.level ?? 0;
      if (level > 0 && level - 1 > ctx.dirs.length) {
        push({
          severity: "error",
          code: "invalid-relative-import",
          nodeId: stmt.id,
          fileId: ctx.file.id,
          path: ctx.filePath,
          params: { module: stmt.module || ".", level: String(level) },
          fix: removeFix(stmt.id),
        });
        continue;
      }
      const baseDirs = level > 0 ? ctx.dirs.slice(0, ctx.dirs.length - (level - 1)) : [];
      const targetModule = [...baseDirs, ...(stmt.module ? stmt.module.split(".") : [])].join(".");
      if (!targetModule) {
        push({
          severity: "error",
          code: "invalid-relative-import",
          nodeId: stmt.id,
          fileId: ctx.file.id,
          path: ctx.filePath,
          params: { module: stmt.module || ".", level: String(level) },
          fix: removeFix(stmt.id),
        });
        continue;
      }
      const top = targetModule.split(".")[0];
      const internal = level > 0 || topNames.has(top) || modules.has(targetModule);
      if (!internal) continue;
      if (!modules.has(targetModule)) {
        push({
          severity: "error",
          code: "missing-module",
          nodeId: stmt.id,
          fileId: ctx.file.id,
          path: ctx.filePath,
          params: { module: targetModule },
          fix: removeFix(stmt.id),
        });
        continue;
      }
      edges.push({ stmtId: stmt.id, target: targetModule });
      const targetInfo = modules.get(targetModule)!;
      for (const n of stmt.names) {
        if (n.name === "*") continue;
        const sub = `${targetModule}.${n.name}`;
        if (modules.has(sub)) {
          edges.push({ stmtId: stmt.id, target: sub });
          continue;
        }
        if (targetInfo.file && !targetInfo.raw && !targetInfo.symbols.has(n.name)) {
          push({
            severity: "warning",
            code: "missing-symbol",
            nodeId: stmt.id,
            fileId: ctx.file.id,
            path: ctx.filePath,
            params: { module: targetModule, name: n.name },
            fix: removeFix(stmt.id),
          });
        }
      }
    }
  }
  info.imports = edges;
}

function detectCycles(modules: Map<string, ModuleInfo>, push: Push) {
  const edgesOf = (m: string) => [...new Set(modules.get(m)?.imports.map((e) => e.target) ?? [])].filter((t) => modules.has(t));
  const canonicalKey = (cycle: string[]) => {
    const nodes = cycle.slice(0, -1);
    let best = 0;
    for (let i = 1; i < nodes.length; i++) if (nodes[i] < nodes[best]) best = i;
    return [...nodes.slice(best), ...nodes.slice(0, best)].join("→");
  };
  const cycles: string[][] = [];
  const seenKeys = new Set<string>();
  const nodes = [...modules.keys()].sort();

  for (const start of nodes) {
    if (cycles.length >= 20) break;
    const path = [start];
    const visited = new Set([start]);
    const dfs = (node: string) => {
      if (cycles.length >= 20) return;
      for (const next of edgesOf(node)) {
        if (next === start) {
          const cycle = [...path, start];
          const key = canonicalKey(cycle);
          if (!seenKeys.has(key)) {
            seenKeys.add(key);
            cycles.push(cycle);
          }
        } else if (!visited.has(next)) {
          visited.add(next);
          path.push(next);
          dfs(next);
          path.pop();
          visited.delete(next);
        }
      }
    };
    dfs(start);
  }

  for (const cycle of cycles) {
    const from = cycle[cycle.length - 2];
    const to = cycle[cycle.length - 1]; // === cycle[0]
    const fromInfo = modules.get(from)!;
    const toInfo = modules.get(to)!;
    const edge = fromInfo.imports.find((e) => e.target === to);
    const stmtId = edge?.stmtId;
    push({
      severity: "error",
      code: "circular-import",
      nodeId: stmtId,
      fileId: fromInfo.fileId,
      path: fromInfo.filePath,
      params: {
        path: cycle.map((m) => modules.get(m)?.filePath ?? m).join(" → "),
        from: fromInfo.filePath,
        to: toInfo.filePath,
      },
      fix: stmtId
        ? {
            kind: "remove-import",
            nodeId: stmtId,
            fileId: fromInfo.fileId,
            labelEn: `Break the loop by removing the import of “${toInfo.filePath}”`,
            labelFa: `شکستن حلقه با حذف import «${toInfo.filePath}»`,
          }
        : undefined,
    });
  }
}

// ---------- Main entry ----------

export function validateProject(project: ProjectIR): Diagnostic[] {
  const diagnostics: Diagnostic[] = [];
  const push: Push = (d) => diagnostics.push({ ...d, id: `diag_${diagnostics.length + 1}` });

  if ((project as any).schemaVersion !== 1) {
    push({ severity: "error", code: "unsupported-schema", params: { version: String((project as any).schemaVersion) } });
    return diagnostics;
  }
  if (!isValidProjectIR(project)) {
    push({ severity: "error", code: "invalid-ir" });
    return diagnostics;
  }

  const modules = buildModules(project.tree);
  const topNames = new Set(project.tree.map((n) => n.name));

  checkTreeNames(project.tree, push);

  const files = walkFiles(project.tree);
  if (files.length === 0) push({ severity: "warning", code: "no-files" });

  const computedEntry = entryFile(project);
  const configuredEntry = project.settings?.entry;
  if (configuredEntry && !files.some((f) => f.filePath === configuredEntry)) {
    push({
      severity: "error",
      code: "missing-entry",
      params: { entry: configuredEntry, suggested: computedEntry ?? "" },
      fix:
        computedEntry && computedEntry !== configuredEntry
          ? {
              kind: "set-entry",
              value: computedEntry,
              labelEn: `Use “${computedEntry}” as the start file`,
              labelFa: `استفاده از «${computedEntry}» به‌عنوان فایل شروع`,
            }
          : undefined,
    });
  }

  for (const ctx of files) {
    checkScopes(ctx.file.body, ctx, push, true);
    checkImportsForFile(ctx, modules, topNames, push);
  }
  detectCycles(modules, push);

  const rank = (s: Severity) => (s === "error" ? 0 : 1);
  diagnostics.sort((a, b) => {
    const sr = rank(a.severity) - rank(b.severity);
    if (sr !== 0) return sr;
    const pa = a.path ?? "";
    const pb = b.path ?? "";
    if (pa !== pb) return pa < pb ? -1 : 1;
    return 0;
  });
  diagnostics.forEach((d, i) => { d.id = `diag_${i + 1}`; });
  return diagnostics;
}

export function summarizeDiagnostics(diags: Diagnostic[]): { errors: number; warnings: number } {
  let errors = 0;
  let warnings = 0;
  for (const d of diags) d.severity === "error" ? errors++ : warnings++;
  return { errors, warnings };
}

// ---------- Fix application ----------

function replaceFileInTree(tree: TreeNode[], file: FileNode): TreeNode[] {
  const clone = structuredClone(tree);
  const rec = (nodes: TreeNode[]): boolean => {
    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i];
      if (n.kind === "file" && n.id === file.id) { nodes[i] = file; return true; }
      if (n.kind !== "file" && rec(n.children)) return true;
    }
    return false;
  };
  rec(clone);
  return clone;
}

function renameNodeInTree(tree: TreeNode[], id: string, newName: string): { tree: TreeNode[]; changed: boolean } {
  const clone = structuredClone(tree);
  let changed = false;
  const rec = (nodes: TreeNode[]): boolean => {
    for (const n of nodes) {
      if (n.id === id) { n.name = newName; changed = true; return true; }
      if (n.kind !== "file" && rec(n.children)) return true;
    }
    return false;
  };
  rec(clone);
  return { tree: clone, changed };
}

function mapStmtsDeep(stmts: Stmt[], fn: (s: Stmt) => Stmt | null): Stmt[] {
  const out: Stmt[] = [];
  for (const s of stmts) {
    const mapped = fn(s);
    if (mapped === null) continue;
    const copy: Stmt = structuredClone(mapped ?? s);
    if (copy.kind === "if" || copy.kind === "for" || copy.kind === "while") {
      copy.body = mapStmtsDeep(copy.body, fn);
      if (copy.body.length === 0) copy.body = [{ id: newId("s"), kind: "pass" }];
      if (copy.orelse) copy.orelse = mapStmtsDeep(copy.orelse, fn);
    } else if (copy.kind === "functiondef" || copy.kind === "classdef" || copy.kind === "with") {
      copy.body = mapStmtsDeep(copy.body, fn);
      if (copy.body.length === 0) copy.body = [{ id: newId("s"), kind: "pass" }];
    } else if (copy.kind === "try") {
      copy.body = mapStmtsDeep(copy.body, fn);
      if (copy.body.length === 0) copy.body = [{ id: newId("s"), kind: "pass" }];
      for (const h of copy.handlers) h.body = mapStmtsDeep(h.body, fn);
      if (copy.orelse) copy.orelse = mapStmtsDeep(copy.orelse, fn);
      if (copy.finalbody) copy.finalbody = mapStmtsDeep(copy.finalbody, fn);
    } else if (copy.kind === "match") {
      for (const c of copy.cases) {
        c.body = mapStmtsDeep(c.body, fn);
        if (c.body.length === 0) c.body = [{ id: newId("s"), kind: "pass" }];
      }
    }
    out.push(copy);
  }
  return out;
}

export type FixResult = { ok: true; project: ProjectIR } | { ok: false; reason: string };

export function applyFix(project: ProjectIR, diagnostic: Diagnostic): FixResult {
  const fix = diagnostic.fix;
  if (!fix) return { ok: false, reason: "no_fix" };
  const next: ProjectIR = structuredClone(project);

  switch (fix.kind) {
    case "rename-node": {
      if (!fix.nodeId || !fix.value) return { ok: false, reason: "bad_fix" };
      const res = renameNodeInTree(next.tree, fix.nodeId, fix.value);
      if (!res.changed) return { ok: false, reason: "not_found" };
      next.tree = res.tree;
      break;
    }
    case "rename-def": {
      if (!fix.nodeId || !fix.value) return { ok: false, reason: "bad_fix" };
      let changed = false;
      for (const fctx of walkFiles(next.tree)) {
        const body = mapStmtsDeep(fctx.file.body, (s) => {
          if ((s.kind === "functiondef" || s.kind === "classdef") && s.id === fix.nodeId) {
            changed = true;
            return { ...s, name: fix.value! };
          }
          return s;
        });
        if (changed) {
          next.tree = replaceFileInTree(next.tree, { ...fctx.file, body });
          break;
        }
      }
      if (!changed) return { ok: false, reason: "not_found" };
      break;
    }
    case "rename-param": {
      if (!fix.nodeId || !fix.value || fix.paramIndex === undefined) return { ok: false, reason: "bad_fix" };
      let changed = false;
      for (const fctx of walkFiles(next.tree)) {
        const body = mapStmtsDeep(fctx.file.body, (s) => {
          if (s.kind === "functiondef" && s.id === fix.nodeId) {
            changed = true;
            return { ...s, params: s.params.map((p, i) => (i === fix.paramIndex ? { ...p, name: fix.value! } : p)) };
          }
          return s;
        });
        if (changed) {
          next.tree = replaceFileInTree(next.tree, { ...fctx.file, body });
          break;
        }
      }
      if (!changed) return { ok: false, reason: "not_found" };
      break;
    }
    case "remove-import": {
      if (!fix.nodeId) return { ok: false, reason: "bad_fix" };
      let changed = false;
      for (const fctx of walkFiles(next.tree)) {
        if (fix.fileId && fctx.file.id !== fix.fileId) continue;
        let found = false;
        const body = mapStmtsDeep(fctx.file.body, (s) => {
          if (s.id === fix.nodeId && (s.kind === "import" || s.kind === "fromimport")) {
            found = true;
            return null;
          }
          return s;
        });
        if (found) {
          changed = true;
          next.tree = replaceFileInTree(next.tree, { ...fctx.file, body });
          break;
        }
      }
      if (!changed) return { ok: false, reason: "not_found" };
      break;
    }
    case "set-entry": {
      if (!fix.value) return { ok: false, reason: "bad_fix" };
      next.settings = { ...next.settings, entry: fix.value };
      break;
    }
    default:
      return { ok: false, reason: "unknown_fix" };
  }
  next.updatedAt = new Date().toISOString();
  return { ok: true, project: next };
}

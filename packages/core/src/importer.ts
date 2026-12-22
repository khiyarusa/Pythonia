// Python -> Project IR importer.
// Uses CPython's ast parser via packages/core/python/importer.py. Supported
// constructs map to real IR/block nodes; anything unsupported or carrying
// inline comments becomes a RawStmt / RawExpr with exact source preserved.

import { fileURLToPath } from "node:url";
import {
  addTreeNode,
  createProjectIR,
  newFile,
  newFolder,
  newId,
  newProjectIRId,
  type AssignStmt,
  type ClassDefStmt,
  type CompExpr,
  type Expr,
  type FileNode,
  type FolderNode,
  type FStringPart,
  type FunctionDefStmt,
  type Param,
  type ProjectIR,
  type Stmt,
  type TreeNode,
  type WithStmt,
} from "./ir";
import { isPythonIdentifier, suggestIdentifier } from "./identifiers";
import { findPython } from "./runner";

export interface ImportFileInput {
  path: string;
  content: string;
}

export interface ImportSyntaxError {
  path: string;
  type: string;
  message: string;
  line: number;
  offset: number;
  text: string;
}

export interface ImportFileReport {
  path: string;
  fileId?: string;
  statements: number;
  rawStatements: number;
  rawExpressions: number;
  comments: number;
  renamedTo?: string;
  error?: ImportSyntaxError;
}

export interface ImportReport {
  files: ImportFileReport[];
  skipped: string[];
  errors: ImportSyntaxError[];
  rawStatements: number;
  rawExpressions: number;
  commentsPreserved: number;
  renamed: Array<{ from: string; to: string }>;
}

export interface ImportResult {
  ok: boolean;
  project?: ProjectIR;
  report: ImportReport;
  error?: ImportSyntaxError;
  errorCode?: string;
}

interface RawFileResult {
  path: string;
  ok: boolean;
  ast?: any;
  comments?: Array<{ line: number; col: number; endLine: number; endCol: number; text: string }>;
  error?: { type: string; message: string; line: number; offset: number; text: string };
}

function helperPath(): string {
  return fileURLToPath(new URL("../python/importer.py", import.meta.url));
}

function runPythonHelper<T>(payload: unknown): { ok: true; data: T } | { ok: false; error: string } {
  const python = findPython();
  if (!python) return { ok: false, error: "python_not_found" };
  try {
    const proc = Bun.spawnSync([python, helperPath()], {
      stdin: new TextEncoder().encode(JSON.stringify(payload)),
      stdout: "pipe",
      stderr: "pipe",
      env: {
        PATH: process.env.PATH ?? "",
        PYTHONIOENCODING: "utf-8",
        PYTHONUTF8: "1",
        SYSTEMROOT: process.env.SYSTEMROOT ?? "",
        WINDIR: process.env.WINDIR ?? "",
      },
    });
    if (proc.exitCode !== 0) {
      const err = proc.stderr.toString().trim();
      return { ok: false, error: err || "importer_failed" };
    }
    const text = proc.stdout.toString();
    const data = JSON.parse(text);
    if (!data || data.ok === false) return { ok: false, error: data?.error ?? "importer_failed" };
    return { ok: true, data };
  } catch (err) {
    return { ok: false, error: String((err as Error)?.message ?? err) };
  }
}

/** Compares two Python sources by AST (ignoring positions, formatting and comments). */
export function comparePythonAst(pairs: Array<{ a: string; b: string }>): Array<{ ok: boolean; errorA?: string | null; errorB?: string | null }> {
  if (pairs.length === 0) return [];
  const res = runPythonHelper<{ results: Array<{ ok: boolean; errorA?: string | null; errorB?: string | null }> }>({ mode: "compare", pairs });
  if (!res.ok) throw new Error("AST compare failed: " + res.error);
  return res.data.results;
}

// ---------- AST -> IR conversion ----------

interface ConvertCtx {
  filePath: string;
  comments: Array<{ line: number; col: number; endLine: number; endCol: number; text: string }>;
  usedComments: Set<number>;
  rawStatements: number;
  rawExpressions: number;
  commentsPreserved: number;
  statements: number;
}

function rawCode(node: any): string {
  return typeof node?._raw === "string" ? node._raw : "";
}

function convertExpr(node: any, ctx: ConvertCtx): Expr {
  if (!node || typeof node !== "object") {
    return { id: newId("e"), kind: "const", value: null, ctype: "none" };
  }
  const fallback = (): Expr => {
    ctx.rawExpressions += 1;
    return { id: newId("e"), kind: "rawexpr", code: rawCode(node) || "None" };
  };
  const t = node._type;
  switch (t) {
    case "Constant": {
      const v = node.value;
      if (typeof node.kind === "string" && node.kind.length > 0) return fallback();
      if (v === null) return { id: newId("e"), kind: "const", value: null, ctype: "none" };
      if (typeof v === "boolean") return { id: newId("e"), kind: "const", value: v, ctype: "bool" };
      if (typeof v === "number") {
        if (!Number.isFinite(v)) return fallback();
        const ctype = Number.isInteger(v) && !/\./.test(rawCode(node)) && !/[eE]/.test(rawCode(node)) ? "int" : "float";
        return { id: newId("e"), kind: "const", value: v, ctype };
      }
      if (typeof v === "string") return { id: newId("e"), kind: "const", value: v, ctype: "str" };
      return fallback();
    }
    case "Name":
      return { id: newId("e"), kind: "name", name: String(node.id ?? "x") };
    case "BinOp": {
      const map: Record<string, any> = {
        Add: "+", Sub: "-", Mult: "*", Div: "/", FloorDiv: "//", Mod: "%", Pow: "**",
        MatMult: "@", LShift: "<<", RShift: ">>", BitOr: "|", BitXor: "^", BitAnd: "&",
      };
      const op = map[node.op?._type];
      if (!op) return fallback();
      return { id: newId("e"), kind: "binop", op, left: convertExpr(node.left, ctx), right: convertExpr(node.right, ctx) };
    }
    case "UnaryOp": {
      const map: Record<string, "+" | "-" | "not" | "~"> = { UAdd: "+", USub: "-", Not: "not", Invert: "~" };
      const op = map[node.op?._type];
      if (!op) return fallback();
      return { id: newId("e"), kind: "unaryop", op, operand: convertExpr(node.operand, ctx) };
    }
    case "BoolOp": {
      const op = node.op?._type === "And" ? "and" : node.op?._type === "Or" ? "or" : null;
      if (!op) return fallback();
      return { id: newId("e"), kind: "boolop", op, values: (node.values ?? []).map((v: any) => convertExpr(v, ctx)) };
    }
    case "Compare": {
      const map: Record<string, any> = {
        Eq: "==", NotEq: "!=", Lt: "<", LtE: "<=", Gt: ">", GtE: ">=",
        Is: "is", IsNot: "is not", In: "in", NotIn: "not in",
      };
      const ops: any[] = [];
      for (const o of node.ops ?? []) {
        const mapped = map[o?._type];
        if (!mapped) return fallback();
        ops.push(mapped);
      }
      return {
        id: newId("e"),
        kind: "compare",
        left: convertExpr(node.left, ctx),
        ops,
        comparators: (node.comparators ?? []).map((c: any) => convertExpr(c, ctx)),
      };
    }
    case "Call": {
      const args = (node.args ?? []).map((a: any) => convertExpr(a, ctx));
      const keywords = (node.keywords ?? []).map((k: any) => ({
        name: k.arg === null || k.arg === undefined ? null : String(k.arg),
        value: convertExpr(k.value, ctx),
      }));
      return { id: newId("e"), kind: "call", func: convertExpr(node.func, ctx), args, ...(keywords.length ? { keywords } : {}) };
    }
    case "Attribute":
      return { id: newId("e"), kind: "attribute", value: convertExpr(node.value, ctx), attr: String(node.attr ?? "") };
    case "Subscript": {
      const idx = node.slice;
      if (idx?._type === "Slice") {
        return {
          id: newId("e"),
          kind: "subscript",
          value: convertExpr(node.value, ctx),
          index: {
            id: newId("e"),
            kind: "slice",
            ...(idx.lower ? { lower: convertExpr(idx.lower, ctx) } : {}),
            ...(idx.upper ? { upper: convertExpr(idx.upper, ctx) } : {}),
            ...(idx.step ? { step: convertExpr(idx.step, ctx) } : {}),
          },
        };
      }
      return { id: newId("e"), kind: "subscript", value: convertExpr(node.value, ctx), index: convertExpr(idx, ctx) };
    }
    case "Slice":
      return {
        id: newId("e"),
        kind: "slice",
        ...(node.lower ? { lower: convertExpr(node.lower, ctx) } : {}),
        ...(node.upper ? { upper: convertExpr(node.upper, ctx) } : {}),
        ...(node.step ? { step: convertExpr(node.step, ctx) } : {}),
      };
    case "List":
      return { id: newId("e"), kind: "list", elts: (node.elts ?? []).map((e: any) => convertExpr(e, ctx)) };
    case "Tuple":
      return { id: newId("e"), kind: "tuple", elts: (node.elts ?? []).map((e: any) => convertExpr(e, ctx)) };
    case "Set":
      return { id: newId("e"), kind: "set", elts: (node.elts ?? []).map((e: any) => convertExpr(e, ctx)) };
    case "Dict": {
      const keys = (node.keys ?? []).map((k: any) => (k === null ? null : convertExpr(k, ctx)));
      const values = (node.values ?? []).map((v: any) => convertExpr(v, ctx));
      return { id: newId("e"), kind: "dict", keys, values };
    }
    case "IfExp":
      return { id: newId("e"), kind: "ifexp", test: convertExpr(node.test, ctx), body: convertExpr(node.body, ctx), orelse: convertExpr(node.orelse, ctx) };
    case "Lambda":
      return { id: newId("e"), kind: "lambda", params: convertParams(node.args, ctx), body: convertExpr(node.body, ctx) };
    case "JoinedStr": {
      const parts: FStringPart[] = [];
      for (const p of node.values ?? []) {
        if (p._type === "Constant" && typeof p.value === "string") {
          parts.push({ text: p.value });
        } else if (p._type === "FormattedValue") {
          let format: string | undefined;
          if (p.format_spec) {
            if (p.format_spec._type === "JoinedStr" && (p.format_spec.values ?? []).every((x: any) => x._type === "Constant" && typeof x.value === "string")) {
              const fs = (p.format_spec.values ?? []).map((x: any) => x.value).join("");
              if (fs) format = fs;
            } else if (p.format_spec._type === "Constant" && typeof p.format_spec.value === "string") {
              if (p.format_spec.value) format = p.format_spec.value;
            } else {
              return fallback();
            }
          }
          const convNum = p.conversion;
          const conversion = convNum === 114 ? "r" : convNum === 115 ? "s" : convNum === 97 ? "a" : undefined;
          parts.push({
            expr: convertExpr(p.value, ctx),
            ...(conversion ? { conversion } : {}),
            ...(format ? { format } : {}),
          });
        } else {
          return fallback();
        }
      }
      return { id: newId("e"), kind: "joinedstr", parts };
    }
    case "ListComp":
    case "SetComp":
    case "GeneratorExp":
    case "DictComp": {
      const kind = t === "ListComp" ? "listcomp" : t === "SetComp" ? "setcomp" : t === "GeneratorExp" ? "genexp" : "dictcomp";
      const generators = (node.generators ?? []).map((g: any) => ({
        target: convertExpr(g.target, ctx),
        iter: convertExpr(g.iter, ctx),
        ifs: (g.ifs ?? []).map((c: any) => convertExpr(c, ctx)),
        ...(g.is_async ? { isAsync: true } : {}),
      }));
      const comp: CompExpr = {
        id: newId("e"),
        kind: kind as any,
        elt: kind === "dictcomp" ? convertExpr(node.value, ctx) : convertExpr(node.elt, ctx),
        generators,
        ...(kind === "dictcomp" ? { key: convertExpr(node.key, ctx) } : {}),
      };
      return comp;
    }
    case "Await":
      return { id: newId("e"), kind: "await", value: convertExpr(node.value, ctx) };
    case "Yield":
      return { id: newId("e"), kind: "yield", ...(node.value ? { value: convertExpr(node.value, ctx) } : {}) };
    case "YieldFrom":
      return { id: newId("e"), kind: "yieldfrom", value: convertExpr(node.value, ctx) };
    case "NamedExpr":
      if (node.target?._type === "Name") {
        return {
          id: newId("e"),
          kind: "namedexpr",
          target: { id: newId("e"), kind: "name", name: String(node.target.id) },
          value: convertExpr(node.value, ctx),
        };
      }
      return fallback();
    case "Starred":
      return { id: newId("e"), kind: "starred", value: convertExpr(node.value, ctx) };
    default:
      return fallback();
  }
}

function convertParams(args: any, ctx: ConvertCtx): Param[] {
  if (!args) return [];
  const params: Param[] = [];
  const annotation = (a: any): string | undefined => (a ? rawCode(a).trim() || undefined : undefined);
  const posonly: any[] = args.posonlyargs ?? [];
  const normal: any[] = args.args ?? [];
  const positional = [...posonly, ...normal];
  const defaults: any[] = args.defaults ?? [];
  const defaultStart = positional.length - defaults.length;
  positional.forEach((a, idx) => {
    const def = idx >= defaultStart ? defaults[idx - defaultStart] : null;
    params.push({
      name: String(a.arg),
      ...(a.annotation ? { type: annotation(a.annotation) } : {}),
      ...(def ? { default: convertExpr(def, ctx) } : {}),
      ...(idx < posonly.length ? { kind: "posonly" as const } : {}),
    });
  });
  if (args.vararg) {
    params.push({
      name: String(args.vararg.arg),
      kind: "vararg",
      ...(args.vararg.annotation ? { type: annotation(args.vararg.annotation) } : {}),
    });
  }
  const kwonly: any[] = args.kwonlyargs ?? [];
  const kwDefaults: any[] = args.kw_defaults ?? [];
  kwonly.forEach((a, idx) => {
    const def = kwDefaults[idx] ?? null;
    params.push({
      name: String(a.arg),
      kind: "kwonly",
      ...(a.annotation ? { type: annotation(a.annotation) } : {}),
      ...(def ? { default: convertExpr(def, ctx) } : {}),
    });
  });
  if (args.kwarg) {
    params.push({
      name: String(args.kwarg.arg),
      kind: "kwarg",
      ...(args.kwarg.annotation ? { type: annotation(args.kwarg.annotation) } : {}),
    });
  }
  return params;
}

function commentsInRange(comments: ConvertCtx["comments"], fromExclusive: number, toInclusive: number) {
  return comments.filter((c) => c.line > fromExclusive && c.line <= toInclusive);
}

function stmtNodesInRange(comments: ConvertCtx["comments"], node: any) {
  const end = node.end_lineno ?? node.lineno;
  return comments.filter((c) => c.line >= node.lineno && c.line <= end);
}

function convertFileAst(ast: any, comments: ConvertCtx["comments"]): { body: Stmt[]; ctx: ConvertCtx } {
  const ctx: ConvertCtx = {
    filePath: "",
    comments,
    usedComments: new Set<number>(),
    rawStatements: 0,
    rawExpressions: 0,
    commentsPreserved: 0,
    statements: 0,
  };

  const rawStmt = (node: any): Stmt => {
    ctx.rawStatements += 1;
    for (const c of stmtNodesInRange(comments, node)) {
      if (!ctx.usedComments.has(c.line)) {
        ctx.usedComments.add(c.line);
        ctx.commentsPreserved += 1;
      }
    }
    return { id: newId("raw"), kind: "raw", code: rawCode(node) };
  };

  const commentStmt = (c: { line: number; text: string }): Stmt => {
    ctx.commentsPreserved += 1;
    return { id: newId("raw"), kind: "raw", code: c.text.trimEnd(), label: "comment" };
  };

  const extractDoc = (node: any): { doc?: string; body: any[]; headerLine: number } => {
    const body: any[] = node.body ?? [];
    if (body.length > 0) {
      const first = body[0];
      if (
        first._type === "Expr" &&
        first.value?._type === "Constant" &&
        typeof first.value.value === "string" &&
        stmtNodesInRange(comments, first).length === 0
      ) {
        return { doc: first.value.value, body: body.slice(1), headerLine: first.end_lineno ?? first.lineno };
      }
    }
    return { body, headerLine: node.lineno };
  };

  const convertBody = (stmts: any[], headerLine: number, endLine: number): Stmt[] => {
    const out: Stmt[] = [];
    let prevLine = headerLine;
    for (const node of stmts) {
      ctx.statements += 1;
      // standalone comments between the previous statement and this one
      for (const c of commentsInRange(comments, prevLine, (node.lineno ?? prevLine) - 1)) {
        if (!ctx.usedComments.has(c.line)) {
          ctx.usedComments.add(c.line);
          out.push(commentStmt(c));
        }
      }
      // comments inside this statement's lines (inline or inside multi-line statement)
      const inside = stmtNodesInRange(comments, node);
      if (inside.length > 0) {
        out.push(rawStmt(node));
      } else {
        const converted = convertStmt(node);
        if (converted.length === 0) {
          // statement intentionally empty (shouldn't happen) -> keep safe pass
          out.push({ id: newId("s"), kind: "pass" });
        } else {
          out.push(...converted);
        }
      }
      prevLine = Math.max(prevLine, node.end_lineno ?? node.lineno ?? prevLine);
    }
    for (const c of commentsInRange(comments, prevLine, endLine)) {
      if (!ctx.usedComments.has(c.line)) {
        ctx.usedComments.add(c.line);
        out.push(commentStmt(c));
      }
    }
    return out;
  };

  const convertStmt = (node: any): Stmt[] => {
    const t = node._type;
    switch (t) {
      case "Expr": {
        return [{ id: newId("s"), kind: "expr", value: convertExpr(node.value, ctx) }];
      }
      case "Assign": {
        const targets = (node.targets ?? []).map((x: any) => convertExpr(x, ctx));
        const value = convertExpr(node.value, ctx);
        return [{ id: newId("s"), kind: "assign", targets, value }];
      }
      case "AnnAssign": {
        const target = convertExpr(node.target, ctx);
        const type = rawCode(node.annotation).trim() || "object";
        return [{
          id: newId("s"),
          kind: "assign",
          targets: [target],
          type,
          ...(node.value ? { value: convertExpr(node.value, ctx) } : {}),
        }];
      }
      case "AugAssign": {
        const map: Record<string, any> = { Add: "+", Sub: "-", Mult: "*", Div: "/", FloorDiv: "//", Mod: "%", Pow: "**", LShift: "<<", RShift: ">>", BitOr: "|", BitXor: "^", BitAnd: "&", MatMult: "not-supported" };
        const op = map[node.op?._type];
        if (!op || op === "not-supported") return [rawStmt(node)];
        return [{ id: newId("s"), kind: "augassign", target: convertExpr(node.target, ctx), op, value: convertExpr(node.value, ctx) }];
      }
      case "Return":
        return [{ id: newId("s"), kind: "return", ...(node.value ? { value: convertExpr(node.value, ctx) } : {}) }];
      case "Pass":
        return [{ id: newId("s"), kind: "pass" }];
      case "Break":
        return [{ id: newId("s"), kind: "break" }];
      case "Continue":
        return [{ id: newId("s"), kind: "continue" }];
      case "Global":
        return [{ id: newId("s"), kind: "global", names: (node.names ?? []).map(String) }];
      case "Nonlocal":
        return [{ id: newId("s"), kind: "nonlocal", names: (node.names ?? []).map(String) }];
      case "Delete":
        return [{ id: newId("s"), kind: "delete", targets: (node.targets ?? []).map((x: any) => convertExpr(x, ctx)) }];
      case "Assert":
        return [{ id: newId("s"), kind: "assert", test: convertExpr(node.test, ctx), ...(node.msg ? { msg: convertExpr(node.msg, ctx) } : {}) }];
      case "Raise":
        return [{ id: newId("s"), kind: "raise", ...(node.exc ? { exc: convertExpr(node.exc, ctx) } : {}), ...(node.cause ? { cause: convertExpr(node.cause, ctx) } : {}) }];
      case "If": {
        const orelseFirst = node.orelse?.[0];
        const bodyEnd = orelseFirst ? (orelseFirst.lineno ?? node.lineno) - 1 : node.end_lineno ?? node.lineno;
        return [{
          id: newId("s"),
          kind: "if",
          test: convertExpr(node.test, ctx),
          body: convertBody(node.body ?? [], node.lineno, bodyEnd),
          ...(node.orelse?.length ? { orelse: convertBody(node.orelse, node.lineno, node.end_lineno ?? node.lineno) } : {}),
        }];
      }
      case "While": {
        const orelseFirst = node.orelse?.[0];
        const bodyEnd = orelseFirst ? (orelseFirst.lineno ?? node.lineno) - 1 : node.end_lineno ?? node.lineno;
        return [{
          id: newId("s"),
          kind: "while",
          test: convertExpr(node.test, ctx),
          body: convertBody(node.body ?? [], node.lineno, bodyEnd),
          ...(node.orelse?.length ? { orelse: convertBody(node.orelse, node.lineno, node.end_lineno ?? node.lineno) } : {}),
        }];
      }
      case "For":
      case "AsyncFor": {
        const orelseFirst = node.orelse?.[0];
        const bodyEnd = orelseFirst ? (orelseFirst.lineno ?? node.lineno) - 1 : node.end_lineno ?? node.lineno;
        return [{
          id: newId("s"),
          kind: "for",
          target: convertExpr(node.target, ctx),
          iter: convertExpr(node.iter, ctx),
          body: convertBody(node.body ?? [], node.lineno, bodyEnd),
          ...(node.orelse?.length ? { orelse: convertBody(node.orelse, node.lineno, node.end_lineno ?? node.lineno) } : {}),
          ...(t === "AsyncFor" ? { isAsync: true } : {}),
        }];
      }
      case "Import":
        return [{
          id: newId("s"),
          kind: "import",
          names: (node.names ?? []).map((n: any) => ({ module: String(n.name), ...(n.asname ? { alias: String(n.asname) } : {}) })),
        }];
      case "ImportFrom":
        return [{
          id: newId("s"),
          kind: "fromimport",
          module: node.module ? String(node.module) : "",
          names: (node.names ?? []).map((n: any) => ({ name: String(n.name), ...(n.asname ? { alias: String(n.asname) } : {}) })),
          ...(node.level ? { level: node.level } : {}),
        }];
      case "FunctionDef":
      case "AsyncFunctionDef": {
        if ((node.type_params ?? []).length > 0) return [rawStmt(node)];
        const { doc, body, headerLine } = extractDoc(node);
        const decorators = (node.decorator_list ?? []).map((d: any) => rawCode(d).trim().replace(/^@/, "")).filter(Boolean);
        const returns = node.returns ? rawCode(node.returns).trim() || undefined : undefined;
        const fn: FunctionDefStmt = {
          id: newId("s"),
          kind: "functiondef",
          name: String(node.name),
          params: convertParams(node.args, ctx),
          ...(returns ? { returns } : {}),
          ...(decorators.length ? { decorators } : {}),
          ...(t === "AsyncFunctionDef" ? { isAsync: true } : {}),
          ...(doc !== undefined ? { doc } : {}),
          body: convertBody(body, headerLine, node.end_lineno ?? node.lineno),
        };
        if (fn.body.length === 0) fn.body = [{ id: newId("s"), kind: "pass" }];
        return [fn];
      }
      case "ClassDef": {
        if ((node.type_params ?? []).length > 0) return [rawStmt(node)];
        const { doc, body, headerLine } = extractDoc(node);
        const decorators = (node.decorator_list ?? []).map((d: any) => rawCode(d).trim().replace(/^@/, "")).filter(Boolean);
        const bases = (node.bases ?? []).map((b: any) => rawCode(b).trim()).filter(Boolean);
        const keywords = (node.keywords ?? []).map((k: any) => ({
          name: k.arg === null || k.arg === undefined ? null : String(k.arg),
          value: convertExpr(k.value, ctx),
        }));
        const cls: ClassDefStmt = {
          id: newId("s"),
          kind: "classdef",
          name: String(node.name),
          ...(bases.length ? { bases } : {}),
          ...(keywords.length ? { keywords } : {}),
          ...(decorators.length ? { decorators } : {}),
          ...(doc !== undefined ? { doc } : {}),
          body: convertBody(body, headerLine, node.end_lineno ?? node.lineno),
        };
        if (cls.body.length === 0) cls.body = [{ id: newId("s"), kind: "pass" }];
        return [cls];
      }
      case "Match": {
        const subject = convertExpr(node.subject, ctx);
        const cases = (node.cases ?? []).map((c: any) => {
          const pattern = rawCode(c.pattern).trim();
          return {
            id: newId("c"),
            pattern,
            ...(c.guard ? { guard: convertExpr(c.guard, ctx) } : {}),
            body: convertBody(c.body ?? [], c.pattern?.lineno ?? node.lineno, c.end_lineno ?? node.end_lineno ?? node.lineno),
          };
        });
        if (!cases.length || cases.some((c: any) => !c.pattern || c.pattern.includes("\n"))) {
          return [rawStmt(node)];
        }
        return [{ id: newId("s"), kind: "match", subject, cases }];
      }
      case "Try": {
        const handlers = (node.handlers ?? []).map((h: any) => ({
          ...(h.type ? { type: rawCode(h.type).trim() || undefined } : {}),
          ...(h.name ? { name: String(h.name) } : {}),
          body: convertBody(h.body ?? [], h.lineno, h.end_lineno ?? h.lineno),
        }));
        return [{
          id: newId("s"),
          kind: "try",
          body: convertBody(node.body ?? [], node.lineno, node.end_lineno ?? node.lineno),
          handlers,
          ...(node.orelse?.length ? { orelse: convertBody(node.orelse, node.lineno, node.end_lineno ?? node.lineno) } : {}),
          ...(node.finalbody?.length ? { finalbody: convertBody(node.finalbody, node.lineno, node.end_lineno ?? node.lineno) } : {}),
        }];
      }
      case "With":
      case "AsyncWith": {
        const items = (node.items ?? []).map((it: any) => ({
          context: convertExpr(it.context_expr, ctx),
          ...(it.optional_vars ? { target: convertExpr(it.optional_vars, ctx) } : {}),
        }));
        const withStmt: WithStmt = {
          id: newId("s"),
          kind: "with",
          items,
          ...(t === "AsyncWith" ? { isAsync: true } : {}),
          body: convertBody(node.body ?? [], node.lineno, node.end_lineno ?? node.lineno),
        };
        return [withStmt];
      }
      default:
        return [rawStmt(node)];
    }
  };

  const body = convertBody(ast.body ?? [], 0, Number.POSITIVE_INFINITY);
  return { body, ctx };
}

// ---------- File list -> project tree ----------

function normalizePath(p: string): string {
  return p.replace(/\\/g, "/").replace(/^\.\//, "").replace(/^\/+/, "").replace(/\/+/g, "/");
}

function safeSegment(seg: string): string {
  return isPythonIdentifier(seg) ? seg : suggestIdentifier(seg, "folder");
}

function emptyReport(): ImportReport {
  return { files: [], skipped: [], errors: [], rawStatements: 0, rawExpressions: 0, commentsPreserved: 0, renamed: [] };
}

export interface ImportFilesOptions {
  name?: string;
  id?: string;
  stripCommonRoot?: boolean;
}

export function importPythonFiles(inputFiles: ImportFileInput[], opts: ImportFilesOptions = {}): ImportResult {
  const report = emptyReport();
  if (!inputFiles || inputFiles.length === 0) {
    return { ok: false, report, errorCode: "no_files" };
  }
  let files = inputFiles.map((f) => ({ path: normalizePath(f.path), content: f.content }));

  if (opts.stripCommonRoot && files.length > 0) {
    const firstSegs = files.map((f) => f.path.split("/")[0]);
    const allHaveSlash = files.every((f) => f.path.includes("/"));
    if (allHaveSlash && firstSegs.every((s) => s === firstSegs[0])) {
      files = files.map((f) => ({ ...f, path: f.path.split("/").slice(1).join("/") })).filter((f) => f.path !== "");
    }
  }

  const safe: typeof files = [];
  for (const f of files) {
    const parts = f.path.split("/");
    if (!f.path || parts.includes("..") || f.path.startsWith("/") || /^[A-Za-z]:/.test(f.path)) {
      report.skipped.push(f.path);
      continue;
    }
    if (!f.path.endsWith(".py")) {
      report.skipped.push(f.path);
      continue;
    }
    safe.push(f);
  }
  if (safe.length === 0) {
    return { ok: false, report, errorCode: "no_python_files" };
  }
  const parsed = runPythonHelper<{ files: RawFileResult[] }>({ mode: "parse", files: safe });
  if (!parsed.ok) {
    return { ok: false, report, errorCode: parsed.error };
  }

  // Pre-compute package directories from __init__.py paths.
  const packageDirs = new Set<string>();
  for (const r of parsed.data.files) {
    if (r.path.endsWith("__init__.py")) {
      const dir = r.path.slice(0, -"/__init__.py".length).replace(/^__init__\.py$/, "");
      packageDirs.add(dir);
    }
  }

  const root: TreeNode[] = [];
  const folderByPath = new Map<string, FolderNode>();

  const ensureFolder = (dirPath: string): FolderNode | null => {
    if (!dirPath) return null;
    if (folderByPath.has(dirPath)) return folderByPath.get(dirPath)!;
    const segs = dirPath.split("/");
    let currentList = root;
    let currentPath = "";
    let folder: FolderNode | null = null;
    for (let i = 0; i < segs.length; i++) {
      const original = segs[i];
      let name = safeSegment(original);
      const existing = currentList.find((n) => n.kind !== "file" && n.name.toLowerCase() === name.toLowerCase());
      if (existing) {
        folder = existing as FolderNode;
      } else {
        let unique = name;
        let n = 2;
        while (currentList.some((x) => x.name.toLowerCase() === unique.toLowerCase())) {
          unique = `${name}_${n++}`;
        }
        if (unique !== name) {
          report.renamed.push({ from: currentPath ? `${currentPath}/${original}` : original, to: unique });
          name = unique;
        }
        const kind = packageDirs.has(segs.slice(0, i + 1).join("/")) ? "package" : "folder";
        const created = newFolder(name, kind);
        currentList.push(created);
        folder = created;
      }
      currentPath = currentPath ? `${currentPath}/${original}` : original;
      if (folder) folderByPath.set(segs.slice(0, i + 1).join("/"), folder);
      currentList = folder ? folder.children : currentList;
    }
    return folder;
  };

  for (const r of parsed.data.files) {
    if (!r.ok) {
      const err: ImportSyntaxError = {
        path: r.path,
        type: r.error?.type ?? "SyntaxError",
        message: r.error?.message ?? "Could not parse Python",
        line: r.error?.line ?? 1,
        offset: r.error?.offset ?? 0,
        text: r.error?.text ?? "",
      };
      report.errors.push(err);
      report.files.push({ path: r.path, statements: 0, rawStatements: 0, rawExpressions: 0, comments: 0, error: err });
      continue;
    }
    const { body, ctx } = convertFileAst(r.ast, r.comments ?? []);
    ctx.filePath = r.path;
    const dir = r.path.includes("/") ? r.path.slice(0, r.path.lastIndexOf("/")) : "";
    const base = r.path.includes("/") ? r.path.slice(r.path.lastIndexOf("/") + 1) : r.path;

    if (base === "__init__.py") {
      if (!dir) {
        // Root-level __init__.py: map to a regular file block named main.
        let name = "main";
        let n = 2;
        while (root.some((x) => x.name.toLowerCase() === name.toLowerCase())) name = `main_${n++}`;
        const fileNode = { ...newFile(name, body), id: newId("file") } as FileNode;
        if (name !== "main") report.renamed.push({ from: "__init__.py", to: name + ".py" });
        root.push(fileNode);
        report.files.push({
          path: r.path, fileId: fileNode.id, statements: body.length,
          rawStatements: ctx.rawStatements, rawExpressions: ctx.rawExpressions, comments: ctx.commentsPreserved,
        });
      } else {
        const folder = ensureFolder(dir)!;
        folder.kind = "package";
        if (body.length > 0) folder.initBody = body;
        report.files.push({
          path: r.path, fileId: folder.id, statements: body.length,
          rawStatements: ctx.rawStatements, rawExpressions: ctx.rawExpressions, comments: ctx.commentsPreserved,
        });
      }
    } else {
      const folder = dir ? ensureFolder(dir) : null;
      const list = folder ? folder.children : root;
      const rawName = base.replace(/\.py$/, "");
      let name = isPythonIdentifier(rawName) ? rawName : suggestIdentifier(rawName, "file");
      let unique = name;
      let n = 2;
      while (list.some((x) => x.name.toLowerCase() === unique.toLowerCase())) unique = `${name}_${n++}`;
      if (unique !== rawName) report.renamed.push({ from: r.path, to: `${dir ? dir + "/" : ""}${unique}.py` });
      const fileNode = { ...newFile(unique, body), id: newId("file") } as FileNode;
      list.push(fileNode);
      report.files.push({
        path: r.path, fileId: fileNode.id, statements: body.length,
        rawStatements: ctx.rawStatements, rawExpressions: ctx.rawExpressions, comments: ctx.commentsPreserved,
        ...(unique !== rawName ? { renamedTo: unique } : {}),
      });
    }
    report.rawStatements += ctx.rawStatements;
    report.rawExpressions += ctx.rawExpressions;
    report.commentsPreserved += ctx.commentsPreserved;
  }

  if (report.files.every((f) => f.error)) {
    return { ok: false, report, error: report.errors[0], errorCode: "parse_error" };
  }

  const projectName = opts.name ?? (safe.length === 1 ? safe[0].path.replace(/\.py$/, "").split("/").pop() || "Imported Project" : "Imported Project");
  const now = new Date().toISOString();
  const project: ProjectIR = {
    ...createProjectIR(opts.id ?? newProjectIRId(), projectName, "blank", now),
    tree: root,
    updatedAt: now,
  };
  // Avoid an unused import warning if helpers change later.
  void addTreeNode;
  return { ok: true, project, report };
}

export function importPythonSource(content: string, fileName = "main.py", opts: ImportFilesOptions = {}): ImportResult {
  return importPythonFiles([{ path: fileName, content }], opts);
}

/** Human-friendly import error text for CLI/tests. */
export function importErrorText(error: ImportSyntaxError, lang: "en" | "fa" = "en"): string {
  if (lang === "fa") {
    return `پایتون نتوانست «${error.path}» را بخواند (خط ${error.line}): ${error.message}`;
  }
  return `Python couldn't read “${error.path}” (line ${error.line}): ${error.message}`;
}

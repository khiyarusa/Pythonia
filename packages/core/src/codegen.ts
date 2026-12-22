// Deterministic Python code generation from the Project IR.
// The generated Python mirrors the block tree exactly: same folders, files and names.

import { hashText } from "./hash";
import {
  isValidExpr,
  isValidFileNode,
  isValidStmt,
  type ClassDefStmt,
  type CompExpr,
  type ExceptHandler,
  type Expr,
  type FileNode,
  type FolderNode,
  type FStringPart,
  type FunctionDefStmt,
  type Param,
  type ProjectIR,
  type Stmt,
  type TreeNode,
} from "./ir";

const INVALID_BLOCK_CODE = "# Invalid block data. Fix validation errors and export again.";

const INDENT = "    ";

function escStr(s: string): string {
  // Python string literal with double quotes; keep Unicode readable.
  return (
    '"' +
    s
      .replace(/\\/g, "\\\\")
      .replace(/"/g, '\\"')
      .replace(/\n/g, "\\n")
      .replace(/\r/g, "\\r")
      .replace(/\t/g, "\\t")
      .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, (c) => "\\x" + c.charCodeAt(0).toString(16).padStart(2, "0")) +
    '"'
  );
}

function escFStringText(s: string, quote: string): string {
  let out = s
    .replace(/\\/g, "\\\\")
    .replace(/\n/g, "\\n")
    .replace(/\r/g, "\\r")
    .replace(/\t/g, "\\t")
    .replace(/\{/g, "{{")
    .replace(/\}/g, "}}");
  out = quote === '"' ? out.replace(/"/g, '\\"') : out.replace(/'/g, "\\'");
  return out;
}

function numLit(value: number, ctype?: string): string {
  if (Number.isNaN(value)) return "float('nan')";
  if (value === Infinity) return "float('inf')";
  if (value === -Infinity) return "float('-inf')";
  if (ctype === "float") {
    return Number.isInteger(value) ? `${value}.0` : String(value);
  }
  return String(value);
}

const PREC: Record<string, number> = {
  lambda: 1,
  ifexp: 2,
  or: 3,
  and: 4,
  not: 5,
  compare: 6,
  "|": 7,
  "^": 8,
  "&": 9,
  "<<": 10,
  ">>": 10,
  "+": 11,
  "-": 11,
  "*": 12,
  "/": 12,
  "//": 12,
  "%": 12,
  "@": 12,
  unary: 13,
  "**": 14,
  await: 15,
  atom: 16,
};

function exprPrec(e: Expr): number {
  switch (e.kind) {
    case "lambda": return PREC.lambda;
    case "ifexp": return PREC.ifexp;
    case "boolop": return e.op === "or" ? PREC.or : PREC.and;
    case "unaryop": return e.op === "not" ? PREC.not : PREC.unary;
    case "compare": return PREC.compare;
    case "binop": return PREC[e.op] ?? 11;
    case "await": return PREC.await;
    case "yield":
    case "yieldfrom": return 0;
    case "namedexpr": return 0;
    default: return PREC.atom;
  }
}

function wrap(code: string, needs: boolean): string {
  return needs ? `(${code})` : code;
}

function printSubscriptIndex(index: Expr): string {
  if (index.kind === "slice") return printExpr(index, 0);
  if (index.kind === "tuple" && index.elts.some((el) => el.kind === "slice")) {
    const parts = index.elts.map((el) => printExpr(el, 0));
    return index.elts.length === 1 ? `${parts[0]},` : parts.join(", ");
  }
  return printExpr(index, 0);
}

export function printExpr(e: Expr, parentPrec = 0, side: "left" | "right" | "none" = "none"): string {
  if (!e || typeof e !== "object" || typeof (e as any).kind !== "string") return "None";
  const own = exprPrec(e);
  let code: string;
  switch (e.kind) {
    case "const": {
      if (e.value === null) code = "None";
      else if (typeof e.value === "boolean") code = e.value ? "True" : "False";
      else if (typeof e.value === "number") code = numLit(e.value, e.ctype);
      else code = escStr(String(e.value));
      break;
    }
    case "name":
      code = e.name;
      break;
    case "rawexpr":
      code = e.code.trim() || "None";
      return wrap(code, parentPrec > 0 && !/^[A-Za-z_][A-Za-z0-9_]*$/.test(code));
    case "binop": {
      const p = PREC[e.op] ?? 11;
      const left = printExpr(e.left, p, "left");
      const right = printExpr(e.right, p, "right");
      // parenthesize child when lower precedence; for equal precedence be
      // conservative on the right for non-associative ops and on the left for **.
      let l = left;
      let r = right;
      const lParen = exprPrec(e.left) < p || (exprPrec(e.left) === p && e.op === "**" && e.left.kind === "binop" && e.left.op === "**");
      const rParen =
        exprPrec(e.right) < p ||
        (exprPrec(e.right) === p && ["-", "/", "//", "%", "@", "<<", ">>"].includes(e.op) && e.right.kind === "binop");
      l = wrap(printExpr(e.left, 0), lParen);
      r = wrap(printExpr(e.right, 0), rParen);
      code = `${l} ${e.op} ${r}`;
      break;
    }
    case "unaryop": {
      const p = PREC[e.op === "not" ? "not" : "unary"];
      const needs = exprPrec(e.operand) < p && !(e.op !== "not" && e.operand.kind === "unaryop" && e.operand.op === e.op);
      const operand = printExpr(e.operand, 0);
      code = e.op === "not" ? `not ${wrap(operand, needs || (exprPrec(e.operand) < p))}` : `${e.op}${wrap(operand, needs)}`;
      if (e.op === "not") {
        code = "not " + wrap(operand, exprPrec(e.operand) < p);
      }
      break;
    }
    case "boolop": {
      const p = exprPrec(e);
      code = e.values
        .map((v) => {
          const c = printExpr(v, 0);
          return wrap(c, exprPrec(v) <= p && (exprPrec(v) < p || v.kind !== "boolop" || (v as any).op !== e.op));
        })
        .join(e.op === "and" ? " and " : " or ");
      break;
    }
    case "compare": {
      code = printExpr(e.left, 0);
      const parts = [code];
      e.ops.forEach((op, i) => {
        const comp = e.comparators[i];
        if (!comp) return;
        let c = printExpr(comp, 0);
        // comparisons bind tighter than not/boolop but looser than binops
        if (exprPrec(comp) <= PREC.compare) c = wrap(c, true);
        parts.push(op, c);
      });
      code = parts.join(" ");
      break;
    }
    case "call": {
      const func = printExpr(e.func, 0);
      const f = exprPrec(e.func) < PREC.atom ? wrap(func, true) : func;
      const args = e.args.map((a) => {
        if (a.kind === "starred") return `*${printExpr(a.value, 0)}`;
        return printExpr(a, 0);
      });
      for (const kw of e.keywords ?? []) {
        args.push(kw.name === null ? `**${printExpr(kw.value, 0)}` : `${kw.name}=${printExpr(kw.value, 0)}`);
      }
      code = `${f}(${args.join(", ")})`;
      break;
    }
    case "attribute": {
      const val = printExpr(e.value, 0);
      const needsParens = exprPrec(e.value) < PREC.atom || (e.value.kind === "const" && typeof e.value.value === "number");
      code = `${needsParens ? `(${val})` : val}.${e.attr}`;
      break;
    }
    case "subscript": {
      const val = printExpr(e.value, 0);
      code = `${exprPrec(e.value) < PREC.atom ? `(${val})` : val}[${printSubscriptIndex(e.index)}]`;
      break;
    }
    case "slice": {
      const lo = e.lower ? printExpr(e.lower, 0) : "";
      const hi = e.upper ? printExpr(e.upper, 0) : "";
      if (e.step) return `${lo}:${hi}:${printExpr(e.step, 0)}`;
      return `${lo}:${hi}`;
    }
    case "list":
      code = `[${e.elts.map((x) => printExpr(x, 0)).join(", ")}]`;
      break;
    case "tuple":
      code = e.elts.length === 1 ? `(${printExpr(e.elts[0], 0)},)` : `(${e.elts.map((x) => printExpr(x, 0)).join(", ")})`;
      break;
    case "set":
      code = e.elts.length === 0 ? "set()" : `{${e.elts.map((x) => printExpr(x, 0)).join(", ")}}`;
      break;
    case "dict":
      code = `{${e.keys.map((k, i) => (k === null ? `**${printExpr(e.values[i], 0)}` : `${printExpr(k, 0)}: ${printExpr(e.values[i], 0)}`)).join(", ")}}`;
      break;
    case "ifexp": {
      const body = printExpr(e.body, 0);
      const test = printExpr(e.test, 0);
      const orelse = printExpr(e.orelse, 0);
      code = `${wrap(body, exprPrec(e.body) <= PREC.ifexp)} if ${wrap(test, exprPrec(e.test) <= PREC.ifexp)} else ${wrap(orelse, exprPrec(e.orelse) <= PREC.ifexp)}`;
      break;
    }
    case "lambda": {
      const params = printParams(e.params);
      code = `lambda ${params}: ${printExpr(e.body, 0)}`;
      if (params === "") code = `lambda: ${printExpr(e.body, 0)}`;
      break;
    }
    case "joinedstr": {
      const exprPieces = (e.parts as FStringPart[])
        .filter((p): p is Exclude<FStringPart, { text: string }> => !("text" in p))
        .map((p) => printExpr(p.expr, 0));
      const exprText = exprPieces.join(" ");
      let delim = '"';
      if (exprText.includes('"')) {
        delim = !exprText.includes("'") ? "'" : '"""';
      }
      const quoteChar = delim.startsWith("'") ? "'" : '"';
      const translated = e.parts.map((part) => {
        if ("text" in part) return escFStringText(part.text, quoteChar);
        let inner = printExpr(part.expr, 0);
        if (part.conversion) inner += `!${part.conversion}`;
        if (part.format) inner += `:${part.format}`;
        return `{${inner}}`;
      });
      code = `f${delim}${translated.join("")}${delim}`;
      break;
    }
    case "listcomp":
    case "setcomp":
    case "genexp":
    case "dictcomp": {
      code = printComp(e);
      break;
    }
    case "await":
      code = `await ${wrap(printExpr(e.value, 0), exprPrec(e.value) < PREC.await)}`;
      break;
    case "yield":
      code = e.value ? `yield ${printExpr(e.value, 0)}` : "yield";
      break;
    case "yieldfrom":
      code = `yield from ${printExpr(e.value, 0)}`;
      break;
    case "namedexpr":
      code = `(${e.target.name} := ${printExpr(e.value, 0)})`;
      break;
    case "starred":
      code = `*${printExpr(e.value, 0)}`;
      break;
    default:
      code = "None";
  }
  // Parenthesization based on context.
  const needsParens =
    own < parentPrec ||
    (own === parentPrec && own === PREC.compare && side !== "none") ||
    (e.kind === "ifexp" && parentPrec >= PREC.ifexp && side !== "none") ||
    (e.kind === "lambda" && parentPrec > 0) ||
    (e.kind === "namedexpr" && parentPrec > 0 && !code.startsWith("("));
  return wrap(code, needsParens);
}

function printComp(e: CompExpr): string {
  const gens = e.generators
    .map((g) => `${g.isAsync ? "async " : ""}for ${printExpr(g.target, 0)} in ${printExpr(g.iter, 0)}${g.ifs.map((c) => ` if ${printExpr(c, 0)}`).join("")}`)
    .join(" ");
  if (e.kind === "dictcomp") return `{${printExpr(e.key!, 0)}: ${printExpr(e.elt, 0)} ${gens}}`;
  const body = printExpr(e.elt, 0);
  if (e.kind === "listcomp") return `[${body} ${gens}]`;
  if (e.kind === "setcomp") return `{${body} ${gens}}`;
  return `(${body} ${gens})`;
}

function printParams(params: Param[]): string {
  const parts: string[] = [];
  let kwSeparatorAdded = false;
  let posOnlyDone = false;
  for (let i = 0; i < params.length; i++) {
    const p = params[i];
    const isLastPosOnly = p.kind === "posonly" && params[i + 1]?.kind !== "posonly";
    if (p.kind === "vararg") {
      parts.push(`*${p.name}${p.type ? `: ${p.type}` : ""}`);
      kwSeparatorAdded = true;
      continue;
    }
    if (p.kind === "kwarg") {
      parts.push(`**${p.name}${p.type ? `: ${p.type}` : ""}`);
      continue;
    }
    if (p.kind === "kwonly" && !kwSeparatorAdded) {
      parts.push("*");
      kwSeparatorAdded = true;
    }
    let s = p.name;
    if (p.type) s += `: ${p.type}`;
    if (p.default) s += `${p.type ? " = " : "="}${printExpr(p.default, 0)}`;
    parts.push(s);
    if (isLastPosOnly && !posOnlyDone) {
      parts.push("/");
      posOnlyDone = true;
    }
  }
  return parts.join(", ");
}

function pad(level: number): string {
  return INDENT.repeat(level);
}

function emitLines(code: string, level: number, out: string[]): void {
  const lines = code.replace(/\r\n?/g, "\n").split("\n");
  // Trim leading/trailing empty lines, keep relative indentation of raw code.
  while (lines.length && lines[0].trim() === "") lines.shift();
  while (lines.length && lines[lines.length - 1].trim() === "") lines.pop();
  for (const line of lines) {
    out.push(line.trim() === "" ? "" : pad(level) + line);
  }
}

function docLiteral(doc: string): string {
  const clean = doc.replace(/\r\n?/g, "\n");
  const chooseDelim = clean.includes('"""') || clean.endsWith('"') ? "'''" : '"""';
  const quote = chooseDelim[0];
  let body = clean.replace(/\\/g, "\\\\");
  if (chooseDelim === "'''") body = body.replace(/'''/g, "\\'\\'\\'");
  else body = body.replace(/"""/g, '\\"\\"\\"');
  if (quote === "'") body = body.replace(/'+(?=$)/, (m) => m.replace(/'/g, "\\'"));
  else body = body.replace(/"+(?=$)/, (m) => m.replace(/"/g, '\\"'));
  return chooseDelim + body + chooseDelim;
}

type RangeSink = (nodeId: string, start: number, end: number) => void;

function emitBody(body: Stmt[], level: number, out: string[], doc?: string, sink?: RangeSink): void {
  let emitted = false;
  if (doc !== undefined && doc !== "") {
    out.push(pad(level) + docLiteral(doc));
    emitted = true;
  }
  for (const s of body) {
    const before = out.length;
    emitStmt(s, level, out, sink);
    if (out.length > before) emitted = true;
  }
  if (!emitted) out.push(pad(level) + "pass");
}

function emitIf(node: Extract<Stmt, { kind: "if" }>, level: number, out: string[], keyword = "if", sink?: RangeSink): void {
  out.push(`${pad(level)}${keyword} ${printExpr(node.test, 0)}:`);
  emitBody(node.body, level + 1, out, undefined, sink);
  const orelse = node.orelse ?? [];
  if (orelse.length === 1 && orelse[0].kind === "if") {
    const start = out.length;
    emitIf(orelse[0], level, out, "elif", sink);
    sink?.(orelse[0].id, start, out.length);
  } else if (orelse.length > 0) {
    out.push(`${pad(level)}else:`);
    emitBody(orelse, level + 1, out, undefined, sink);
  }
}

function emitTry(node: Extract<Stmt, { kind: "try" }>, level: number, out: string[], sink?: RangeSink): void {
  out.push(`${pad(level)}try:`);
  emitBody(node.body, level + 1, out, undefined, sink);
  for (const h of node.handlers) {
    const exc = h.type ? ` ${h.type}` : "";
    const asName = h.name ? ` as ${h.name}` : "";
    out.push(`${pad(level)}except${exc}${asName}:`);
    emitBody(h.body, level + 1, out, undefined, sink);
  }
  if (node.orelse && node.orelse.length) {
    out.push(`${pad(level)}else:`);
    emitBody(node.orelse, level + 1, out, undefined, sink);
  }
  if (node.finalbody && node.finalbody.length) {
    out.push(`${pad(level)}finally:`);
    emitBody(node.finalbody, level + 1, out, undefined, sink);
  }
  if (!node.handlers.length && !(node.finalbody && node.finalbody.length)) {
    // A try without except/finally is invalid Python; add a safe except.
    out.push(`${pad(level)}except Exception:`);
    out.push(pad(level + 1) + "pass");
  }
}

export function emitStmt(node: Stmt, level: number, out: string[], sink?: RangeSink): void {
  if (!isValidStmt(node)) {
    out.push(pad(level) + "pass");
    return;
  }
  const start = out.length;
  emitStmtInner(node, level, out, sink);
  if (sink && out.length > start) sink(node.id, start, out.length);
}

function emitStmtInner(node: Stmt, level: number, out: string[], sink?: RangeSink): void {
  const ind = pad(level);
  switch (node.kind) {
    case "raw": {
      if (node.code.trim() === "") return;
      emitLines(node.code, level, out);
      return;
    }
    case "expr": {
      const code = printExpr(node.value, 0);
      // Avoid emitting a bare starred / walrus weirdness; parentheses handled by printer.
      out.push(ind + code);
      // Multiline raw expressions may contain newlines; keep indentation consistent.
      return;
    }
    case "assign": {
      const targets = node.targets.map((t) => printExpr(t, 0)).join(" = ");
      const type = node.type && node.targets.length === 1 ? `: ${node.type}` : "";
      if (!node.value) {
        out.push(`${ind}${targets}${type || " = None"}`);
        return;
      }
      out.push(`${ind}${targets}${type} = ${printExpr(node.value, 0)}`);
      return;
    }
    case "augassign":
      out.push(`${ind}${printExpr(node.target, 0)} ${node.op}= ${printExpr(node.value, 0)}`);
      return;
    case "return":
      out.push(ind + (node.value ? `return ${printExpr(node.value, 0)}` : "return"));
      return;
    case "pass":
      out.push(ind + "pass");
      return;
    case "break":
      out.push(ind + "break");
      return;
    case "continue":
      out.push(ind + "continue");
      return;
    case "if":
      emitIf(node, level, out, "if", sink);
      return;
    case "while":
      out.push(`${ind}while ${printExpr(node.test, 0)}:`);
      emitBody(node.body, level + 1, out, undefined, sink);
      if (node.orelse && node.orelse.length) {
        out.push(ind + "else:");
        emitBody(node.orelse, level + 1, out, undefined, sink);
      }
      return;
    case "for":
      out.push(`${ind}${node.isAsync ? "async " : ""}for ${printExpr(node.target, 0)} in ${printExpr(node.iter, 0)}:`);
      emitBody(node.body, level + 1, out, undefined, sink);
      if (node.orelse && node.orelse.length) {
        out.push(ind + "else:");
        emitBody(node.orelse, level + 1, out, undefined, sink);
      }
      return;
    case "functiondef": {
      for (const d of node.decorators ?? []) out.push(`${ind}@${d}`);
      const ret = node.returns ? ` -> ${node.returns}` : "";
      const params = printParams(node.params);
      out.push(`${ind}${node.isAsync ? "async " : ""}def ${node.name}(${params})${ret}:`);
      emitBody(node.body, level + 1, out, node.doc, sink);
      return;
    }
    case "classdef": {
      for (const d of node.decorators ?? []) out.push(`${ind}@${d}`);
      const classArgs = [
        ...(node.bases ?? []),
        ...((node.keywords ?? []).map((k) => (k.name ? `${k.name}=${printExpr(k.value, 0)}` : `**${printExpr(k.value, 0)}`))),
      ];
      const bases = classArgs.length ? `(${classArgs.join(", ")})` : "";
      out.push(`${ind}class ${node.name}${bases}:`);
      emitBody(node.body, level + 1, out, node.doc, sink);
      return;
    }
    case "match": {
      out.push(`${ind}match ${printExpr(node.subject, 0)}:`);
      if (!node.cases.length) {
        out.push(pad(level + 1) + "case _:");
        out.push(pad(level + 2) + "pass");
      }
      for (const c of node.cases) {
        const guard = c.guard ? ` if ${printExpr(c.guard, 0)}` : "";
        out.push(`${pad(level + 1)}case ${c.pattern}${guard}:`);
        emitBody(c.body, level + 2, out, undefined, sink);
      }
      return;
    }
    case "try":
      emitTry(node, level, out, sink);
      return;
    case "raise": {
      if (!node.exc) { out.push(ind + "raise"); return; }
      let s = `raise ${printExpr(node.exc, 0)}`;
      if (node.cause) s += ` from ${printExpr(node.cause, 0)}`;
      out.push(ind + s);
      return;
    }
    case "assert":
      out.push(ind + `assert ${printExpr(node.test, 0)}${node.msg ? `, ${printExpr(node.msg, 0)}` : ""}`);
      return;
    case "import":
      out.push(ind + `import ${node.names.map((n) => (n.alias ? `${n.module} as ${n.alias}` : n.module)).join(", ")}`);
      return;
    case "fromimport": {
      const dots = ".".repeat(node.level ?? 0);
      const mod = node.module ? `${dots}${node.module}` : dots;
      const names = node.names.map((n) => (n.alias ? `${n.name} as ${n.alias}` : n.name)).join(", ");
      out.push(ind + `from ${mod} import ${names}`);
      return;
    }
    case "with": {
      const items = node.items
        .map((it) => `${printExpr(it.context, 0)}${it.target ? ` as ${printExpr(it.target, 0)}` : ""}`)
        .join(", ");
      out.push(`${ind}${node.isAsync ? "async " : ""}with ${items}:`);
      emitBody(node.body, level + 1, out, undefined, sink);
      return;
    }
    case "delete":
      out.push(ind + `del ${node.targets.map((t) => printExpr(t, 0)).join(", ")}`);
      return;
    case "global":
      out.push(ind + `global ${node.names.join(", ")}`);
      return;
    case "nonlocal":
      out.push(ind + `nonlocal ${node.names.join(", ")}`);
      return;
    default:
      out.push(ind + "pass");
  }
}

/** Generates Python for a single statement (useful for raw fallbacks/previews). */
export function generateStatement(node: Stmt): string {
  if (!isValidStmt(node)) return INVALID_BLOCK_CODE;
  const out: string[] = [];
  emitStmt(node, 0, out);
  return out.join("\n");
}

export function generateExpression(node: Expr): string {
  if (!isValidExpr(node)) return "None";
  return printExpr(node, 0);
}

interface PreparedBody {
  doc: Stmt | null;
  importLines: string[];
  importOwners: Array<string | undefined>;
  rest: Stmt[];
}

function collectClassDefs(stmts: Stmt[], out: ClassDefStmt[] = []): ClassDefStmt[] {
  for (const s of stmts) {
    if (s.kind === "classdef") {
      out.push(s);
      collectClassDefs(s.body, out);
    } else if (s.kind === "functiondef" || s.kind === "with") {
      collectClassDefs(s.body, out);
    } else if (s.kind === "if" || s.kind === "for" || s.kind === "while") {
      collectClassDefs(s.body, out);
      if (s.orelse) collectClassDefs(s.orelse, out);
    } else if (s.kind === "try") {
      collectClassDefs(s.body, out);
      for (const h of s.handlers) collectClassDefs(h.body, out);
      if (s.orelse) collectClassDefs(s.orelse, out);
      if (s.finalbody) collectClassDefs(s.finalbody, out);
    } else if (s.kind === "match") {
      for (const c of s.cases) collectClassDefs(c.body, out);
    }
  }
  return out;
}

/** Hoists top-level imports, merges duplicates and sorts them deterministically. */
function prepareBody(body: Stmt[]): PreparedBody {
  let rest = body.slice();
  let doc: Stmt | null = null;
  if (
    rest.length > 0 &&
    rest[0].kind === "expr" &&
    rest[0].value.kind === "const" &&
    typeof rest[0].value.value === "string" &&
    (rest[0].value.ctype === "str" || rest[0].value.ctype === undefined)
  ) {
    doc = rest[0];
    rest = rest.slice(1);
  }
  const imports: Array<Extract<Stmt, { kind: "import" | "fromimport" }>> = [];
  const others: Stmt[] = [];
  for (const s of rest) {
    if (s.kind === "import" || s.kind === "fromimport") imports.push(s);
    else others.push(s);
  }
  let futureOwner: string | undefined;
  const futureNames = new Set<string>();
  const plain = new Map<string, { module: string; alias?: string; owner: string }>();
  const froms = new Map<string, { level: number; module: string; owner: string; names: Map<string, { name: string; alias?: string }> }>();

  for (const imp of imports) {
    if (imp.kind === "import") {
      for (const n of imp.names) {
        const key = `${n.module}|${n.alias ?? ""}`;
        if (!plain.has(key)) plain.set(key, { module: n.module, alias: n.alias, owner: imp.id });
      }
    } else {
      if (imp.module === "__future__" && !(imp.level ?? 0)) {
        if (!futureOwner) futureOwner = imp.id;
        for (const n of imp.names) futureNames.add(n.alias ? `${n.name} as ${n.alias}` : n.name);
        continue;
      }
      const level = imp.level ?? 0;
      const key = `${level}|${imp.module}`;
      let g = froms.get(key);
      if (!g) {
        g = { level, module: imp.module, owner: imp.id, names: new Map() };
        froms.set(key, g);
      }
      for (const n of imp.names) g.names.set(`${n.name}|${n.alias ?? ""}`, { name: n.name, alias: n.alias });
    }
  }

  // Auto-manage imports required by OOP convenience blocks (@dataclass, Enum).
  const classes = collectClassDefs(body);
  const hasFromName = (module: string, name: string) => {
    for (const g of froms.values()) {
      if (g.level === 0 && g.module === module && g.names.has(`${name}|`)) return true;
    }
    return false;
  };
  const dataclassClass = classes.find((c) => (c.decorators ?? []).some((d) => d.trim().replace(/^@/, "") === "dataclass"));
  if (dataclassClass && !hasFromName("dataclasses", "dataclass")) {
    const key = "0|dataclasses";
    const g = froms.get(key) ?? { level: 0, module: "dataclasses", owner: dataclassClass.id, names: new Map() };
    g.names.set("dataclass|0", { name: "dataclass" });
    froms.set(key, g);
  }
  const ensurePlainImport = (module: string, alias: string | undefined, owner: string) => {
    const key = `${module}|${alias ?? ""}`;
    if (plain.has(key)) return;
    plain.set(key, { module, alias, owner });
  };
  const ensureFromImport = (module: string, name: string, owner: string) => {
    const key = `0|${module}`;
    const g = froms.get(key) ?? { level: 0, module, owner, names: new Map() };
    g.names.set(`${name}|`, { name });
    froms.set(key, g);
  };
  const isBound = (name: string) => {
    for (const p of plain.values()) {
      const bound = p.alias ?? p.module.split(".")[0];
      if (bound === name) return true;
    }
    for (const g of froms.values()) {
      for (const n of g.names.values()) if ((n.alias ?? n.name) === name) return true;
    }
    return false;
  };
  const enumClass = classes.find((c) => (c.bases ?? []).some((b) => b.trim() === "Enum"));
  if (enumClass && !hasFromName("enum", "Enum")) {
    ensureFromImport("enum", "Enum", enumClass.id);
  }
  // Auto-manage imports for real-world pack helper blocks (Stage 23) so
  // beginners never hit a NameError just because they snapped a pack block.
  const autoRootPlain: Record<string, { module: string; alias?: string }> = {
    os: { module: "os" },
    pd: { module: "pandas", alias: "pd" },
    plt: { module: "matplotlib.pyplot", alias: "plt" },
    pygame: { module: "pygame" },
    requests: { module: "requests" },
  };
  const autoCallFrom: Record<string, { module: string; name: string }> = {
    Path: { module: "pathlib", name: "Path" },
    FastAPI: { module: "fastapi", name: "FastAPI" },
    Flask: { module: "flask", name: "Flask" },
    OpenAI: { module: "openai", name: "OpenAI" },
    load_dotenv: { module: "dotenv", name: "load_dotenv" },
  };
  const maybeAddPlain = (bound: string, owner: string) => {
    const spec = autoRootPlain[bound];
    if (!spec || isBound(bound)) return;
    ensurePlainImport(spec.module, spec.alias, owner);
  };
  const maybeAddFrom = (callName: string, owner: string) => {
    const spec = autoCallFrom[callName];
    if (!spec || isBound(spec.name)) return;
    ensureFromImport(spec.module, spec.name, owner);
  };
  const scanForPackImports = (value: unknown) => {
    if (Array.isArray(value)) {
      for (const item of value) scanForPackImports(item);
      return;
    }
    if (!value || typeof value !== "object") return;
    const node = value as any;
    if (node.kind === "attribute") {
      let cur: any = node;
      while (cur && cur.kind === "attribute") cur = cur.value;
      if (cur && cur.kind === "name" && autoRootPlain[cur.name]) maybeAddPlain(cur.name, node.id);
    } else if (node.kind === "call" && node.func && node.func.kind === "name" && autoCallFrom[node.func.name]) {
      maybeAddFrom(node.func.name, node.id);
    }
    for (const [k, v] of Object.entries(node)) {
      if (k !== "id") scanForPackImports(v);
    }
  };
  scanForPackImports(body);

  const lines: string[] = [];
  const owners: Array<string | undefined> = [];
  if (futureNames.size) {
    lines.push(`from __future__ import ${[...futureNames].sort().join(", ")}`);
    owners.push(futureOwner);
  }
  const plainSorted = [...plain.values()].sort(
    (a, b) => a.module.localeCompare(b.module) || (a.alias ?? "").localeCompare(b.alias ?? ""),
  );
  for (const p of plainSorted) {
    lines.push(`import ${p.module}${p.alias ? ` as ${p.alias}` : ""}`);
    owners.push(p.owner);
  }
  const fromSorted = [...froms.values()].sort((a, b) => {
    const ga = a.level === 0 ? 0 : 1;
    const gb = b.level === 0 ? 0 : 1;
    return ga - gb || a.level - b.level || a.module.localeCompare(b.module);
  });
  for (const g of fromSorted) {
    const names = [...g.names.values()]
      .sort((a, b) => a.name.localeCompare(b.name) || (a.alias ?? "").localeCompare(b.alias ?? ""))
      .map((n) => (n.alias ? `${n.name} as ${n.alias}` : n.name));
    const dots = ".".repeat(g.level);
    const mod = g.module ? `${dots}${g.module}` : dots;
    lines.push(`from ${mod} import ${names.join(", ")}`);
    owners.push(g.owner);
  }
  return { doc, importLines: lines, importOwners: owners, rest: others };
}

export interface CodeLine {
  text: string;
  nodeIds: string[];
}

export interface CachedStatementCode {
  sig: string;
  lines: string[];
  ranges: Array<{ nodeId: string; start: number; end: number }>;
}

export type StatementCodeCache = Map<string, CachedStatementCode>;

export interface CodegenCacheStats {
  statementsReused: number;
  statementsEmitted: number;
}

export interface MappedFileCode {
  code: string;
  lines: CodeLine[];
  cacheStats?: CodegenCacheStats;
}

function buildFileCode(file: FileNode, cache?: StatementCodeCache): MappedFileCode {
  if (!isValidFileNode(file)) {
    return { code: `${INVALID_BLOCK_CODE}\n`, lines: [{ text: INVALID_BLOCK_CODE, nodeIds: [] }] };
  }
  const stats: CodegenCacheStats = { statementsReused: 0, statementsEmitted: 0 };
  const { doc, importLines, importOwners, rest } = prepareBody(file.body);
  const out: string[] = [];
  const explicitOwner = new Map<number, string>();
  const ranges: Array<{ nodeId: string; start: number; end: number }> = [];
  const sink: RangeSink = (nodeId, start, end) => {
    ranges.push({ nodeId, start, end });
  };

  if (doc) {
    emitStmt(doc, 0, out, sink);
  }
  if (importLines.length) {
    if (out.length) out.push("");
    importLines.forEach((line, i) => {
      const idx = out.length;
      out.push(line);
      const owner = importOwners[i];
      if (owner) explicitOwner.set(idx, owner);
    });
  }
  if (out.length && rest.length) out.push("");

  let prevWasDef = false;
  let first = true;
  for (const stmt of rest) {
    const isDef = stmt.kind === "functiondef" || stmt.kind === "classdef";
    if (stmt.kind === "raw") {
      const lines = stmt.code.replace(/\r\n?/g, "\n").split("\n");
      while (lines.length && lines[0].trim() === "") lines.shift();
      while (lines.length && lines[lines.length - 1].trim() === "") lines.pop();
      if (!lines.length) continue;
      if (!first) {
        if (isDef || prevWasDef) out.push("");
        if (isDef && prevWasDef) out.push("");
      }
      const startLine = out.length;
      out.push(...lines);
      ranges.push({ nodeId: stmt.id, start: startLine, end: out.length });
      prevWasDef = false;
      first = false;
      continue;
    }
    const before = out.length;
    const cacheKey = cache ? `${file.id}:${stmt.id}` : "";
    const sig = cache ? hashText(JSON.stringify(stmt)) : "";
    let tmp: string[];
    let tmpRanges: Array<{ nodeId: string; start: number; end: number }>;
    const cached = cache ? cache.get(cacheKey) : undefined;
    if (cached && cached.sig === sig) {
      tmp = cached.lines;
      tmpRanges = cached.ranges;
      stats.statementsReused++;
    } else {
      // emit into temp first so blank-line separators use accurate indices
      tmp = [];
      tmpRanges = [];
      const tmpSink: RangeSink = (nodeId, start, end) => tmpRanges.push({ nodeId, start, end });
      emitStmt(stmt, 0, tmp, tmpSink);
      stats.statementsEmitted++;
      if (cache) {
        if (cache.size < 60000) cache.set(cacheKey, { sig, lines: tmp, ranges: tmpRanges });
      }
    }
    if (tmp.length === 0) continue;
    if (!first) {
      if (isDef || prevWasDef) out.push("");
      if (isDef && prevWasDef) out.push("");
    }
    const base = out.length;
    out.push(...tmp);
    for (const r of tmpRanges) ranges.push({ nodeId: r.nodeId, start: r.start + base, end: r.end + base });
    prevWasDef = isDef;
    first = false;
    void before;
  }

  // Choose the innermost (smallest) statement range covering each line.
  const owner: Array<string | undefined> = new Array(out.length).fill(undefined);
  const bestLen: number[] = new Array(out.length).fill(Infinity);
  for (let i = 0; i < out.length; i++) {
    const explicit = explicitOwner.get(i);
    if (explicit) owner[i] = explicit;
  }
  for (const r of ranges) {
    const len = r.end - r.start;
    for (let i = r.start; i < Math.min(r.end, out.length); i++) {
      if (len < bestLen[i]) {
        bestLen[i] = len;
        owner[i] = r.nodeId;
      }
    }
  }

  const lines: CodeLine[] = out.map((text, i) => ({
    text: text.replace(/[ \t]+$/g, ""),
    nodeIds: owner[i] ? [owner[i]!] : [],
  }));
  while (lines.length && lines[lines.length - 1].text === "") lines.pop();
  const code = lines.length ? lines.map((l) => l.text).join("\n") + "\n" : "";
  const outMapped: MappedFileCode = { code, lines };
  if (cache) outMapped.cacheStats = stats;
  return outMapped;
}

/** Generates the Python source for one file block. */
export function generateFileCode(file: FileNode): string {
  return buildFileCode(file).code;
}

/** Generates Python with a per-line mapping back to IR/block node ids. */
export function generateFileCodeMapped(file: FileNode, cache?: StatementCodeCache): MappedFileCode {
  return buildFileCode(file, cache);
}

export interface GeneratedFile {
  path: string;
  content: string;
  kind: "file" | "package-init";
}

export interface CachedProjectFiles {
  files: GeneratedFile[];
  stats: CodegenCacheStats;
}

/** Generates every Python file in the project, mirroring the tree exactly. */
export function generateProjectFiles(project: ProjectIR): GeneratedFile[] {
  return generateProjectFilesCached(project, new Map()).files;
}

/**
 * Incremental variant: reuses cached statement code when the statement's
 * content hash and id are unchanged. Output is always byte-identical to the
 * uncached generator.
 */
export function generateProjectFilesCached(project: ProjectIR, cache: StatementCodeCache): CachedProjectFiles {
  const files: GeneratedFile[] = [];
  const stats: CodegenCacheStats = { statementsReused: 0, statementsEmitted: 0 };
  const addStats = (s?: CodegenCacheStats) => {
    if (!s) return;
    stats.statementsReused += s.statementsReused;
    stats.statementsEmitted += s.statementsEmitted;
  };
  const walk = (nodes: TreeNode[], prefix: string) => {
    if (!Array.isArray(nodes)) return;
    for (const node of nodes) {
      if (!node || typeof node !== "object") continue;
      if (node.kind === "file") {
        const name = typeof node.name === "string" ? node.name : "invalid";
        const path = prefix ? `${prefix}/${name}.py` : `${name}.py`;
        const mapped = buildFileCode(node, cache);
        addStats(mapped.cacheStats);
        files.push({ path, content: mapped.code, kind: "file" });
      } else if (node.kind === "folder" || node.kind === "package") {
        const name = typeof node.name === "string" ? node.name : "invalid";
        const dir = prefix ? `${prefix}/${name}` : name;
        if (node.kind === "package") {
          const pseudo: FileNode = { id: node.id, kind: "file", name: "__init__", body: node.initBody ?? [] };
          if (Array.isArray(node.initBody) && node.initBody.length > 0) {
            const mapped = buildFileCode(pseudo, cache);
            addStats(mapped.cacheStats);
            files.push({ path: `${dir}/__init__.py`, content: mapped.code, kind: "package-init" });
          } else {
            files.push({ path: `${dir}/__init__.py`, content: "", kind: "package-init" });
          }
        }
        walk(node.children, dir);
      }
    }
  };
  walk(project?.tree, "");
  return { files, stats };
}

function generateInitPy(node: FolderNode): string {
  if (!Array.isArray(node.initBody) || node.initBody.length === 0) return "";
  if (!node.initBody.every((s) => isValidStmt(s))) return `${INVALID_BLOCK_CODE}\n`;
  const pseudo: FileNode = { id: node.id, kind: "file", name: "__init__", body: node.initBody };
  return generateFileCode(pseudo);
}

/** Returns the entry file path for a project (configured, main.py, or first file). */
export function entryFile(project: ProjectIR): string | null {
  const collect = (nodes: TreeNode[], prefix: string): string[] => {
    const out: string[] = [];
    for (const n of nodes) {
      if (n.kind === "file") out.push(prefix ? `${prefix}/${n.name}.py` : `${n.name}.py`);
      else out.push(...collect(n.children, prefix ? `${prefix}/${n.name}` : n.name));
    }
    return out;
  };
  const files = collect(project.tree, "");
  if (files.length === 0) return null;
  if (project.settings?.entry && files.includes(project.settings.entry)) return project.settings.entry;
  return files.find((f) => f === "main.py") ?? files.find((f) => f.endsWith("/main.py")) ?? files[0];
}

import * as Blockly from "blockly/core";
import { generateExpression, generateStatement } from "../../../../packages/core/src/codegen-exports";
import { newId, type Expr, type FileNode, type Stmt } from "../../../../packages/core/src/ir";

// ---------- compatibility helpers ----------

function isStringLike(e: Expr): boolean {
  if (e.kind === "const") return typeof e.value === "string";
  if (e.kind === "joinedstr") return true;
  if (e.kind === "call" && e.func.kind === "name" && ["input", "str"].includes(e.func.name)) return true;
  if (e.kind === "binop" && e.op === "+") return isStringLike(e.left) || isStringLike(e.right);
  return false;
}

function isNumberLike(e: Expr): boolean {
  if (e.kind === "const") return typeof e.value === "number";
  if (e.kind === "binop" && ["+", "-", "*", "/", "//", "%", "**"].includes(e.op)) {
    return isNumberLike(e.left) && isNumberLike(e.right);
  }
  if (e.kind === "call" && e.func.kind === "name" && ["len", "int", "float"].includes(e.func.name)) return true;
  return false;
}

function canFeed(e: Expr, check: string | string[]): boolean {
  const checks = Array.isArray(check) ? check : [check];
  // Name and raw expressions become sockets with null check (accept anything).
  if (e.kind === "name" || e.kind === "rawexpr") return true;
  if (e.kind === "const") {
    if (e.value === null) return true;
    if (typeof e.value === "string") return checks.includes("String");
    if (typeof e.value === "number") return checks.includes("Number");
    if (typeof e.value === "boolean") return checks.includes("Boolean");
  }
  if (e.kind === "joinedstr") return checks.includes("String");
  if (e.kind === "compare" || e.kind === "boolop") return checks.includes("Boolean");
  if (e.kind === "unaryop" && e.op === "not") return checks.includes("Boolean");
  if (e.kind === "call") {
    if (e.func.kind === "name") {
      if (["input", "str"].includes(e.func.name)) return checks.includes("String");
      if (["len", "int", "float"].includes(e.func.name)) return checks.includes("Number");
    }
    return true; // other calls become raw_expr sockets (null)
  }
  if (e.kind === "binop") {
    const math = ["+", "-", "*", "/", "//", "%", "**"].includes(e.op);
    if (!math) return true;
    if (e.op === "+" && isStringLike(e)) return checks.includes("String");
    if (isNumberLike(e)) return checks.includes("Number");
    return true; // fallback raw expr socket
  }
  if (e.kind === "list") {
    if (e.elts.every((x) => x.kind === "const" && typeof x.value === "number")) return checks.includes("List");
    return true;
  }
  return false;
}

// ---------- text <-> IR helpers for OOP blocks ----------

function splitTopLevel(text: string, sep = ","): string[] {
  const out: string[] = [];
  let depth = 0;
  let quote = "";
  let cur = "";
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quote) {
      cur += ch;
      if (ch === "\\" && i + 1 < text.length) { cur += text[++i]; continue; }
      if (ch === quote) quote = "";
      continue;
    }
    if (ch === '"' || ch === "'") { quote = ch; cur += ch; continue; }
    if ("([{".includes(ch)) depth++;
    else if (")]}".includes(ch)) depth = Math.max(0, depth - 1);
    if (ch === sep && depth === 0) {
      if (cur.trim() !== "") out.push(cur.trim());
      cur = "";
      continue;
    }
    cur += ch;
  }
  if (cur.trim() !== "") out.push(cur.trim());
  return out;
}

function parseSimpleExpr(text: string): Expr {
  const t = text.trim();
  const id = newId("e");
  if (/^-?\d+$/.test(t)) return { id, kind: "const", value: parseInt(t, 10), ctype: "int" };
  if (/^-?\d+\.\d+$/.test(t)) return { id, kind: "const", value: parseFloat(t), ctype: "float" };
  if (t === "True") return { id, kind: "const", value: true, ctype: "bool" };
  if (t === "False") return { id, kind: "const", value: false, ctype: "bool" };
  if (t === "None") return { id, kind: "const", value: null, ctype: "none" };
  if (/^"[^"]*"$/.test(t)) {
    try { return { id, kind: "const", value: JSON.parse(t), ctype: "str" }; } catch { /* fall through */ }
  }
  if (/^'[^']*'$/.test(t)) return { id, kind: "const", value: t.slice(1, -1), ctype: "str" };
  if (/^[\p{L}_][\p{L}\p{N}_]*$/u.test(t)) return { id, kind: "name", name: t };
  return { id, kind: "rawexpr", code: t };
}

function parseParams(text: string): import("../../../../packages/core/src/ir").Param[] {
  const params: import("../../../../packages/core/src/ir").Param[] = [];
  for (const raw of splitTopLevel(text)) {
    if (raw === "/" || raw === "*") continue;
    let token = raw;
    let kind: "normal" | "vararg" | "kwarg" = "normal";
    if (token.startsWith("**")) { kind = "kwarg"; token = token.slice(2); }
    else if (token.startsWith("*")) { kind = "vararg"; token = token.slice(1); }
    // split default at top level '='
    let namePart = token;
    let defaultText = "";
    {
      let depth = 0, quote = "";
      for (let i = 0; i < token.length; i++) {
        const ch = token[i];
        if (quote) { if (ch === quote) quote = ""; continue; }
        if (ch === '"' || ch === "'") { quote = ch; continue; }
        if ("([{".includes(ch)) depth++;
        else if (")]}".includes(ch)) depth--;
        else if (ch === "=" && depth === 0) { namePart = token.slice(0, i); defaultText = token.slice(i + 1); break; }
      }
    }
    let name = namePart.trim();
    let type: string | undefined;
    const colon = name.indexOf(":");
    if (colon >= 0) {
      type = name.slice(colon + 1).trim() || undefined;
      name = name.slice(0, colon).trim();
    }
    if (!name) continue;
    params.push({
      name,
      kind,
      ...(type ? { type } : {}),
      ...(defaultText.trim() ? { default: parseSimpleExpr(defaultText) } : {}),
    });
  }
  return params;
}

function paramsToString(params: import("../../../../packages/core/src/ir").Param[]): string {
  return params
    .map((p) => {
      if (p.kind === "vararg") return `*${p.name}${p.type ? `: ${p.type}` : ""}`;
      if (p.kind === "kwarg") return `**${p.name}${p.type ? `: ${p.type}` : ""}`;
      let s = p.name;
      if (p.type) s += `: ${p.type}`;
      if (p.default) s += `${p.type ? " = " : "="}${generateExpression(p.default)}`;
      return s;
    })
    .join(", ");
}

function parseDecorators(text: string): string[] {
  return splitTopLevel(text, ",")
    .flatMap((x) => splitTopLevel(x, "\n"))
    .map((d) => d.trim().replace(/^@/, ""))
    .filter(Boolean);
}

function parseClassKeywords(text: string): Array<{ name: string | null; value: Expr }> {
  const out: Array<{ name: string | null; value: Expr }> = [];
  for (const raw of splitTopLevel(text, ",")) {
    const part = raw.trim();
    if (!part) continue;
    if (part.startsWith("**")) {
      out.push({ name: null, value: parseSimpleExpr(part.slice(2)) });
      continue;
    }
    let depth = 0;
    let quote = "";
    let eq = -1;
    for (let i = 0; i < part.length; i++) {
      const ch = part[i];
      if (quote) {
        if (ch === "\\" && i + 1 < part.length) { i++; continue; }
        if (ch === quote) quote = "";
        continue;
      }
      if (ch === '"' || ch === "'") { quote = ch; continue; }
      if ("([{".includes(ch)) depth++;
      else if (")]}".includes(ch)) depth--;
      else if (ch === "=" && depth === 0) { eq = i; break; }
    }
    if (eq > 0) {
      const name = part.slice(0, eq).trim();
      out.push({ name: name || null, value: parseSimpleExpr(part.slice(eq + 1)) });
    } else {
      out.push({ name: null, value: parseSimpleExpr(part) });
    }
  }
  return out;
}

function keywordsToString(keywords?: Array<{ name: string | null; value: Expr }>): string {
  return (keywords ?? [])
    .map((k) => (k.name ? `${k.name}=${generateExpression(k.value)}` : `**${generateExpression(k.value)}`))
    .join(", ");
}

function decoratorsToString(decorators?: string[]): string {
  return (decorators ?? []).join(", ");
}

// ---------- IR -> Blockly ----------


function blockWithId(ws: Blockly.WorkspaceSvg, type: string, id?: string): any {
  const usable = id && /^[A-Za-z0-9_-]+$/.test(id) && !ws.getBlockById(id) ? id : undefined;
  return ws.newBlock(type, usable);
}

function initBlock(b: any): void {
  b.initSvg();
  b.render();
}

function attach(ws: Blockly.WorkspaceSvg, parent: any, inputName: string, expr: Expr): any | null {
  const child = exprBlock(ws, expr);
  const conn = parent.getInput(inputName)?.connection;
  if (conn && child?.outputConnection) {
    const ok = conn.connect(child.outputConnection);
    if (ok) return child;
  }
  try { child?.dispose(false); } catch { /* ignore */ }
  return null;
}

function rawExprBlock(ws: Blockly.WorkspaceSvg, expr: Expr): any {
  const b: any = blockWithId(ws, "py_raw_expr", expr.id);
  initBlock(b);
  b.setFieldValue(generateExpression(expr), "CODE");
  return b;
}

function exprBlock(ws: Blockly.WorkspaceSvg, expr: Expr): any {
  const makeSimple = (type: string, fields: Record<string, string>) => {
    const b: any = blockWithId(ws, type, expr.id);
    initBlock(b);
    for (const [k, v] of Object.entries(fields)) b.setFieldValue(v, k);
    return b;
  };

  switch (expr.kind) {
    case "const":
      if (typeof expr.value === "string") return makeSimple("py_text", { TEXT: expr.value });
      if (typeof expr.value === "number") return makeSimple("py_number", { NUM: String(expr.value) });
      if (typeof expr.value === "boolean") return makeSimple("py_bool", { VAL: expr.value ? "TRUE" : "FALSE" });
      return makeSimple("py_raw_expr", { CODE: "None" });
    case "name":
      return makeSimple("py_var", { NAME: expr.name });
    case "rawexpr":
      return makeSimple("py_raw_expr", { CODE: expr.code });
    case "binop": {
      if (expr.op === "+" && (isStringLike(expr.left) || isStringLike(expr.right)) && canFeed(expr.left, "String") && canFeed(expr.right, "String")) {
        const b: any = blockWithId(ws, "py_join", expr.id);
        initBlock(b);
        if (!attach(ws, b, "A", expr.left) || !attach(ws, b, "B", expr.right)) {
          try { b.dispose(false); } catch { /* ignore */ }
          return rawExprBlock(ws, expr);
        }
        return b;
      }
      if (["+", "-", "*", "/", "//", "%", "**"].includes(expr.op) && canFeed(expr.left, "Number") && canFeed(expr.right, "Number")) {
        const b: any = blockWithId(ws, "py_math", expr.id);
        initBlock(b);
        b.setFieldValue(expr.op, "OP");
        if (!attach(ws, b, "A", expr.left) || !attach(ws, b, "B", expr.right)) {
          try { b.dispose(false); } catch { /* ignore */ }
          return rawExprBlock(ws, expr);
        }
        return b;
      }
      return rawExprBlock(ws, expr);
    }
    case "compare": {
      if (expr.ops.length === 1 && ["==", "!=", "<", ">", "<=", ">="].includes(expr.ops[0]) && canFeed(expr.left, ["Number", "String"]) && canFeed(expr.comparators[0], ["Number", "String"])) {
        const b: any = blockWithId(ws, "py_compare", expr.id);
        initBlock(b);
        b.setFieldValue(expr.ops[0], "OP");
        if (!attach(ws, b, "A", expr.left) || !attach(ws, b, "B", expr.comparators[0])) {
          try { b.dispose(false); } catch { /* ignore */ }
          return rawExprBlock(ws, expr);
        }
        return b;
      }
      return rawExprBlock(ws, expr);
    }
    case "boolop": {
      if (expr.values.length === 2 && (expr.op === "and" || expr.op === "or") && canFeed(expr.values[0], "Boolean") && canFeed(expr.values[1], "Boolean")) {
        const b: any = blockWithId(ws, "py_boolop", expr.id);
        initBlock(b);
        b.setFieldValue(expr.op, "OP");
        if (!attach(ws, b, "A", expr.values[0]) || !attach(ws, b, "B", expr.values[1])) {
          try { b.dispose(false); } catch { /* ignore */ }
          return rawExprBlock(ws, expr);
        }
        return b;
      }
      return rawExprBlock(ws, expr);
    }
    case "unaryop": {
      if (expr.op === "not" && canFeed(expr.operand, "Boolean")) {
        const b: any = blockWithId(ws, "py_not", expr.id);
        initBlock(b);
        if (!attach(ws, b, "VALUE", expr.operand)) {
          try { b.dispose(false); } catch { /* ignore */ }
          return rawExprBlock(ws, expr);
        }
        return b;
      }
      return rawExprBlock(ws, expr);
    }
    case "call": {
      if (expr.func.kind === "name" && !(expr.keywords?.length)) {
        const fn = expr.func.name;
        if (fn === "input" && expr.args.length <= 1) {
          const a0 = expr.args[0];
          if (!a0 || (a0.kind === "const" && typeof a0.value === "string")) {
            return makeSimple("py_input", { PROMPT: a0 ? String(a0.value) : "" });
          }
        }
        if (expr.args.length === 1) {
          if (fn === "len" && canFeed(expr.args[0], ["String", "List"])) {
            const b: any = blockWithId(ws, "py_len", expr.id);
            initBlock(b);
            if (!attach(ws, b, "VALUE", expr.args[0])) {
              try { b.dispose(false); } catch { /* ignore */ }
              return rawExprBlock(ws, expr);
            }
            return b;
          }
          if (fn === "str") {
            const b: any = blockWithId(ws, "py_to_str", expr.id);
            initBlock(b);
            if (!attach(ws, b, "VALUE", expr.args[0])) {
              try { b.dispose(false); } catch { /* ignore */ }
              return rawExprBlock(ws, expr);
            }
            return b;
          }
          if (fn === "int" || fn === "float") {
            const b: any = blockWithId(ws, "py_to_num", expr.id);
            initBlock(b);
            b.setFieldValue(fn, "OP");
            if (!attach(ws, b, "VALUE", expr.args[0])) {
              try { b.dispose(false); } catch { /* ignore */ }
              return rawExprBlock(ws, expr);
            }
            return b;
          }
        }
      }
      return rawExprBlock(ws, expr);
    }
    case "joinedstr": {
      const exprParts = expr.parts.filter((p) => "expr" in p) as Array<{ expr: Expr; conversion?: string; format?: string }>;
      if (exprParts.some((p) => p.conversion)) return rawExprBlock(ws, expr);
      if (exprParts.length > 1) return rawExprBlock(ws, expr);
      if (exprParts.length === 0) {
        const text = expr.parts.map((p) => ("text" in p ? p.text : "")).join("");
        return makeSimple("py_text", { TEXT: text });
      }
      let before = "";
      let after = "";
      let seen = false;
      for (const p of expr.parts) {
        if ("expr" in p) { seen = true; continue; }
        if (!seen) before += p.text;
        else after += p.text;
      }
      const b: any = blockWithId(ws, "py_fstring", expr.id);
      initBlock(b);
      b.setFieldValue(before, "BEFORE");
      b.setFieldValue(exprParts[0].format ?? "", "FORMAT");
      b.setFieldValue(after, "AFTER");
      if (!attach(ws, b, "VALUE", exprParts[0].expr)) {
        try { b.dispose(false); } catch { /* ignore */ }
        return rawExprBlock(ws, expr);
      }
      return b;
    }
    case "namedexpr": {
      if (expr.target.kind === "name") {
        const b: any = blockWithId(ws, "py_walrus", expr.id);
        initBlock(b);
        b.setFieldValue(expr.target.name, "NAME");
        if (attach(ws, b, "VALUE", expr.value)) return b;
        try { b.dispose(false); } catch { /* ignore */ }
      }
      return rawExprBlock(ws, expr);
    }
    case "list":
      if (expr.elts.every((e) => e.kind === "const" && typeof e.value === "number")) {
        return makeSimple("py_list", { ITEMS: expr.elts.map((e) => String((e as any).value)).join(", ") });
      }
      return rawExprBlock(ws, expr);
    case "subscript":
      if (canFeed(expr.index, "Number") && canFeed(expr.value, ["List", "String"])) {
        const b: any = blockWithId(ws, "py_list_get", expr.id);
        initBlock(b);
        if (!attach(ws, b, "INDEX", expr.index) || !attach(ws, b, "LIST", expr.value)) {
          try { b.dispose(false); } catch { /* ignore */ }
          return rawExprBlock(ws, expr);
        }
        return b;
      }
      return rawExprBlock(ws, expr);
    case "attribute": {
      const b: any = blockWithId(ws, "py_attr", expr.id);
      initBlock(b);
      b.setFieldValue(expr.attr, "ATTR");
      if (!attach(ws, b, "VALUE", expr.value)) {
        try { b.dispose(false); } catch { /* ignore */ }
        return rawExprBlock(ws, expr);
      }
      return b;
    }
    case "await": {
      const b: any = blockWithId(ws, "py_await", expr.id);
      initBlock(b);
      if (!attach(ws, b, "VALUE", expr.value)) {
        try { b.dispose(false); } catch { /* ignore */ }
        return rawExprBlock(ws, expr);
      }
      return b;
    }
    case "listcomp":
    case "setcomp":
    case "genexp":
    case "dictcomp": {
      if (expr.generators.length === 1) {
        const g = expr.generators[0];
        if (g.target.kind === "name" && !g.isAsync && g.ifs.length <= 1) {
          const typeMap: Record<string, string> = { listcomp: "py_listcomp", setcomp: "py_setcomp", genexp: "py_genexp", dictcomp: "py_dictcomp" };
          const b: any = blockWithId(ws, typeMap[expr.kind], expr.id);
          initBlock(b);
          b.setFieldValue((g.target as any).name, "VAR");
          let ok = true;
          if (expr.kind === "dictcomp") {
            ok = !!attach(ws, b, "KEY", expr.key!) && !!attach(ws, b, "VALUE", expr.elt);
          } else {
            ok = !!attach(ws, b, "ELT", expr.elt);
          }
          ok = ok && !!attach(ws, b, "ITER", g.iter);
          if (ok && g.ifs.length === 1) attach(ws, b, "IF", g.ifs[0]);
          if (ok) return b;
          try { b.dispose(false); } catch { /* ignore */ }
        }
      }
      return rawExprBlock(ws, expr);
    }
    case "call": {
      if (!(expr.keywords?.length) && expr.args.length <= 1) {
        const b: any = blockWithId(ws, "py_call", expr.id);
        initBlock(b);
        if (attach(ws, b, "FUNC", expr.func) && (expr.args.length === 0 || attach(ws, b, "ARG", expr.args[0]))) {
          return b;
        }
        try { b.dispose(false); } catch { /* ignore */ }
      }
      return rawExprBlock(ws, expr);
    }
    default:
      return rawExprBlock(ws, expr);
  }
}

function childrenChain(ws: Blockly.WorkspaceSvg, body: Stmt[]): { first: any | null; last: any | null } {
  let first: any = null;
  let prev: any = null;
  for (const s of body) {
    const child = stmtToBlock(ws, s);
    if (!child) continue;
    if (!first) { first = child; prev = child; }
    else {
      prev.nextConnection?.connect(child.previousConnection);
      prev = child;
    }
  }
  return { first, last: prev };
}

function stmtToBlock(ws: Blockly.WorkspaceSvg, stmt: Stmt): any {
  const make = (type: string, id?: string) => {
    const b: any = blockWithId(ws, type, id);
    initBlock(b);
    return b;
  };
  const rawFromStmt = (s: Stmt) => {
    const b: any = blockWithId(ws, "py_raw", s.id);
    initBlock(b);
    b.setFieldValue(generateStatement(s).replace(/\n/g, " ; "), "CODE");
    return b;
  };

  switch (stmt.kind) {
    case "raw": {
      const b: any = make("py_raw", stmt.id);
      b.setFieldValue(stmt.code.replace(/\r?\n/g, " ; "), "CODE");
      return b;
    }
    case "expr": {
      const v = stmt.value;
      if (v.kind === "call" && v.func.kind === "name" && v.func.name === "print" && v.args.length <= 1 && !(v.keywords?.length)) {
        const b = make("py_print", stmt.id);
        if (v.args.length === 1) attach(ws, b, "VALUE", v.args[0]);
        return b;
      }
      if (
        v.kind === "call" &&
        v.func.kind === "attribute" &&
        v.func.attr === "append" &&
        v.args.length === 1 &&
        !(v.keywords?.length) &&
        canFeed(v.func.value, "List")
      ) {
        const b = make("py_list_append", stmt.id);
        if (!attach(ws, b, "LIST", v.func.value) || !attach(ws, b, "ITEM", v.args[0])) {
          try { b.dispose(false); } catch { /* ignore */ }
          return rawFromStmt(stmt);
        }
        return b;
      }
      if (v.kind === "yield") {
        const b = make("py_yield_stmt", stmt.id);
        if (v.value) attach(ws, b, "VALUE", v.value);
        return b;
      }
      if (v.kind === "yieldfrom") {
        const b = make("py_yield_from", stmt.id);
        attach(ws, b, "VALUE", v.value);
        return b;
      }
      {
        const b = make("py_exprstmt", stmt.id);
        if (attach(ws, b, "VALUE", v)) return b;
        try { b.dispose(false); } catch { /* ignore */ }
      }
      return rawFromStmt(stmt);
    }
    case "assign": {
      if (stmt.targets.length === 1 && stmt.type) {
        const b = make("py_field", stmt.id);
        if (stmt.targets[0].kind === "name") {
          b.setFieldValue(stmt.targets[0].name, "NAME");
          b.setFieldValue(stmt.type || "str", "TYPE");
          if (stmt.value) attach(ws, b, "VALUE", stmt.value);
          return b;
        }
        return rawFromStmt(stmt);
      }
      if (stmt.targets.length === 1 && stmt.targets[0].kind === "attribute") {
        const t = stmt.targets[0];
        if (stmt.value) {
          const b = make("py_set_attr", stmt.id);
          b.setFieldValue(t.attr, "ATTR");
          if (attach(ws, b, "OBJ", t.value) && attach(ws, b, "VALUE", stmt.value)) return b;
          try { b.dispose(false); } catch { /* ignore */ }
        }
        return rawFromStmt(stmt);
      }
      if (stmt.targets.length === 1 && stmt.targets[0].kind === "name") {
        const b = make("py_assign", stmt.id);
        b.setFieldValue((stmt.targets[0] as any).name, "NAME");
        if (stmt.value) attach(ws, b, "VALUE", stmt.value);
        return b;
      }
      return rawFromStmt(stmt);
    }
    case "augassign": {
      if (stmt.target.kind === "name" && ["+", "-", "*", "/", "//", "%", "**"].includes(stmt.op)) {
        const b = make("py_augassign", stmt.id);
        b.setFieldValue(stmt.target.name, "VAR");
        b.setFieldValue(stmt.op + "=", "OP");
        attach(ws, b, "VALUE", stmt.value);
        return b;
      }
      return rawFromStmt(stmt);
    }
    case "if": {
      const hasElse = !!(stmt.orelse && stmt.orelse.length);
      const b = make(hasElse ? "py_ifelse" : "py_if", stmt.id);
      attach(ws, b, "COND", stmt.test);
      const body = childrenChain(ws, stmt.body);
      body.first?.previousConnection && b.getInput("DO")?.connection?.connect(body.first.previousConnection);
      if (hasElse) {
        const elseBody = childrenChain(ws, stmt.orelse!);
        elseBody.first?.previousConnection && b.getInput("ELSE")?.connection?.connect(elseBody.first.previousConnection);
      }
      return b;
    }
    case "for": {
      if (stmt.target.kind === "name" && !stmt.orelse?.length) {
        const b = make(stmt.isAsync ? "py_async_for" : "py_for", stmt.id);
        b.setFieldValue(stmt.target.name, "VAR");
        attach(ws, b, "LIST", stmt.iter);
        const body = childrenChain(ws, stmt.body);
        body.first?.previousConnection && b.getInput("DO")?.connection?.connect(body.first.previousConnection);
        return b;
      }
      return rawFromStmt(stmt);
    }
    case "with": {
      if (!stmt.isAsync && stmt.items.length === 1 && (!stmt.items[0].target || stmt.items[0].target!.kind === "name")) {
        const b = make("py_with", stmt.id);
        if (!attach(ws, b, "CONTEXT", stmt.items[0].context)) {
          try { b.dispose(false); } catch { /* ignore */ }
          return rawFromStmt(stmt);
        }
        b.setFieldValue(stmt.items[0].target?.kind === "name" ? stmt.items[0].target.name : "", "ASNAME");
        const body = childrenChain(ws, stmt.body);
        body.first?.previousConnection && b.getInput("DO")?.connection?.connect(body.first.previousConnection);
        return b;
      }
      return rawFromStmt(stmt);
    }
    case "while": {
      if (!stmt.orelse?.length) {
        const b = make("py_while", stmt.id);
        attach(ws, b, "COND", stmt.test);
        const body = childrenChain(ws, stmt.body);
        body.first?.previousConnection && b.getInput("DO")?.connection?.connect(body.first.previousConnection);
        return b;
      }
      return rawFromStmt(stmt);
    }
    case "return": {
      const b = make("py_return", stmt.id);
      if (stmt.value) attach(ws, b, "VALUE", stmt.value);
      return b;
    }
    case "assert": {
      const b = make("py_assert", stmt.id);
      if (!attach(ws, b, "TEST", stmt.test)) {
        try { b.dispose(false); } catch { /* ignore */ }
        return rawFromStmt(stmt);
      }
      if (stmt.msg) attach(ws, b, "MSG", stmt.msg);
      return b;
    }
    case "break":
      return make("py_break", stmt.id);
    case "continue":
      return make("py_continue", stmt.id);
    case "functiondef": {
      if (!stmt.doc && !(stmt.decorators ?? []).some((d) => d.includes("\n"))) {
        if (stmt.isAsync && !(stmt.decorators?.length)) {
          const b = make("py_async_method", stmt.id);
          b.setFieldValue(stmt.name, "NAME");
          b.setFieldValue(paramsToString(stmt.params), "PARAMS");
          b.setFieldValue(stmt.returns ?? "", "RETURNS");
          const body = childrenChain(ws, stmt.body);
          if (body.first?.previousConnection) b.getInput("DO")?.connection?.connect(body.first.previousConnection);
          return b;
        }
        if (!stmt.isAsync && stmt.name.startsWith("test_") && stmt.params.length === 0 && !(stmt.decorators?.length)) {
          const b = make("py_test", stmt.id);
          b.setFieldValue(stmt.name.slice(5) || "case", "NAME");
          const body = childrenChain(ws, stmt.body);
          if (body.first?.previousConnection) b.getInput("DO")?.connection?.connect(body.first.previousConnection);
          return b;
        }
        if (!stmt.isAsync) {
          const b = make("py_method", stmt.id);
          b.setFieldValue(stmt.name, "NAME");
          b.setFieldValue(paramsToString(stmt.params), "PARAMS");
          b.setFieldValue(stmt.returns ?? "", "RETURNS");
          b.setFieldValue(decoratorsToString(stmt.decorators), "DECORATOR");
          const body = childrenChain(ws, stmt.body);
          if (body.first?.previousConnection) b.getInput("DO")?.connection?.connect(body.first.previousConnection);
          return b;
        }
      }
      return rawFromStmt(stmt);
    }
    case "classdef": {
      const decs = (stmt.decorators ?? []).map((d) => d.trim().replace(/^@/, ""));
      const bases = (stmt.bases ?? []).map((x) => x.trim()).filter(Boolean);
      if (!stmt.doc) {
        if (decs.length === 1 && (decs[0] === "dataclass" || decs[0].startsWith("dataclass(")) && bases.length === 0 && !(stmt.keywords?.length)) {
          const b = make("py_dataclass", stmt.id);
          const options = decs[0].slice("dataclass".length).trim();
          b.setFieldValue(options, "OPTIONS");
          b.setFieldValue(stmt.name, "NAME");
          const body = childrenChain(ws, stmt.body);
          if (body.first?.previousConnection) b.getInput("DO")?.connection?.connect(body.first.previousConnection);
          return b;
        }
        if (decs.length === 0 && bases.length === 1 && bases[0] === "Enum" && !(stmt.keywords?.length)) {
          const b = make("py_enum", stmt.id);
          b.setFieldValue(stmt.name, "NAME");
          const body = childrenChain(ws, stmt.body);
          if (body.first?.previousConnection) b.getInput("DO")?.connection?.connect(body.first.previousConnection);
          return b;
        }
        if (decs.length === 0) {
          const b = make("py_class", stmt.id);
          b.setFieldValue(stmt.name, "NAME");
          b.setFieldValue(bases.join(", "), "BASES");
          b.setFieldValue(keywordsToString(stmt.keywords), "KEYWORDS");
          const body = childrenChain(ws, stmt.body);
          if (body.first?.previousConnection) b.getInput("DO")?.connection?.connect(body.first.previousConnection);
          return b;
        }
      }
      return rawFromStmt(stmt);
    }
    case "import": {
      if (stmt.names.length === 1 && !stmt.names[0].alias) {
        const b = make("py_import", stmt.id);
        b.setFieldValue(stmt.names[0].module, "MODULE");
        return b;
      }
      return rawFromStmt(stmt);
    }
    case "fromimport": {
      if (!(stmt.level ?? 0) && stmt.names.every((n) => !n.alias) && stmt.module && !stmt.module.includes("*")) {
        const b = make("py_from_import", stmt.id);
        b.setFieldValue(stmt.module, "MODULE");
        b.setFieldValue(stmt.names.map((n) => n.name).join(", "), "NAMES");
        return b;
      }
      return rawFromStmt(stmt);
    }
    default:
      return rawFromStmt(stmt);
  }
}

export function loadFileIntoWorkspace(ws: Blockly.WorkspaceSvg, file: FileNode): void {
  Blockly.Events.disable();
  try {
    ws.clear();
    let prev: any = null;
    let y = 28;
    for (const stmt of file.body) {
      const block = stmtToBlock(ws, stmt);
      if (!block) continue;
      if (prev && prev.nextConnection && block.previousConnection) {
        prev.nextConnection.connect(block.previousConnection);
      } else {
        block.moveBy(28, y);
        y += 120;
      }
      prev = block;
    }
  } finally {
    Blockly.Events.enable();
    ws.clearUndo();
  }
}

// ---------- Blockly -> IR ----------

function exprFromBlock(block: Blockly.Block | null): Expr | null {
  if (!block) return null;
  const b: any = block;
  const id = b.id as string;
  const inputExpr = (name: string): Expr | null => exprFromBlock(b.getInputTargetBlock(name));
  switch (b.type) {
    case "py_text":
      return { id, kind: "const", value: String(b.getFieldValue("TEXT") ?? ""), ctype: "str" };
    case "py_number": {
      const raw = String(b.getFieldValue("NUM") ?? "0");
      const n = Number(raw);
      return { id, kind: "const", value: Number.isFinite(n) ? n : 0, ctype: raw.includes(".") ? "float" : "int" };
    }
    case "py_bool":
      return { id, kind: "const", value: b.getFieldValue("VAL") === "TRUE", ctype: "bool" };
    case "py_var":
      return { id, kind: "name", name: String(b.getFieldValue("NAME") || "x") };
    case "py_raw_expr":
      return { id, kind: "rawexpr", code: String(b.getFieldValue("CODE") || "None") };
    case "py_list": {
      const raw = String(b.getFieldValue("ITEMS") ?? "");
      const nums = raw.split(",").map((s) => s.trim()).filter(Boolean).map((s) => Number(s)).filter((n) => Number.isFinite(n));
      return {
        id,
        kind: "list",
        elts: nums.map((n) => ({ id: newId("e"), kind: "const", value: n, ctype: Number.isInteger(n) ? "int" : "float" }) as Expr),
      };
    }
    case "py_math": {
      const op = String(b.getFieldValue("OP") || "+") as any;
      const zero = () => ({ id: newId("e"), kind: "const", value: 0, ctype: "int" }) as Expr;
      return { id, kind: "binop", op, left: inputExpr("A") ?? zero(), right: inputExpr("B") ?? zero() };
    }
    case "py_compare": {
      const op = String(b.getFieldValue("OP") || "==") as any;
      const zero = () => ({ id: newId("e"), kind: "const", value: 0, ctype: "int" }) as Expr;
      return { id, kind: "compare", left: inputExpr("A") ?? zero(), ops: [op], comparators: [inputExpr("B") ?? zero()] };
    }
    case "py_input": {
      const prompt = String(b.getFieldValue("PROMPT") ?? "");
      return {
        id: newId("e"),
        kind: "call",
        func: { id: newId("e"), kind: "name", name: "input" },
        args: prompt ? [{ id: newId("e"), kind: "const", value: prompt, ctype: "str" }] : [],
      };
    }
    case "py_walrus": {
      const name = String(b.getFieldValue("NAME") || "n");
      const value = inputExpr("VALUE") ?? ({ id: newId("e"), kind: "const", value: null, ctype: "none" } as Expr);
      return { id, kind: "namedexpr", target: { id: newId("e"), kind: "name", name }, value };
    }
    case "py_fstring": {
      const before = String(b.getFieldValue("BEFORE") ?? "");
      const after = String(b.getFieldValue("AFTER") ?? "");
      const format = String(b.getFieldValue("FORMAT") ?? "").trim();
      const value = inputExpr("VALUE");
      const parts: Array<{ text: string } | { expr: Expr; format?: string }> = [];
      if (before) parts.push({ text: before });
      if (value) parts.push({ expr: value, ...(format ? { format } : {}) });
      if (after) parts.push({ text: after });
      if (parts.length === 0) return { id, kind: "const", value: "", ctype: "str" };
      return { id, kind: "joinedstr", parts };
    }
    case "py_join": {
      const empty = () => ({ id: newId("e"), kind: "const", value: "", ctype: "str" }) as Expr;
      return { id, kind: "binop", op: "+", left: inputExpr("A") ?? empty(), right: inputExpr("B") ?? empty() };
    }
    case "py_len": {
      const arg = inputExpr("VALUE") ?? ({ id: newId("e"), kind: "const", value: "", ctype: "str" } as Expr);
      return { id, kind: "call", func: { id: newId("e"), kind: "name", name: "len" }, args: [arg] };
    }
    case "py_to_str": {
      const arg = inputExpr("VALUE") ?? ({ id: newId("e"), kind: "const", value: "", ctype: "str" } as Expr);
      return { id, kind: "call", func: { id: newId("e"), kind: "name", name: "str" }, args: [arg] };
    }
    case "py_to_num": {
      const fn = String(b.getFieldValue("OP") || "int");
      const arg = inputExpr("VALUE") ?? ({ id: newId("e"), kind: "const", value: 0, ctype: "int" } as Expr);
      return { id, kind: "call", func: { id: newId("e"), kind: "name", name: fn === "float" ? "float" : "int" }, args: [arg] };
    }
    case "py_not": {
      const arg = inputExpr("VALUE") ?? ({ id: newId("e"), kind: "const", value: false, ctype: "bool" } as Expr);
      return { id, kind: "unaryop", op: "not", operand: arg };
    }
    case "py_boolop": {
      const op = String(b.getFieldValue("OP") || "and") as "and" | "or";
      const f = () => ({ id: newId("e"), kind: "const", value: false, ctype: "bool" }) as Expr;
      return { id, kind: "boolop", op, values: [inputExpr("A") ?? f(), inputExpr("B") ?? f()] };
    }
    case "py_list_get": {
      const index = inputExpr("INDEX") ?? ({ id: newId("e"), kind: "const", value: 0, ctype: "int" } as Expr);
      const list = inputExpr("LIST") ?? ({ id: newId("e"), kind: "list", elts: [] } as Expr);
      return { id, kind: "subscript", value: list, index };
    }
    case "py_attr": {
      const obj = inputExpr("VALUE") ?? ({ id: newId("e"), kind: "name", name: "self" } as Expr);
      return { id, kind: "attribute", value: obj, attr: String(b.getFieldValue("ATTR") || "value") };
    }
    case "py_call": {
      const fn = inputExpr("FUNC") ?? ({ id: newId("e"), kind: "name", name: "func" } as Expr);
      const arg = inputExpr("ARG");
      return { id, kind: "call", func: fn, args: arg ? [arg] : [] };
    }
    case "py_await": {
      const val = inputExpr("VALUE") ?? ({ id: newId("e"), kind: "const", value: null, ctype: "none" } as Expr);
      return { id, kind: "await", value: val };
    }
    case "py_listcomp":
    case "py_setcomp":
    case "py_genexp": {
      const varName = String(b.getFieldValue("VAR") || "n");
      const emptyList = () => ({ id: newId("e"), kind: "list", elts: [] } as Expr);
      const zero = () => ({ id: newId("e"), kind: "const", value: 0, ctype: "int" } as Expr);
      const elt = inputExpr("ELT") ?? zero();
      const iter = inputExpr("ITER") ?? emptyList();
      const cond = inputExpr("IF");
      const kind = b.type === "py_listcomp" ? "listcomp" : b.type === "py_setcomp" ? "setcomp" : "genexp";
      return {
        id,
        kind,
        elt,
        generators: [{ target: { id: newId("e"), kind: "name", name: varName }, iter, ifs: cond ? [cond] : [] }],
      };
    }
    case "py_dictcomp": {
      const varName = String(b.getFieldValue("VAR") || "n");
      const emptyList = () => ({ id: newId("e"), kind: "list", elts: [] } as Expr);
      const zero = () => ({ id: newId("e"), kind: "const", value: 0, ctype: "int" } as Expr);
      const key = inputExpr("KEY") ?? zero();
      const value = inputExpr("VALUE") ?? zero();
      const iter = inputExpr("ITER") ?? emptyList();
      const cond = inputExpr("IF");
      return {
        id,
        kind: "dictcomp",
        key,
        elt: value,
        generators: [{ target: { id: newId("e"), kind: "name", name: varName }, iter, ifs: cond ? [cond] : [] }],
      };
    }
    default:
      return { id, kind: "rawexpr", code: "None" };
  }
}

function bodyFromChain(first: Blockly.Block | null): Stmt[] {
  const out: Stmt[] = [];
  let cur = first;
  let guard = 0;
  while (cur && guard++ < 5000) {
    const s = stmtFromBlock(cur);
    if (s) out.push(s);
    cur = cur.getNextBlock();
  }
  return out;
}

function bodyFromInput(block: any, inputName: string): Stmt[] {
  return bodyFromChain(block.getInputTargetBlock(inputName));
}

function stmtFromBlock(block: Blockly.Block): Stmt | null {
  const b: any = block;
  const id = b.id as string;
  const inputExpr = (name: string) => exprFromBlock(b.getInputTargetBlock(name));
  switch (b.type) {
    case "py_print": {
      const arg = inputExpr("VALUE");
      const args = arg ? [arg] : [];
      return {
        id,
        kind: "expr",
        value: { id: newId("e"), kind: "call", func: { id: newId("e"), kind: "name", name: "print" }, args },
      };
    }
    case "py_assign": {
      const name = String(b.getFieldValue("NAME") || "x");
      const value = inputExpr("VALUE") ?? ({ id: newId("e"), kind: "const", value: null, ctype: "none" } as Expr);
      return { id, kind: "assign", targets: [{ id: newId("e"), kind: "name", name }], value };
    }
    case "py_augassign": {
      const rawVar = String(b.getFieldValue("VAR") || "x");
      const opRaw = String(b.getFieldValue("OP") || "+=");
      const op = opRaw.replace(/=$/, "") as any;
      const value = inputExpr("VALUE") ?? ({ id: newId("e"), kind: "const", value: 0, ctype: "int" } as Expr);
      return { id, kind: "augassign", target: { id: newId("e"), kind: "name", name: rawVar }, op, value };
    }
    case "py_list_append": {
      const item = inputExpr("ITEM") ?? ({ id: newId("e"), kind: "const", value: null, ctype: "none" } as Expr);
      const list = inputExpr("LIST") ?? ({ id: newId("e"), kind: "list", elts: [] } as Expr);
      return {
        id,
        kind: "expr",
        value: {
          id: newId("e"),
          kind: "call",
          func: { id: newId("e"), kind: "attribute", value: list, attr: "append" },
          args: [item],
        },
      };
    }
    case "py_if": {
      const test = inputExpr("COND") ?? ({ id: newId("e"), kind: "const", value: false, ctype: "bool" } as Expr);
      const body = bodyFromInput(b, "DO");
      return { id, kind: "if", test, body: body.length ? body : [{ id: newId("s"), kind: "pass" }] };
    }
    case "py_ifelse": {
      const test = inputExpr("COND") ?? ({ id: newId("e"), kind: "const", value: false, ctype: "bool" } as Expr);
      const body = bodyFromInput(b, "DO");
      const elseBody = bodyFromInput(b, "ELSE");
      return {
        id,
        kind: "if",
        test,
        body: body.length ? body : [{ id: newId("s"), kind: "pass" }],
        orelse: elseBody.length ? elseBody : undefined,
      };
    }
    case "py_for": {
      const varName = String(b.getFieldValue("VAR") || "item");
      const iter = inputExpr("LIST") ?? ({ id: newId("e"), kind: "list", elts: [] } as Expr);
      const body = bodyFromInput(b, "DO");
      return {
        id,
        kind: "for",
        target: { id: newId("e"), kind: "name", name: varName },
        iter,
        body: body.length ? body : [{ id: newId("s"), kind: "pass" }],
      };
    }
    case "py_while": {
      const test = inputExpr("COND") ?? ({ id: newId("e"), kind: "const", value: false, ctype: "bool" } as Expr);
      const body = bodyFromInput(b, "DO");
      return { id, kind: "while", test, body: body.length ? body : [{ id: newId("s"), kind: "pass" }] };
    }
    case "py_return": {
      const value = inputExpr("VALUE");
      return value ? { id, kind: "return", value } : { id, kind: "return" };
    }
    case "py_break":
      return { id, kind: "break" };
    case "py_continue":
      return { id, kind: "continue" };
    case "py_class": {
      const name = String(b.getFieldValue("NAME") || "MyClass");
      const bases = splitTopLevel(String(b.getFieldValue("BASES") ?? ""), ",").filter(Boolean);
      const keywords = parseClassKeywords(String(b.getFieldValue("KEYWORDS") ?? ""));
      const body = bodyFromInput(b, "DO");
      return { id, kind: "classdef", name, bases, ...(keywords.length ? { keywords } : {}), body: body.length ? body : [{ id: newId("s"), kind: "pass" }] };
    }
    case "py_dataclass": {
      const name = String(b.getFieldValue("NAME") || "Point");
      const options = String(b.getFieldValue("OPTIONS") ?? "").trim();
      const dec = options ? `dataclass${options.startsWith("(") ? options : `(${options})`}` : "dataclass";
      const body = bodyFromInput(b, "DO");
      return { id, kind: "classdef", name, bases: [], decorators: [dec], body: body.length ? body : [{ id: newId("s"), kind: "pass" }] };
    }
    case "py_enum": {
      const name = String(b.getFieldValue("NAME") || "Color");
      const body = bodyFromInput(b, "DO");
      return { id, kind: "classdef", name, bases: ["Enum"], body: body.length ? body : [{ id: newId("s"), kind: "pass" }] };
    }
    case "py_method": {
      const name = String(b.getFieldValue("NAME") || "method");
      const params = parseParams(String(b.getFieldValue("PARAMS") ?? ""));
      const returns = String(b.getFieldValue("RETURNS") ?? "").trim();
      const decorators = parseDecorators(String(b.getFieldValue("DECORATOR") ?? ""));
      const body = bodyFromInput(b, "DO");
      return {
        id,
        kind: "functiondef",
        name,
        params,
        ...(returns ? { returns } : {}),
        ...(decorators.length ? { decorators } : {}),
        body: body.length ? body : [{ id: newId("s"), kind: "pass" }],
      };
    }
    case "py_field": {
      const name = String(b.getFieldValue("NAME") || "x");
      const type = String(b.getFieldValue("TYPE") || "str").trim() || "str";
      const value = inputExpr("VALUE");
      return {
        id,
        kind: "assign",
        targets: [{ id: newId("e"), kind: "name", name }],
        type,
        ...(value ? { value } : {}),
      };
    }
    case "py_set_attr": {
      const attr = String(b.getFieldValue("ATTR") || "name");
      const obj = inputExpr("OBJ") ?? ({ id: newId("e"), kind: "name", name: "self" } as Expr);
      const value = inputExpr("VALUE") ?? ({ id: newId("e"), kind: "const", value: null, ctype: "none" } as Expr);
      return {
        id,
        kind: "assign",
        targets: [{ id: newId("e"), kind: "attribute", value: obj, attr }],
        value,
      };
    }
    case "py_exprstmt": {
      const value = inputExpr("VALUE");
      if (!value) return { id, kind: "pass" };
      return { id, kind: "expr", value };
    }
    case "py_async_method": {
      const name = String(b.getFieldValue("NAME") || "main");
      const params = parseParams(String(b.getFieldValue("PARAMS") ?? ""));
      const returns = String(b.getFieldValue("RETURNS") ?? "").trim();
      const body = bodyFromInput(b, "DO");
      return {
        id,
        kind: "functiondef",
        name,
        params,
        ...(returns ? { returns } : {}),
        isAsync: true,
        body: body.length ? body : [{ id: newId("s"), kind: "pass" }],
      };
    }
    case "py_async_for": {
      const varName = String(b.getFieldValue("VAR") || "item");
      const iter = inputExpr("LIST") ?? ({ id: newId("e"), kind: "list", elts: [] } as Expr);
      const body = bodyFromInput(b, "DO");
      return {
        id,
        kind: "for",
        isAsync: true,
        target: { id: newId("e"), kind: "name", name: varName },
        iter,
        body: body.length ? body : [{ id: newId("s"), kind: "pass" }],
      };
    }
    case "py_yield_stmt": {
      const value = inputExpr("VALUE");
      return { id, kind: "expr", value: { id: newId("e"), kind: "yield", ...(value ? { value } : {}) } };
    }
    case "py_yield_from": {
      const value = inputExpr("VALUE") ?? ({ id: newId("e"), kind: "list", elts: [] } as Expr);
      return { id, kind: "expr", value: { id: newId("e"), kind: "yieldfrom", value } };
    }
    case "py_with": {
      const context = inputExpr("CONTEXT") ?? ({ id: newId("e"), kind: "const", value: null, ctype: "none" } as Expr);
      const asName = String(b.getFieldValue("ASNAME") ?? "").trim();
      const body = bodyFromInput(b, "DO");
      return {
        id,
        kind: "with",
        items: [{ context, ...(asName ? { target: { id: newId("e"), kind: "name", name: asName } as Expr } : {}) }],
        body: body.length ? body : [{ id: newId("s"), kind: "pass" }],
      };
    }
    case "py_assert": {
      const test = inputExpr("TEST") ?? ({ id: newId("e"), kind: "const", value: true, ctype: "bool" } as Expr);
      const msg = inputExpr("MSG");
      return { id, kind: "assert", test, ...(msg ? { msg } : {}) };
    }
    case "py_test": {
      const rawName = String(b.getFieldValue("NAME") || "case").trim() || "case";
      const name = rawName.startsWith("test_") ? rawName : "test_" + rawName;
      const body = bodyFromInput(b, "DO");
      return { id, kind: "functiondef", name, params: [], body: body.length ? body : [{ id: newId("s"), kind: "pass" }] };
    }
    case "py_raw": {
      const code = String(b.getFieldValue("CODE") ?? "").replace(/ ; /g, "\n").trim();
      if (!code) return { id, kind: "pass" };
      return { id, kind: "raw", code };
    }
    case "py_import": {
      const module = String(b.getFieldValue("MODULE") ?? "").trim();
      if (!module) return { id, kind: "pass" };
      return { id, kind: "import", names: [{ module }] };
    }
    case "py_from_import": {
      const module = String(b.getFieldValue("MODULE") ?? "").trim();
      const names = String(b.getFieldValue("NAMES") ?? "")
        .split(",")
        .map((x) => x.trim())
        .filter(Boolean)
        .map((x) => {
          const parts = x.split(/\s+as\s+/);
          return { name: parts[0], alias: parts[1] };
        });
      if (!module || names.length === 0) return { id, kind: "pass" };
      return { id, kind: "fromimport", module, names };
    }
    default: {
      const text = (b.toString?.() ?? "").slice(0, 200);
      return { id, kind: "raw", code: `# unsupported block: ${b.type} ${text}` };
    }
  }
}

/** Reads top-level blocks in visual order and converts them to IR statements. */
export function workspaceToStatements(ws: Blockly.WorkspaceSvg): Stmt[] {
  const tops = ws.getTopBlocks(true);
  const stmts: Stmt[] = [];
  for (const top of tops) {
    if (!(top as any).previousConnection && !(top as any).nextConnection) continue;
    if ((top as any).outputConnection) continue;
    stmts.push(...bodyFromChain(top));
  }
  return stmts;
}

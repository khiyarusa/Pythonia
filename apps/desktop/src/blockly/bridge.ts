import * as Blockly from "blockly/core";
import { generateExpression, generateStatement } from "../../../../packages/core/src/codegen-exports";
import { newId, type Expr, type FileNode, type Stmt } from "../../../../packages/core/src/ir";

// ---------- IR -> Blockly ----------

function blockWithId(ws: Blockly.WorkspaceSvg, type: string, id?: string): any {
  const usable = id && /^[A-Za-z0-9_-]+$/.test(id) && !ws.getBlockById(id) ? id : undefined;
  return ws.newBlock(type, usable);
}

function connectValue(parent: any, inputName: string, child: any | null) {
  if (!child) return;
  const conn = parent.getInput(inputName)?.connection;
  if (conn && child.outputConnection) conn.connect(child.outputConnection);
}

function exprBlock(ws: Blockly.WorkspaceSvg, expr: Expr, parent: any | null, inputName?: string): any {
  let block: any;
  const place = () => {
    if (block) {
      if (parent && inputName) connectValue(parent, inputName, block);
    }
  };
  const simple = (type: string, fields: Record<string, string>) => {
    block = blockWithId(ws, type, expr.id);
    for (const [k, v] of Object.entries(fields)) block.setFieldValue(v, k);
    (block as any).initSvg();
    (block as any).render();
  };

  switch (expr.kind) {
    case "const":
      if (typeof expr.value === "string") {
        simple("py_text", { TEXT: expr.value });
      } else if (typeof expr.value === "number") {
        simple("py_number", { NUM: String(expr.value) });
      } else if (typeof expr.value === "boolean") {
        simple("py_bool", { VAL: expr.value ? "TRUE" : "FALSE" });
      } else {
        simple("py_raw_expr", { CODE: "None" });
      }
      break;
    case "name":
      simple("py_var", { NAME: expr.name });
      break;
    case "binop":
      if (["+", "-", "*", "/", "//", "%", "**"].includes(expr.op)) {
        block = blockWithId(ws, "py_math", expr.id);
        block.setFieldValue(expr.op, "OP");
        (block as any).initSvg();
        (block as any).render();
        const left = exprBlock(ws, expr.left, block, "A");
        const right = exprBlock(ws, expr.right, block, "B");
        if (!left || !right) {
          // If either operand can't be represented as a typed number block,
          // fall back to a raw expression block so nothing is lost.
          block.dispose(false);
          simple("py_raw_expr", { CODE: generateExpression(expr) });
        }
      } else {
        simple("py_raw_expr", { CODE: generateExpression(expr) });
      }
      break;
    case "compare":
      if (expr.ops.length === 1 && ["==", "!=", "<", ">", "<=", ">="].includes(expr.ops[0])) {
        block = blockWithId(ws, "py_compare", expr.id);
        block.setFieldValue(expr.ops[0], "OP");
        (block as any).initSvg();
        (block as any).render();
        exprBlock(ws, expr.left, block, "A");
        exprBlock(ws, expr.comparators[0], block, "B");
      } else {
        simple("py_raw_expr", { CODE: generateExpression(expr) });
      }
      break;
    case "call":
      if (expr.func.kind === "name" && expr.func.name === "input" && expr.args.length <= 1 && !(expr.keywords?.length)) {
        const prompt = expr.args[0]?.kind === "const" && typeof expr.args[0].value === "string" ? expr.args[0].value : "";
        if (prompt !== "" || expr.args.length === 0) {
          simple("py_input", { PROMPT: prompt });
          break;
        }
      }
      simple("py_raw_expr", { CODE: generateExpression(expr) });
      break;
    case "list":
      if (expr.elts.every((e) => e.kind === "const" && typeof e.value === "number")) {
        const items = expr.elts.map((e) => String((e as any).value)).join(", ");
        simple("py_list", { ITEMS: items });
      } else {
        simple("py_raw_expr", { CODE: generateExpression(expr) });
      }
      break;
    default:
      simple("py_raw_expr", { CODE: generateExpression(expr) });
  }
  place();
  return block;
}

function stmtToBlock(ws: Blockly.WorkspaceSvg, stmt: Stmt): any {
  const make = (type: string, id?: string) => {
    const b: any = blockWithId(ws, type, id);
    b.initSvg();
    b.render();
    return b;
  };
  const rawFromStmt = (s: Stmt) => {
    const b: any = blockWithId(ws, "py_raw", s.id);
    b.initSvg();
    b.setFieldValue(generateStatement(s).replace(/\n/g, " ; "), "CODE");
    b.render();
    return b;
  };

  switch (stmt.kind) {
    case "raw": {
      const b: any = blockWithId(ws, "py_raw", stmt.id);
      b.initSvg();
      b.setFieldValue(stmt.code.replace(/\r?\n/g, " ; "), "CODE");
      b.render();
      return b;
    }
    case "expr": {
      const v = stmt.value;
      if (v.kind === "call" && v.func.kind === "name" && v.func.name === "print" && v.args.length <= 1 && !(v.keywords?.length)) {
        const b = make("py_print", stmt.id);
        if (v.args.length === 1) exprBlock(ws, v.args[0], b, "VALUE");
        return b;
      }
      return rawFromStmt(stmt);
    }
    case "assign": {
      if (stmt.targets.length === 1 && stmt.targets[0].kind === "name" && !stmt.type) {
        const b = make("py_assign", stmt.id);
        b.setFieldValue((stmt.targets[0] as any).name, "NAME");
        exprBlock(ws, stmt.value, b, "VALUE");
        return b;
      }
      return rawFromStmt(stmt);
    }
    case "if": {
      if (!stmt.orelse || stmt.orelse.length === 0) {
        const b = make("py_if", stmt.id);
        exprBlock(ws, stmt.test, b, "COND");
        const doConn = b.getInput("DO")?.connection;
        let prev: any = null;
        for (const s of stmt.body) {
          const child = stmtToBlock(ws, s);
          if (!child) continue;
          if (!prev) doConn?.connect(child.previousConnection);
          else prev.nextConnection?.connect(child.previousConnection);
          prev = child;
        }
        return b;
      }
      return rawFromStmt(stmt);
    }
    case "for": {
      if (stmt.target.kind === "name" && !stmt.orelse?.length && !stmt.isAsync) {
        const b = make("py_for", stmt.id);
        b.setFieldValue(stmt.target.name, "VAR");
        exprBlock(ws, stmt.iter, b, "LIST");
        const doConn = b.getInput("DO")?.connection;
        let prev: any = null;
        for (const s of stmt.body) {
          const child = stmtToBlock(ws, s);
          if (!child) continue;
          if (!prev) doConn?.connect(child.previousConnection);
          else prev.nextConnection?.connect(child.previousConnection);
          prev = child;
        }
        return b;
      }
      return rawFromStmt(stmt);
    }
    case "while": {
      if (!stmt.orelse?.length) {
        const b = make("py_while", stmt.id);
        exprBlock(ws, stmt.test, b, "COND");
        const doConn = b.getInput("DO")?.connection;
        let prev: any = null;
        for (const s of stmt.body) {
          const child = stmtToBlock(ws, s);
          if (!child) continue;
          if (!prev) doConn?.connect(child.previousConnection);
          else prev.nextConnection?.connect(child.previousConnection);
          prev = child;
        }
        return b;
      }
      return rawFromStmt(stmt);
    }
    case "return": {
      const b = make("py_return", stmt.id);
      if (stmt.value) exprBlock(ws, stmt.value, b, "VALUE");
      return b;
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
      const call: Expr = {
        id: newId("e"),
        kind: "call",
        func: { id: newId("e"), kind: "name", name: "input" },
        args: prompt ? [{ id: newId("e"), kind: "const", value: prompt, ctype: "str" }] : [],
      };
      return call;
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
  const first = block.getInputTargetBlock(inputName);
  return bodyFromChain(first);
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
    case "py_if": {
      const test = inputExpr("COND") ?? ({ id: newId("e"), kind: "const", value: false, ctype: "bool" } as Expr);
      const body = bodyFromInput(b, "DO");
      return { id, kind: "if", test, body: body.length ? body : [{ id: newId("s"), kind: "pass" }] };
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
      // Never silently drop user work: unknown statement blocks are preserved as raw code.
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
    if (!(top as any).previousConnection && !(top as any).nextConnection) continue; // orphan value block
    if ((top as any).outputConnection) continue;
    stmts.push(...bodyFromChain(top));
  }
  return stmts;
}

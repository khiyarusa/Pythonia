// Plain-language screen-reader narration for IR statements and expressions.
// EN/FA text is generated from the real block tree so blind and low-vision
// learners hear what each block does, not just its code.

import type { Expr, Stmt } from "./ir";

type Lang = "en" | "fa";
const faNum = (n: number | string) => String(n).replace(/[0-9]/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[Number(d)]);

function bi(lang: Lang, en: string, fa: string): string {
  return lang === "fa" ? fa : en;
}

function num(value: number | string, lang: Lang): string {
  return lang === "fa" ? faNum(value) : String(value);
}

function clip(text: string, max = 50): string {
  const clean = String(text ?? "").replace(/\s+/g, " ").trim();
  return clean.length > max ? clean.slice(0, max - 1) + "…" : clean;
}

function opWord(op: string, lang: Lang): string {
  const en: Record<string, string> = {
    "+": "plus", "-": "minus", "*": "times", "/": "divided by", "//": "whole-divided by",
    "%": "remainder of", "**": "to the power of", "==": "equals", "!=": "does not equal",
    "<": "is less than", "<=": "is less than or equal to", ">": "is greater than",
    ">=": "is greater than or equal to", in: "is inside", "not in": "is not inside",
    is: "is", "is not": "is not", and: "and", or: "or", "=": "becomes",
  };
  const fa: Record<string, string> = {
    "+": "به‌علاوه", "-": "منهای", "*": "ضربدر", "/": "تقسیم بر", "//": "تقسیم صحیح بر",
    "%": "باقیمانده تقسیم بر", "**": "به توان", "==": "مساوی است با", "!=": "مساوی نیست با",
    "<": "کوچک‌تر است از", "<=": "کوچک‌تر یا مساوی است با", ">": "بزرگ‌تر است از",
    ">=": "بزرگ‌تر یا مساوی است با", in: "داخل است در", "not in": "داخل نیست در",
    is: "همان است", "is not": "همان نیست", and: "و", or: "یا", "=": "می‌شود",
  };
  return bi(lang, en[op] ?? op, fa[op] ?? op);
}

export function narrateExpression(expr: Expr | undefined | null, lang: Lang = "en", depth = 0): string {
  if (!expr || typeof expr !== "object" || depth > 24) return bi(lang, "empty value", "مقدار خالی");
  if (depth > 10) return bi(lang, "an expression", "یک عبارت");
  switch (expr.kind) {
    case "const": {
      if (expr.value === null) return bi(lang, "None", "هیچ (None)");
      if (typeof expr.value === "boolean") return bi(lang, expr.value ? "true" : "false", expr.value ? "درست" : "نادرست");
      if (typeof expr.value === "number") return bi(lang, `the number ${num(expr.value, lang)}`, `عدد ${num(expr.value, lang)}`);
      return bi(lang, `the text “${clip(String(expr.value), 40)}”`, `متن «${clip(String(expr.value), 40)}»`);
    }
    case "name": {
      const n = bi(lang, expr.name, expr.name);
      return bi(lang, `variable ${n}`, `متغیر ${n}`);
    }
    case "binop":
      return bi(
        lang,
        `${narrateExpression(expr.left, lang, depth + 1)} ${opWord(expr.op, lang)} ${narrateExpression(expr.right, lang, depth + 1)}`,
        `${narrateExpression(expr.left, lang, depth + 1)} ${opWord(expr.op, lang)} ${narrateExpression(expr.right, lang, depth + 1)}`,
      );
    case "unaryop":
      return bi(
        lang,
        `${opWord(expr.op === "not" ? "not" : expr.op, lang)} ${narrateExpression(expr.operand, lang, depth + 1)}`,
        `${expr.op === "not" ? "نقیض" : opWord(expr.op, lang)} ${narrateExpression(expr.operand, lang, depth + 1)}`,
      );
    case "boolop":
      return expr.values.map((v) => narrateExpression(v, lang, depth + 1)).join(bi(lang, ` ${opWord(expr.op, lang)} `, ` ${opWord(expr.op, lang)} `));
    case "compare": {
      const parts: string[] = [];
      let left = expr.left;
      for (let i = 0; i < expr.ops.length; i++) {
        parts.push(narrateExpression(left, lang, depth + 1));
        parts.push(opWord(expr.ops[i], lang));
        left = expr.comparators[i];
      }
      parts.push(narrateExpression(left, lang, depth + 1));
      return parts.join(" ");
    }
    case "call": {
      const fn = expr.func?.kind === "name" ? expr.func.name : narrateExpression(expr.func, lang, depth + 1);
      const args = (expr.args ?? []).map((a) => narrateExpression(a, lang, depth + 1));
      if (fn === "print") return bi(lang, `print ${args.join(", ") || "an empty line"}`, `چاپ کردن ${args.join("، ") || "یک خط خالی"}`);
      if (fn === "input") return bi(lang, `ask the user ${args.join(", ")}`, `پرسیدن از کاربر ${args.join("، ")}`);
      if (fn === "range") return bi(lang, `a range from ${args.join(" to ")}`, `یک بازه از ${args.join(" تا ")}`);
      return bi(lang, `call ${fn} with ${args.length ? args.join(", ") : "no values"}`, `صدا زدن ${fn} با ${args.length ? args.join("، ") : "بدون مقدار"}`);
    }
    case "attribute":
      return bi(lang, `${narrateExpression(expr.value, lang, depth + 1)} dot ${expr.attr}`, `${narrateExpression(expr.value, lang, depth + 1)} نقطه ${expr.attr}`);
    case "subscript":
      return bi(lang, `${narrateExpression(expr.value, lang, depth + 1)} at item ${narrateExpression(expr.index, lang, depth + 1)}`, `${narrateExpression(expr.value, lang, depth + 1)} در خانه ${narrateExpression(expr.index, lang, depth + 1)}`);
    case "list":
    case "tuple":
    case "set":
      return bi(lang, `a list of ${expr.elts.length} item(s)`, `یک فهرست با ${num(expr.elts.length, lang)} مورد`);
    case "dict":
      return bi(lang, `a dictionary with ${expr.keys.length} pair(s)`, `یک دیکشنری با ${num(expr.keys.length, lang)} جفت`);
    case "joinedstr":
      return bi(lang, "an f-string with filled-in values", "یک متن اف با مقدارهای جایگذاری‌شده");
    case "ifexp":
      return bi(lang, `if ${narrateExpression(expr.test, lang, depth + 1)} then ${narrateExpression(expr.body, lang, depth + 1)} else ${narrateExpression(expr.orelse, lang, depth + 1)}`, `اگر ${narrateExpression(expr.test, lang, depth + 1)} آنگاه ${narrateExpression(expr.body, lang, depth + 1)} وگرنه ${narrateExpression(expr.orelse, lang, depth + 1)}`);
    case "lambda":
      return bi(lang, `a small function with ${expr.params.length} input(s)`, `یک تابع کوچک با ${num(expr.params.length, lang)} ورودی`);
    case "listcomp":
    case "setcomp":
    case "genexp":
    case "dictcomp":
      return bi(lang, `a ${expr.kind.replace("comp", "")} built from each item`, "یک مجموعه ساخته‌شده از هر مورد");
    case "await":
      return bi(lang, `wait for ${narrateExpression(expr.value, lang, depth + 1)}`, `صبر برای ${narrateExpression(expr.value, lang, depth + 1)}`);
    case "yield":
      return bi(lang, expr.value ? `yield ${narrateExpression(expr.value, lang, depth + 1)}` : "yield nothing", expr.value ? `تحویل ${narrateExpression(expr.value, lang, depth + 1)}` : "تحویل هیچ");
    case "yieldfrom":
      return bi(lang, `yield every value from ${narrateExpression(expr.value, lang, depth + 1)}`, `تحویل همه مقدارها از ${narrateExpression(expr.value, lang, depth + 1)}`);
    case "namedexpr":
      return bi(lang, `set ${expr.target.name} to ${narrateExpression(expr.value, lang, depth + 1)}`, `گذاشتن ${expr.target.name} روی ${narrateExpression(expr.value, lang, depth + 1)}`);
    case "starred":
      return bi(lang, `all items of ${narrateExpression(expr.value, lang, depth + 1)}`, `همه موردهای ${narrateExpression(expr.value, lang, depth + 1)}`);
    case "rawexpr":
      return bi(lang, `raw code ${clip(expr.code, 50)}`, `کد خام ${clip(expr.code, 50)}`);
    default:
      return bi(lang, "an expression", "یک عبارت");
  }
}

function steps(n: number, lang: Lang): string {
  return bi(lang, `${n} step${n === 1 ? "" : "s"}`, `${num(n, lang)} مرحله`);
}

export function narrateStatement(stmt: Stmt | undefined | null, lang: Lang = "en", depth = 0): string {
  if (!stmt || typeof stmt !== "object" || depth > 24) return bi(lang, "empty block", "بلوک خالی");
  switch (stmt.kind) {
    case "assign": {
      const target = stmt.targets?.[0];
      const targetText = target?.kind === "name" ? target.name : narrateExpression(target, lang, depth + 1);
      const value = narrateExpression(stmt.value, lang, depth + 1);
      return bi(lang, `Set ${targetText} to ${value}.`, `${targetText} را روی ${value} بگذار.`);
    }
    case "augassign": {
      const t = stmt.target?.kind === "name" ? stmt.target.name : narrateExpression(stmt.target, lang, depth + 1);
      const v = narrateExpression(stmt.value, lang, depth + 1);
      return bi(lang, `Change ${t} by ${opWord(stmt.op, lang)} ${v}.`, `${t} را با ${opWord(stmt.op, lang)} ${v} تغییر بده.`);
    }
    case "expr": {
      if (stmt.value?.kind === "call" && stmt.value.func?.kind === "name" && stmt.value.func.name === "print") {
        return bi(lang, `Print ${narrateExpression(stmt.value.args?.[0], lang, depth + 1)}.`, `چاپ کن ${narrateExpression(stmt.value.args?.[0], lang, depth + 1)}.`);
      }
      return bi(lang, `Run ${narrateExpression(stmt.value, lang, depth + 1)}.`, `اجرا کن ${narrateExpression(stmt.value, lang, depth + 1)}.`);
    }
    case "return":
      return stmt.value
        ? bi(lang, `Return ${narrateExpression(stmt.value, lang, depth + 1)}.`, `برگردان ${narrateExpression(stmt.value, lang, depth + 1)}.`)
        : bi(lang, "Return nothing.", "هیچ برنگردان.");
    case "pass": return bi(lang, "Do nothing for now (pass).", "فعلاً هیچ کاری نکن (pass).");
    case "break": return bi(lang, "Stop repeating the loop.", "تکرار حلقه را متوقف کن.");
    case "continue": return bi(lang, "Skip to the next repeat.", "به تکرار بعدی برو.");
    case "raw": return bi(lang, `Raw code block: ${clip(stmt.code, 70)}`, `بلوک کد خام: ${clip(stmt.code, 70)}`);
    case "if": {
      const base = bi(lang, `If ${narrateExpression(stmt.test, lang, depth + 1)}, then ${steps(stmt.body.length, lang)}.`, `اگر ${narrateExpression(stmt.test, lang, depth + 1)}، آنگاه ${steps(stmt.body.length, lang)}.`);
      return stmt.orelse?.length ? base + bi(lang, ` Otherwise ${steps(stmt.orelse.length, lang)}.`, ` وگرنه ${steps(stmt.orelse.length, lang)}.`) : base;
    }
    case "for": {
      const t = stmt.target?.kind === "name" ? stmt.target.name : narrateExpression(stmt.target, lang, depth + 1);
      const it = narrateExpression(stmt.iter, lang, depth + 1);
      return bi(lang, `Repeat for each ${t} in ${it}, with ${steps(stmt.body.length, lang)}.`, `برای هر ${t} در ${it} تکرار کن، با ${steps(stmt.body.length, lang)}.`);
    }
    case "while":
      return bi(lang, `While ${narrateExpression(stmt.test, lang, depth + 1)}, repeat ${steps(stmt.body.length, lang)}.`, `تا وقتی ${narrateExpression(stmt.test, lang, depth + 1)}، ${steps(stmt.body.length, lang)} را تکرار کن.`);
    case "functiondef": {
      const names = (stmt.params ?? []).map((p) => p.name).join(bi(lang, ", ", "، "));
      const desc = names
        ? bi(lang, `with inputs ${names}`, `با ورودی‌های ${names}`)
        : bi(lang, "with no inputs", "بدون ورودی");
      return bi(lang, `Define function ${stmt.name} ${desc}, containing ${steps(stmt.body.length, lang)}.`, `تابع ${stmt.name} را ${desc} تعریف کن، شامل ${steps(stmt.body.length, lang)}.`);
    }
    case "classdef": {
      const bases = (stmt.bases ?? []).filter(Boolean);
      const parent = bases.length ? bi(lang, `, inheriting from ${bases.join(", ")}`, `، ارث‌بری از ${bases.join("، ")}`) : "";
      return bi(lang, `Define class ${stmt.name}${parent}, containing ${steps(stmt.body.length, lang)}.`, `کلاس ${stmt.name}${parent} را تعریف کن، شامل ${steps(stmt.body.length, lang)}.`);
    }
    case "import": {
      const names = (stmt.names ?? []).map((n) => n.module).join(bi(lang, ", ", "، "));
      return bi(lang, `Import ${names}.`, `وارد کن ${names}.`);
    }
    case "fromimport": {
      const names = (stmt.names ?? []).map((n) => n.name).join(bi(lang, ", ", "، "));
      return bi(lang, `From ${stmt.module} import ${names}.`, `از ${stmt.module} وارد کن ${names}.`);
    }
    case "with":
      return bi(lang, `Open resources carefully and do ${steps(stmt.body.length, lang)}.`, `منابع را با خیال راحت باز کن و ${steps(stmt.body.length, lang)} انجام بده.`);
    case "try":
      return bi(lang, `Try ${steps(stmt.body.length, lang)} and handle ${stmt.handlers?.length ?? 0} kind(s) of error.`, `${steps(stmt.body.length, lang)} را امتحان کن و ${num(stmt.handlers?.length ?? 0, lang)} نوع خطا را مدیریت کن.`);
    case "raise":
      return stmt.exc ? bi(lang, `Raise an error: ${narrateExpression(stmt.exc, lang, depth + 1)}.`, `یک خطا بده: ${narrateExpression(stmt.exc, lang, depth + 1)}.`) : bi(lang, "Raise the current error.", "خطای فعلی را بالا بفرست.");
    case "assert":
      return bi(lang, `Check that ${narrateExpression(stmt.test, lang, depth + 1)}.`, `بررسی کن که ${narrateExpression(stmt.test, lang, depth + 1)}.`);
    case "delete": {
      const names = (stmt.targets ?? []).map((t) => narrateExpression(t, lang, depth + 1)).join(bi(lang, ", ", "، "));
      return bi(lang, `Delete ${names}.`, `حذف کن ${names}.`);
    }
    case "global": return bi(lang, `Use global variable(s) ${(stmt.names ?? []).join(", ")}.`, `از متغیر(های) سراسری ${(stmt.names ?? []).join("، ")} استفاده کن.`);
    case "nonlocal": return bi(lang, `Use outer variable(s) ${(stmt.names ?? []).join(", ")}.`, `از متغیر(های) بیرونی ${(stmt.names ?? []).join("، ")} استفاده کن.`);
    case "match": {
      const cases = stmt.cases?.length ?? 0;
      return bi(lang, `Match ${narrateExpression(stmt.subject, lang, depth + 1)} against ${num(cases, lang)} case(s).`, `${narrateExpression(stmt.subject, lang, depth + 1)} را با ${num(cases, lang)} حالت تطبیق بده.`);
    }
    default:
      return bi(lang, "a Python block", "یک بلوک پایتون");
  }
}

const STATEMENT_KINDS = new Set([
  "raw", "expr", "assign", "augassign", "return", "pass", "break", "continue",
  "if", "for", "while", "functiondef", "classdef", "try", "raise", "assert",
  "import", "fromimport", "with", "delete", "global", "nonlocal", "match",
]);

function findNode(value: unknown, id: string, depth = 0): any | null {
  if (!value || typeof value !== "object" || depth > 512) return null;
  if (Array.isArray(value)) {
    for (const item of value) {
      const hit = findNode(item, id, depth + 1);
      if (hit) return hit;
    }
    return null;
  }
  const obj = value as Record<string, unknown>;
  if (obj.id === id && typeof obj.kind === "string") return obj;
  for (const v of Object.values(obj)) {
    if (v && typeof v === "object") {
      const hit = findNode(v, id, depth + 1);
      if (hit) return hit;
    }
  }
  return null;
}

/** Narrates the statement or expression node with the given id, or "" if missing. */
export function narrateNodeById(stmts: Stmt[], id: string, lang: Lang = "en"): string {
  if (!id || !Array.isArray(stmts)) return "";
  const node = findNode(stmts, id);
  if (!node) return "";
  if (STATEMENT_KINDS.has(node.kind)) return narrateStatement(node as Stmt, lang);
  return narrateExpression(node as Expr, lang);
}

/** One-line overview for a whole file (used by screen readers on file switch). */
export function narrateFileSummary(stmts: Stmt[], filePath: string, lang: Lang = "en"): string {
  const count = Array.isArray(stmts) ? stmts.length : 0;
  return bi(
    lang,
    `File ${filePath} has ${count} top-level block${count === 1 ? "" : "s"}.`,
    `فایل ${filePath} دارای ${num(count, lang)} بلوک اصلی است.`,
  );
}

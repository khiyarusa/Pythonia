// Lightweight dependency-free Python syntax highlighter for the live preview.

export type TokenType = "kw" | "builtin" | "str" | "comment" | "num" | "op" | "punct" | "ident" | "space";
export interface Token {
  t: TokenType;
  v: string;
}

const KEYWORDS = new Set([
  "False", "None", "True", "and", "as", "assert", "async", "await", "break",
  "class", "continue", "def", "del", "elif", "else", "except", "finally",
  "for", "from", "global", "if", "import", "in", "is", "lambda", "nonlocal",
  "not", "or", "pass", "raise", "return", "try", "while", "with", "yield",
  "match", "case",
]);

const BUILTINS = new Set([
  "print", "input", "len", "range", "str", "int", "float", "bool", "list",
  "dict", "set", "tuple", "sum", "min", "max", "abs", "sorted", "enumerate",
  "zip", "open", "type", "isinstance", "issubclass", "super", "iter", "next",
  "map", "filter", "any", "all", "round", "divmod", "pow", "repr", "hash",
  "id", "dir", "getattr", "setattr", "hasattr", "callable", "classmethod",
  "staticmethod", "property", "object", "Exception", "ValueError", "TypeError",
  "RuntimeError", "KeyError", "IndexError", "FileNotFoundError", "ZeroDivisionError",
]);

const IDENT_RE = /^[\p{L}_][\p{L}\p{N}\p{Mn}\p{Mc}_]*/u;
const NUM_RE = /^(?:0[xX][0-9a-fA-F_]+|0[bB][01_]+|0[oO][0-7_]+|\d[\d_]*(?:\.\d[\d_]*)?(?:[eE][+-]?\d+)?|\.\d[\d_]*(?:[eE][+-]?\d+)?)/;
const STR_START_RE = /^([rRbBuUfF]{0,2})("""|'''|"|')/;
const OPERATORS = [
  "**=", "//=", ">>=", "<<=", ":=", "->", "==", "!=", "<=", ">=", "**", "//", "<<", ">>",
  "+=", "-=", "*=", "/=", "%=", "&=", "|=", "^=", "@=", "...",
  "+", "-", "*", "/", "%", "@", "&", "|", "^", "~", "<", ">", "=", "!",
];

function scanLine(line: string, state: { mode: "normal" | "string"; delim: string }): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  const push = (t: TokenType, v: string) => {
    if (!v) return;
    const last = tokens[tokens.length - 1];
    if (last && last.t === t && t === "str" && state.mode === "string") last.v += v;
    else tokens.push({ t, v });
  };

  if (state.mode === "string") {
    const end = findStringEnd(line, 0, state.delim);
    if (end === -1) {
      push("str", line);
      return tokens;
    }
    push("str", line.slice(0, end + state.delim.length));
    i = end + state.delim.length;
    state.mode = "normal";
  }

  while (i < line.length) {
    const ch = line[i];
    if (ch === " " || ch === "\t") {
      let j = i;
      while (j < line.length && (line[j] === " " || line[j] === "\t")) j++;
      push("space", line.slice(i, j));
      i = j;
      continue;
    }
    if (ch === "#") {
      push("comment", line.slice(i));
      break;
    }
    const strMatch = line.slice(i).match(STR_START_RE);
    if (strMatch) {
      const delim = strMatch[2];
      const triple = delim.length === 3;
      let j = i + strMatch[0].length;
      let body = strMatch[0];
      const end = findStringEnd(line, j, delim);
      if (end === -1) {
        body += line.slice(j);
        push("str", body);
        if (triple) {
          state.mode = "string";
          state.delim = delim;
        }
        break;
      }
      body += line.slice(j, end + delim.length);
      push("str", body);
      i = end + delim.length;
      continue;
    }
    if (/[0-9]/.test(ch) || (ch === "." && /[0-9]/.test(line[i + 1] ?? ""))) {
      const m = line.slice(i).match(NUM_RE);
      if (m) {
        push("num", m[0]);
        i += m[0].length;
        continue;
      }
    }
    const identMatch = line.slice(i).match(IDENT_RE);
    if (identMatch) {
      const word = identMatch[0];
      if (KEYWORDS.has(word)) push("kw", word);
      else if (BUILTINS.has(word)) push("builtin", word);
      else push("ident", word);
      i += word.length;
      continue;
    }
    let op: string | undefined;
    for (const candidate of OPERATORS) {
      if (line.startsWith(candidate, i)) { op = candidate; break; }
    }
    if (op) {
      push("op", op);
      i += op.length;
      continue;
    }
    if ("()[]{},:.;".includes(ch)) {
      push("punct", ch);
      i += 1;
      continue;
    }
    push("ident", ch);
    i += 1;
  }
  return tokens;
}

function findStringEnd(line: string, from: number, delim: string): number {
  const triple = delim.length === 3;
  let j = from;
  while (j < line.length) {
    const ch = line[j];
    if (ch === "\\") {
      j += triple ? 1 : 2;
      continue;
    }
    if (line.startsWith(delim, j)) return j;
    j += 1;
  }
  return -1;
}

/** Tokenizes Python code preserving line count (trailing final newline ignored). */
export function highlightPython(code: string): Token[][] {
  let source = code;
  if (source.endsWith("\n")) source = source.slice(0, -1);
  if (source === "") return [];
  const lines = source.split("\n");
  const state: { mode: "normal" | "string"; delim: string } = { mode: "normal", delim: '"""' };
  return lines.map((line) => scanLine(line, state));
}

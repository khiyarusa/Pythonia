export type NodeKind = "folder" | "package" | "file";

export type NameErrorCode =
  | "empty"
  | "too_long"
  | "not_identifier"
  | "keyword"
  | "duplicate"
  | "reserved"
  | "has_extension";

export interface NodeNameCheck {
  ok: boolean;
  code?: NameErrorCode;
  value: string;
  suggestion?: string;
}

export const PYTHON_KEYWORDS = new Set([
  "False", "None", "True", "and", "as", "assert", "async", "await", "break",
  "class", "continue", "def", "del", "elif", "else", "except", "finally",
  "for", "from", "global", "if", "import", "in", "is", "lambda", "nonlocal",
  "not", "or", "pass", "raise", "return", "try", "while", "with", "yield",
]);

// Unicode-aware approximation of Python 3's str.isidentifier().
const IDENT_RE = /^[\p{L}_][\p{L}\p{N}\p{Mn}\p{Mc}_]*$/u;

export function isPythonIdentifier(name: string): boolean {
  return IDENT_RE.test(name) && !PYTHON_KEYWORDS.has(name);
}

export function isKeyword(name: string): boolean {
  return PYTHON_KEYWORDS.has(name);
}

/** Turns arbitrary text into the closest valid Python identifier. */
export function suggestIdentifier(input: string, kind: NodeKind = "file"): string {
  let s = (input ?? "").trim();
  if (kind === "file" && /\.py$/i.test(s)) s = s.replace(/\.py$/i, "");
  s = s
    .replace(/[\s\-./\\:]+/g, "_")
    .replace(/[^\p{L}\p{N}\p{Mn}\p{Mc}_]/gu, "")
    .replace(/_+/g, "_")
    .replace(/^_+|_+$/g, "");
  if (!s) return kind === "file" ? "main" : "my_folder";
  if (/^[\p{N}]/u.test(s)) s = "_" + s;
  if (PYTHON_KEYWORDS.has(s)) s += "_";
  if (s === "__init__") s += "_1";
  if (s.length > 64) s = s.slice(0, 64).replace(/_+$/g, "");
  if (!IDENT_RE.test(s)) s = "item_" + Math.abs([...s].reduce((a, c) => a + c.codePointAt(0)!, 0));
  return s;
}

export function validateNodeName(
  input: string,
  kind: NodeKind,
  siblingNames: string[] = [],
): NodeNameCheck {
  const value = (input ?? "").trim();
  if (value.length === 0) {
    return { ok: false, code: "empty", value, suggestion: suggestIdentifier(value, kind) };
  }
  if (value.length > 64) {
    return { ok: false, code: "too_long", value, suggestion: suggestIdentifier(value.slice(0, 40), kind) };
  }
  if (kind === "file" && /\.py$/i.test(value)) {
    const stripped = value.replace(/\.py$/i, "");
    if (isPythonIdentifier(stripped)) {
      return { ok: false, code: "has_extension", value, suggestion: stripped };
    }
  }
  if ((kind === "file" || kind === "package") && value === "__init__") {
    return { ok: false, code: "reserved", value, suggestion: "init" };
  }
  if (isKeyword(value)) {
    return { ok: false, code: "keyword", value, suggestion: suggestIdentifier(value + "_", kind) };
  }
  if (!IDENT_RE.test(value)) {
    return { ok: false, code: "not_identifier", value, suggestion: suggestIdentifier(value, kind) };
  }
  const lower = value.toLowerCase();
  if (siblingNames.some((n) => n.toLowerCase() === lower)) {
    return { ok: false, code: "duplicate", value, suggestion: suggestIdentifier(value + "_2", kind) };
  }
  return { ok: true, value };
}

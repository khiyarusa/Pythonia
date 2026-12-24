#!/usr/bin/env python3
"""Pythonia importer helper.

Reads one JSON object from stdin:
  {"mode": "parse", "files": [{"path": "...", "content": "..."}]}
  {"mode": "compare", "pairs": [{"a": "...", "b": "..."}]}

For "parse" each file is parsed with CPython's ast module and returned as a
plain JSON tree (with exact dedented source `_raw` for every statement and
expression, plus comment tokens). For "compare" two Python sources are checked
for AST equality (ignoring positions and comments).
"""
import ast
import io
import json
import math
import sys
import tokenize

try:
    sys.stdout.reconfigure(encoding="utf-8")
    sys.stdin.reconfigure(encoding="utf-8")
except Exception:
    pass


def byte_col_to_char(line: str, byte_col: int) -> int:
    b = line.encode("utf-8")
    if byte_col <= 0:
        return 0
    if byte_col >= len(b):
        return len(line)
    return len(b[:byte_col].decode("utf-8", "ignore"))


def strip_indent_prefix(line: str, prefix: str) -> str:
    if prefix and line.startswith(prefix):
        return line[len(prefix):]
    # fall back to removing the same amount of leading whitespace
    n = len(prefix) - len(prefix.lstrip(" \t"))
    i = 0
    while i < n and i < len(line) and line[i] in " \t":
        i += 1
    return line[i:]


def extract_raw(content: str, node, include_trailing: bool) -> str | None:
    lines = content.splitlines()
    lineno = getattr(node, "lineno", None)
    if lineno is None or lineno < 1 or lineno > len(lines):
        return None
    end_lineno = getattr(node, "end_lineno", None) or lineno
    if end_lineno > len(lines):
        end_lineno = len(lines)
    first = lines[lineno - 1]
    start_char = byte_col_to_char(first, getattr(node, "col_offset", 0) or 0)
    prefix = first[:start_char]
    if lineno == end_lineno:
        if include_trailing:
            return first[start_char:]
        last = lines[end_lineno - 1]
        end_char = byte_col_to_char(last, getattr(node, "end_col_offset", len(last.encode("utf-8"))) or 0)
        return first[start_char:end_char]
    out = [first[start_char:]]
    for i in range(lineno, end_lineno - 1):
        out.append(strip_indent_prefix(lines[i], prefix))
    last_line = lines[end_lineno - 1]
    if include_trailing:
        out.append(strip_indent_prefix(last_line, prefix))
    else:
        end_char = byte_col_to_char(last_line, getattr(node, "end_col_offset", len(last_line.encode("utf-8"))) or 0)
        out.append(strip_indent_prefix(last_line[:end_char], prefix))
    return "\n".join(out)


def conv(value, content: str):
    if isinstance(value, ast.AST):
        node = {"_type": type(value).__name__}
        if isinstance(value, (ast.stmt, ast.expr, ast.pattern)):
            try:
                node["_raw"] = extract_raw(content, value, isinstance(value, ast.stmt))
            except Exception:
                node["_raw"] = None
        for field, field_value in ast.iter_fields(value):
            if field in ("ctx", "type_comment"):
                continue
            node[field] = conv(field_value, content)
        for attr in ("lineno", "col_offset", "end_lineno", "end_col_offset"):
            v = getattr(value, attr, None)
            if v is not None:
                node[attr] = v
        return node
    if isinstance(value, list):
        return [conv(v, content) for v in value]
    if isinstance(value, tuple):
        return [conv(v, content) for v in value]
    if isinstance(value, int) and not isinstance(value, bool) and abs(value) > 9007199254740991:
        return {"__unsupported__": "bigint"}
    if isinstance(value, bytes):
        return {"__unsupported__": "bytes"}
    if value is Ellipsis:
        return {"__unsupported__": "ellipsis"}
    if isinstance(value, complex):
        return {"__unsupported__": "complex"}
    if isinstance(value, float) and not math.isfinite(value):
        return {"__unsupported__": "float"}
    return value


def collect_comments(content: str):
    comments = []
    try:
        for tok in tokenize.generate_tokens(io.StringIO(content).readline):
            if tok.type == tokenize.COMMENT:
                comments.append({
                    "line": tok.start[0],
                    "col": tok.start[1],
                    "endLine": tok.end[0],
                    "endCol": tok.end[1],
                    "text": tok.string,
                })
    except (tokenize.TokenError, IndentationError):
        # Syntax errors are reported by ast.parse; comments are best-effort.
        pass
    return comments


def parse_file(entry):
    path = entry.get("path", "main.py")
    content = entry.get("content", "")
    try:
        tree = ast.parse(content, filename=path)
        return {
            "path": path,
            "ok": True,
            "ast": conv(tree, content),
            "comments": collect_comments(content),
            "lineCount": len(content.splitlines()),
        }
    except SyntaxError as exc:
        return {
            "path": path,
            "ok": False,
            "error": {
                "type": type(exc).__name__,
                "message": exc.msg or str(exc),
                "line": exc.lineno or 1,
                "offset": exc.offset or 0,
                "text": (exc.text or "").rstrip("\n"),
            },
            "comments": collect_comments(content),
        }
    except Exception as exc:  # pragma: no cover - defensive
        return {
            "path": path,
            "ok": False,
            "error": {"type": type(exc).__name__, "message": str(exc), "line": 1, "offset": 0, "text": ""},
            "comments": [],
        }


def _split_imports_in_body(body):
    out = []
    for stmt in body:
        if isinstance(stmt, ast.Import) and len(stmt.names) > 1:
            for alias in stmt.names:
                out.append(ast.copy_location(ast.Import(names=[alias]), stmt))
        elif isinstance(stmt, ast.ImportFrom) and len(stmt.names) > 1:
            for alias in stmt.names:
                out.append(ast.copy_location(ast.ImportFrom(module=stmt.module, names=[alias], level=stmt.level), stmt))
        else:
            out.append(stmt)
    return out


class _SplitImports(ast.NodeTransformer):
    # Manual flattening for top-level imports plus recursive split for nested
    # bodies; explicit loop avoids NodeTransformer list-return differences
    # across CPython versions (macOS runner uses a different Python minor).
    def visit_Module(self, node):
        node.body = _split_imports_in_body(node.body)
        self.generic_visit(node)
        return node

    def visit_FunctionDef(self, node):
        node.body = _split_imports_in_body(node.body)
        self.generic_visit(node)
        return node

    def visit_AsyncFunctionDef(self, node):
        node.body = _split_imports_in_body(node.body)
        self.generic_visit(node)
        return node

    def visit_If(self, node):
        node.body = _split_imports_in_body(node.body)
        node.orelse = _split_imports_in_body(node.orelse)
        self.generic_visit(node)
        return node


def _import_key(stmt):
    if isinstance(stmt, ast.Import):
        a = stmt.names[0]
        return (0, 0, 0, a.name, a.asname or "")
    if isinstance(stmt, ast.ImportFrom):
        level = stmt.level or 0
        is_future = 1 if (level == 0 and stmt.module == "__future__") else 0
        a = stmt.names[0]
        return (-1 if is_future else 0, 1 if level == 0 else 2, level, stmt.module or "", a.name, a.asname or "")
    return (9, 9, 0, "", "")


def normalize_ast(tree):
    tree = _SplitImports().visit(tree)
    ast.fix_missing_locations(tree)
    # Codegen hoists and sorts top-level imports; mirror that here so import
    # grouping/order differences don't count as behavior changes.
    imports = [s for s in tree.body if isinstance(s, (ast.Import, ast.ImportFrom))]
    if imports:
        rest = [s for s in tree.body if not isinstance(s, (ast.Import, ast.ImportFrom))]
        imports.sort(key=_import_key)
        doc = []
        if rest and isinstance(rest[0], ast.Expr) and isinstance(rest[0].value, ast.Constant) and isinstance(rest[0].value.value, str):
            doc = [rest[0]]
            rest = rest[1:]
        tree.body = doc + imports + rest
    return tree


def _stmt_key(stmt):
    if isinstance(stmt, ast.Import):
        aliases = sorted((a.name, a.asname or "") for a in stmt.names)
        return ("Import", tuple(aliases))
    if isinstance(stmt, ast.ImportFrom):
        aliases = sorted((a.name, a.asname or "") for a in stmt.names)
        return ("ImportFrom", stmt.module or "", stmt.level or 0, tuple(aliases))
    return ("Stmt", ast.dump(stmt, include_attributes=False))


def _program_key(tree):
    return tuple(_stmt_key(s) for s in normalize_ast(tree).body)


def compare_pair(pair):
    try:
        a = _program_key(ast.parse(pair.get("a", "")))
        err_a = None
    except SyntaxError as exc:
        a = None
        err_a = f"{exc.msg} (line {exc.lineno})"
    try:
        b = _program_key(ast.parse(pair.get("b", "")))
        err_b = None
    except SyntaxError as exc:
        b = None
        err_b = f"{exc.msg} (line {exc.lineno})"
    return {"ok": a is not None and a == b, "errorA": err_a, "errorB": err_b}


def main():
    raw = sys.stdin.read()
    try:
        data = json.loads(raw)
    except Exception as exc:
        print(json.dumps({"ok": False, "error": f"bad request: {exc}"}))
        return 0
    mode = data.get("mode", "parse")
    if mode == "compare":
        results = [compare_pair(p) for p in data.get("pairs", [])]
        print(json.dumps({"ok": True, "results": results}, ensure_ascii=False))
        return 0
    results = [parse_file(f) for f in data.get("files", [])]
    print(json.dumps({"ok": True, "files": results}, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    sys.exit(main())

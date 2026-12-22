#!/usr/bin/env python3
"""Line-oriented persistent REPL helper for Pythonia's block playground.

Reads one JSON object per stdin line: {"id": 1, "code": "x = 5"}
Writes one JSON object per stdout line with the result, captured output,
or a friendly error. The same globals dict is kept for the whole session.
"""
import contextlib
import io
import json
import sys
import traceback


def safe_repr(value, limit=400):
    try:
        text = repr(value)
    except Exception:
        text = "<unrepresentable>"
    if len(text) > limit:
        text = text[: limit - 3] + "..."
    return text


def main():
    protocol_out = sys.stdout
    ns = {"__name__": "__main__", "__builtins__": __builtins__}
    for raw in sys.stdin:
        line = raw.strip()
        if not line:
            continue
        try:
            req = json.loads(line)
        except Exception:
            continue
        req_id = req.get("id")
        code = str(req.get("code") or "")
        out_buf = io.StringIO()
        err_buf = io.StringIO()
        response = {"id": req_id, "ok": True, "stdout": "", "stderr": "", "result": None, "error": None}
        try:
            if len(code) > 8000:
                raise ValueError("Code is too long for the playground (8000 characters max).")
            compiled = None
            is_expr = False
            try:
                compiled = compile(code, "<playground>", "eval")
                is_expr = True
            except SyntaxError:
                compiled = compile(code, "<playground>", "exec")
            with contextlib.redirect_stdout(out_buf), contextlib.redirect_stderr(err_buf):
                if is_expr:
                    value = eval(compiled, ns, ns)
                    if value is not None:
                        response["result"] = safe_repr(value)
                else:
                    exec(compiled, ns, ns)
        except BaseException as exc:  # noqa: BLE001
            response["ok"] = False
            response["error"] = {
                "type": type(exc).__name__,
                "message": str(exc)[:400],
                "line": None if not isinstance(exc, SyntaxError) else exc.lineno,
            }
            if not isinstance(exc, SyntaxError):
                tb = traceback.extract_tb(exc.__traceback__)
                if tb:
                    response["error"]["line"] = tb[-1].lineno
        response["stdout"] = out_buf.getvalue()
        response["stderr"] = err_buf.getvalue()
        variables = {}
        for key, value in ns.items():
            if key.startswith("__"):
                continue
            variables[str(key)] = {"type": type(value).__name__, "value": safe_repr(value, 120)}
        response["variables"] = variables
        protocol_out.write(json.dumps(response, ensure_ascii=False) + "\n")
        protocol_out.flush()
    return 0


if __name__ == "__main__":
    sys.exit(main())

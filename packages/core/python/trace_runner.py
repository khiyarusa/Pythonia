#!/usr/bin/env python3
"""Trace runner for Pythonia's visual debugger.

Usage: trace_runner.py <sandbox> <result_json> <max_steps> <mode> <target>

mode is "path" (relative .py file) or "module" (dotted module). Executes the
target, records line events inside the sandbox with local variable snapshots
and stdout length, then writes a JSON trace to result_json.
"""
import io
import json
import os
import runpy
import sys
import traceback


class StopTracing(Exception):
    pass


class Tee:
    def __init__(self, original, buffer):
        self.original = original
        self.buffer = buffer

    def write(self, data):
        self.buffer.write(data)
        try:
            self.original.write(data)
        except Exception:
            pass
        return len(data)

    def flush(self):
        try:
            self.original.flush()
        except Exception:
            pass

    def isatty(self):
        return False


def safe_locals(frame):
    result = {}
    for key, value in frame.f_locals.items():
        if key.startswith("__"):
            continue
        try:
            text = repr(value)
        except Exception:
            text = "<unrepresentable>"
        if len(text) > 140:
            text = text[:137] + "..."
        result[str(key)] = {"value": text, "type": type(value).__name__}
    return result


def main():
    sandbox = os.path.abspath(sys.argv[1])
    result_path = sys.argv[2]
    max_steps = int(sys.argv[3])
    mode = sys.argv[4]
    target = sys.argv[5]

    os.chdir(sandbox)
    sys.path.insert(0, sandbox)
    sandbox_prefix = os.path.realpath(sandbox) + os.sep
    steps = []
    truncated = False
    out_buffer = io.StringIO()
    stdout_saved = sys.stdout
    stderr_saved = sys.stderr
    sys.stdout = Tee(stdout_saved, out_buffer)

    def tracer(frame, event, arg):
        nonlocal truncated
        if event == "line":
            raw_filename = frame.f_code.co_filename
            if raw_filename.startswith("<"):
                return tracer
            filename = os.path.realpath(raw_filename)
            if filename.startswith(sandbox_prefix):
                if len(steps) >= max_steps:
                    truncated = True
                    sys.settrace(None)
                    raise StopTracing()
                rel = filename[len(sandbox_prefix):].replace(os.sep, "/")
                steps.append({
                    "file": rel,
                    "line": frame.f_lineno,
                    "func": frame.f_code.co_name,
                    "locals": safe_locals(frame),
                    "stdoutLength": len(out_buffer.getvalue()),
                })
        return tracer

    error_info = None
    try:
        sys.settrace(tracer)
        if mode == "module":
            runpy.run_module(target, run_name="__main__", alter_sys=True)
        else:
            runpy.run_path(os.path.join(sandbox, target), run_name="__main__")
    except StopTracing:
        pass
    except SystemExit as exc:
        code = exc.code if isinstance(exc.code, int) else (0 if exc.code is None else 1)
        if code != 0:
            error_info = {"type": "SystemExit", "message": str(exc.code)}
    except BaseException as exc:  # noqa: BLE001
        error_info = {"type": type(exc).__name__, "message": str(exc)}
        traceback.print_exc()
    finally:
        sys.settrace(None)
        sys.stdout = stdout_saved
        sys.stderr = stderr_saved
        try:
            with open(result_path, "w", encoding="utf-8") as fh:
                json.dump({
                    "steps": steps,
                    "stdout": out_buffer.getvalue(),
                    "truncated": truncated,
                    "error": error_info,
                }, fh, ensure_ascii=False)
        except Exception:
            pass
    return 0


if __name__ == "__main__":
    sys.exit(main())

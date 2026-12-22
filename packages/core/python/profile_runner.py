#!/usr/bin/env python3
"""Run a Python file under cProfile and report project-local functions.

Usage: profile_runner.py <sandbox> <result_json> <mode> <target>
mode is "path" or "module". Only frames inside the sandbox are reported.
"""
import cProfile
import contextlib
import io
import json
import os
import pstats
import runpy
import sys
import traceback


def main():
    sandbox = os.path.abspath(sys.argv[1])
    result_path = sys.argv[2]
    mode = sys.argv[3]
    target = sys.argv[4]

    os.chdir(sandbox)
    sys.path.insert(0, sandbox)
    sandbox_prefix = os.path.realpath(sandbox) + os.sep
    error_info = None
    profiler = cProfile.Profile()
    captured = io.StringIO()
    stdout_saved = sys.stdout
    stderr_saved = sys.stderr
    err = io.StringIO()
    try:
        sys.stdout = captured
        sys.stderr = err
        profiler.enable()
        if mode == "module":
            runpy.run_module(target, run_name="__main__", alter_sys=True)
        else:
            runpy.run_path(os.path.join(sandbox, target), run_name="__main__")
    except SystemExit as exc:
        code = exc.code if isinstance(exc.code, int) else (0 if exc.code is None else 1)
        if code != 0:
            error_info = {"type": "SystemExit", "message": str(exc.code)}
    except BaseException as exc:  # noqa: BLE001
        error_info = {"type": type(exc).__name__, "message": str(exc)}
        traceback.print_exc()
    finally:
        profiler.disable()
        sys.stdout = stdout_saved
        sys.stderr = stderr_saved

    entries = []
    try:
        stats = pstats.Stats(profiler).stats
        for key, values in stats.items():
            filename, lineno, funcname = key
            cc, nc, tt, ct, _callers = values
            if filename.startswith("<"):
                continue
            real = os.path.realpath(filename)
            if not real.startswith(sandbox_prefix):
                continue
            rel = real[len(sandbox_prefix):].replace(os.sep, "/")
            entries.append({
                "file": rel,
                "line": int(lineno),
                "func": str(funcname),
                "calls": int(nc),
                "primitive": float(tt),
                "cumulative": float(ct),
            })
    except Exception:
        entries = []
    entries.sort(key=lambda e: (-e["cumulative"], e["file"], e["line"]))

    try:
        with open(result_path, "w", encoding="utf-8") as fh:
            json.dump({
                "entries": entries,
                "error": error_info,
                "stderr": err.getvalue(),
                "stdout": captured.getvalue(),
            }, fh, ensure_ascii=False)
    except Exception:
        pass
    return 0


if __name__ == "__main__":
    sys.exit(main())

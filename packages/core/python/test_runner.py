#!/usr/bin/env python3
"""Runs Pythonia test functions without requiring pytest.

Reads {"root": "...", "tests": [{"module": "...", "name": "..."}]} from stdin.
Writes results JSON to the path given as argv[1]. Test stdout/stderr is left on
the process streams so the caller can show it separately.
"""
import importlib
import json
import os
import sys
import traceback


def run_one(root, test):
    sys.path.insert(0, root)
    try:
        mod = importlib.import_module(test["module"])
        fn = getattr(mod, test["name"])
        fn()
        return {"name": test["name"], "status": "passed"}
    except BaseException as exc:  # noqa: BLE001 - report AssertionError and others
        tb = traceback.format_exc()
        return {
            "name": test["name"],
            "status": "failed",
            "errorType": type(exc).__name__,
            "message": str(exc),
            "traceback": tb,
        }
    finally:
        if sys.path and sys.path[0] == root:
            sys.path.pop(0)


def main():
    result_path = sys.argv[1]
    data = json.loads(sys.stdin.read())
    root = data.get("root", "")
    tests = data.get("tests", [])
    results = []
    for t in tests:
        res = run_one(root, t)
        res["module"] = t.get("module")
        results.append(res)
    with open(result_path, "w", encoding="utf-8") as fh:
        json.dump({"results": results}, fh, ensure_ascii=False)
    return 0


if __name__ == "__main__":
    sys.exit(main())

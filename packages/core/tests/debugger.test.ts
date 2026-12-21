import { afterAll, describe, expect, test } from "bun:test";
import { createProjectIR, newFile, type ProjectIR } from "../src/ir";
import { debugProject } from "../src/debugger";
import { addSampleTestFile, collectTests, isTestFileName, addSampleTestFile as addSample } from "../src/testing";
import { runProjectTests } from "../src/testing-runner";
import { stopAllRuns } from "../src/runner";
import { exportProjectFiles, generatePyproject, generateReadme } from "../src/export";

afterAll(() => stopAllRuns());

function rawProject(code: string, id = "raw_s"): ProjectIR {
  const p = createProjectIR("p", "Debug Demo", "blank");
  const f = p.tree[0];
  if (f.kind === "file") f.body = [{ id, kind: "raw", code }];
  return p;
}

describe("test discovery and sample test file", () => {
  test("collects test files, functions and assert counts", () => {
    let p = createProjectIR("p", "Tests Demo", "blank");
    expect(collectTests(p).tests).toEqual([]);
    p = addSampleTestFile(p);
    const inv = collectTests(p);
    expect(inv.files.length).toBe(1);
    expect(inv.files[0].filePath).toBe("test_main.py");
    expect(inv.tests.map((t) => t.name)).toEqual(["test_addition", "test_text"]);
    expect(inv.assertCount).toBe(2);
    expect(inv.tests.every((t) => t.module === "test_main" && t.fileId === inv.files[0].fileId)).toBe(true);
    expect(inv.tests.every((t) => t.asserts === 1)).toBe(true);
    // second sample file gets a unique name
    const p2 = addSample(p);
    const paths = collectTests(p2).files.map((f) => f.filePath);
    expect(paths).toContain("test_main.py");
    expect(paths).toContain("test_main_2.py");
    expect(isTestFileName("test_x")).toBe(true);
    expect(isTestFileName("x_test")).toBe(true);
    expect(isTestFileName("main")).toBe(false);
  });

  test("pytest-ready export adds pytest config, dev dependency and README test section", () => {
    const plain = createProjectIR("p", "Plain", "blank");
    expect(generatePyproject(plain)).not.toContain("pytest");
    expect(generateReadme(plain)).not.toContain("pytest");
    const withTests = addSampleTestFile(plain);
    const files = exportProjectFiles(withTests, { includeMeta: false });
    expect(files.some((f) => f.path === "test_main.py" && f.content.includes("def test_addition():") && f.content.includes("assert 1 + 1 == 2"))).toBe(true);
    const pyproject = generatePyproject(withTests);
    expect(pyproject).toContain("[project.optional-dependencies]");
    expect(pyproject).toContain('dev = ["pytest>=8.0"]');
    expect(pyproject).toContain("[tool.pytest.ini_options]");
    expect(pyproject).toContain("testpaths");
    const readme = generateReadme(withTests);
    expect(readme).toContain("pytest -q");
    expect(readme).toContain("test_main.py");
  });
});

describe("test runner", () => {
  test("passes sample tests and reports zero failed", async () => {
    const p = addSampleTestFile(createProjectIR("p", "Tests", "blank"));
    const res = await runProjectTests(p);
    expect(res.ok).toBe(true);
    expect(res.total).toBe(2);
    expect(res.passed).toBe(2);
    expect(res.failed).toBe(0);
    expect(res.results.every((r) => r.status === "passed")).toBe(true);
  });

  test("failing assertion is reported with message and mapped frames", async () => {
    const p = createProjectIR("p", "Fail Test", "blank");
    const file = newFile("test_fail", [
      {
        id: "fn1", kind: "functiondef", name: "test_broken", params: [],
        body: [{
          id: "as1", kind: "assert",
          test: { id: "eq", kind: "compare", left: { id: "a", kind: "const", value: 1, ctype: "int" }, ops: ["=="], comparators: [{ id: "b", kind: "const", value: 2, ctype: "int" }] },
          msg: { id: "m", kind: "const", value: "one should be two", ctype: "str" },
        }],
      },
    ]);
    p.tree = [file];
    const res = await runProjectTests(p);
    expect(res.ok).toBe(false);
    expect(res.passed).toBe(0);
    expect(res.failed).toBe(1);
    const r = res.results[0];
    expect(r.status).toBe("failed");
    expect(r.errorType).toBe("AssertionError");
    expect(r.message).toContain("one should be two");
    expect(r.frames && r.frames.length > 0).toBe(true);
    expect(r.frames!.some((f) => f.nodeId === "as1" && f.path === "test_fail.py")).toBe(true);
  });

  test("test module can import project modules and use stdin-free logic", async () => {
    const p = createProjectIR("p", "Import Test", "blank");
    const math = newFile("calc", [
      { id: "f", kind: "functiondef", name: "add", params: [{ name: "a" }, { name: "b" }], body: [{ id: "r", kind: "return", value: { id: "b2", kind: "binop", op: "+", left: { id: "n1", kind: "name", name: "a" }, right: { id: "n2", kind: "name", name: "b" } } }] },
    ]);
    const tests = newFile("test_calc", [
      { id: "i", kind: "fromimport", module: "calc", names: [{ name: "add" }] },
      { id: "t", kind: "functiondef", name: "test_add", params: [], body: [{ id: "a", kind: "assert", test: { id: "c", kind: "compare", left: { id: "call", kind: "call", func: { id: "n", kind: "name", name: "add" }, args: [{ id: "x", kind: "const", value: 2, ctype: "int" }, { id: "y", kind: "const", value: 3, ctype: "int" }] }, ops: ["=="], comparators: [{ id: "z", kind: "const", value: 5, ctype: "int" }] } }] },
    ]);
    p.tree = [math, tests];
    const res = await runProjectTests(p);
    expect(res.ok).toBe(true);
    expect(res.passed).toBe(1);
  });

  test("no tests returns friendly no_tests error", async () => {
    const res = await runProjectTests(createProjectIR("p", "Empty", "blank"));
    expect(res.ok).toBe(false);
    expect(res.error).toBe("no_tests");
    expect(res.total).toBe(0);
  });
});

describe("visual trace debugger", () => {
  test("records steps, variables, stdout progress and maps lines to blocks", async () => {
    const p = createProjectIR("p", "Debug Trace", "blank");
    const f = p.tree[0];
    if (f.kind !== "file") throw new Error();
    f.body = [
      { id: "s_x", kind: "assign", targets: [{ id: "nx", kind: "name", name: "x" }], value: { id: "c5", kind: "const", value: 5, ctype: "int" } },
      { id: "s_y", kind: "assign", targets: [{ id: "ny", kind: "name", name: "y" }], value: { id: "mul", kind: "binop", op: "*", left: { id: "nx2", kind: "name", name: "x" }, right: { id: "c2", kind: "const", value: 2, ctype: "int" } } },
      { id: "s_p", kind: "expr", value: { id: "callp", kind: "call", func: { id: "np", kind: "name", name: "print" }, args: [{ id: "npy", kind: "name", name: "y" }] } },
    ];
    const res = await debugProject(p);
    expect(res.ok).toBe(true);
    expect(res.error).toBeNull();
    expect(res.truncated).toBe(false);
    expect(res.stdout.trim()).toBe("10");
    expect(res.steps.length).toBeGreaterThanOrEqual(3);
    expect(res.steps[0].filePath).toBe("main.py");
    expect(res.steps[0].fileId).toBe(f.id);
    expect(res.steps[0].nodeId).toBe("s_x");
    expect(res.steps[1].nodeId).toBe("s_y");
    expect(res.steps.some((s) => s.nodeId === "s_p")).toBe(true);
    // variables snapshot at the print line should include x=5 and y=10
    const printStep = res.steps.find((s) => s.nodeId === "s_p")!;
    expect(printStep.locals.x?.value).toBe("5");
    expect(printStep.locals.y?.value).toBe("10");
    expect(printStep.stdoutLength).toBe(0);
    expect(res.steps.length).toBeGreaterThanOrEqual(3);
  });

  test("runtime error stops trace with friendly error and mapped frame", async () => {
    const p = rawProject("print(1 / 0)", "raw_zero");
    const res = await debugProject(p);
    expect(res.ok).toBe(false);
    expect(res.error?.errorType).toBe("ZeroDivisionError");
    expect(res.error?.frames.some((f) => f.nodeId === "raw_zero")).toBe(true);
    expect(res.steps.some((s) => s.nodeId === "raw_zero")).toBe(true);
  });

  test("step limit truncates long-running traces", async () => {
    const p = rawProject("for i in range(1000):\n    x = i", "raw_loop");
    const res = await debugProject(p, { maxSteps: 12, timeoutMs: 5000 });
    expect(res.truncated).toBe(true);
    expect(res.steps.length).toBe(12);
    expect(res.error).toBeNull();
  });

  test("debugs selected nested file by module and supports stdin", async () => {
    const p = createProjectIR("p", "Debug Nested", "blank");
    const grad = (() => {
      const a = newProjectModule();
      return a;
    })();
    function newProjectModule() {
      const pkg = { id: "pkg1", kind: "package" as const, name: "app", children: [] as any[] };
      const sub = newFile("sub", [
        { id: "s_name", kind: "assign", targets: [{ id: "n", kind: "name", name: "name" }], value: { id: "c_in", kind: "call", func: { id: "n_in", kind: "name", name: "input" }, args: [{ id: "s_prompt", kind: "const", value: "Name? ", ctype: "str" }] } },
        { id: "s_print", kind: "expr", value: { id: "call_p", kind: "call", func: { id: "np", kind: "name", name: "print" }, args: [{ id: "n_name", kind: "name", name: "name" }] } },
      ]);
      pkg.children.push(sub);
      return { pkg, sub };
    }
    p.tree = [grad.pkg];
    const res = await debugProject(p, { fileId: grad.sub.id, stdin: "Ada\n" });
    expect(res.ok).toBe(true);
    expect(res.target).toBe("app.sub");
    expect(res.stdout).toContain("Name? Ada");
    expect(res.steps.some((s) => s.nodeId === "s_print")).toBe(true);
  });

  test("no file returns friendly error", async () => {
    const p = createProjectIR("p", "Empty", "blank");
    p.tree = [];
    const res = await debugProject(p);
    expect(res.ok).toBe(false);
    expect(res.error).toBeTruthy();
    expect(res.steps).toEqual([]);
  });
});

describe("testing CLI", () => {
  test("pythonia test runs sample tests and fails broken ones with frame info", () => {
    const { serializeProject } = require("../src/ir");
    const { writeFileSync, mkdtempSync } = require("node:fs");
    const { join } = require("node:path");
    const { tmpdir } = require("node:os");
    const dir = mkdtempSync(join(tmpdir(), "pythonia-testcli-"));
    const cli = join(import.meta.dir, "..", "src", "cli.ts");
    const passing = addSampleTestFile(createProjectIR("p", "Pass", "blank"));
    const goodPath = join(dir, "good.json");
    writeFileSync(goodPath, serializeProject(passing));
    const ok = Bun.spawnSync(["bun", "run", cli, "test", goodPath], { stdout: "pipe", stderr: "pipe" });
    expect(ok.exitCode).toBe(0);
    expect(ok.stdout.toString()).toContain("[PASS] test_main.py::test_addition");
    expect(ok.stdout.toString()).toContain("2 passed, 0 failed");

    const failing = createProjectIR("p", "Fail", "blank");
    failing.tree = [newFile("test_bad", [
      { id: "fn", kind: "functiondef", name: "test_no", params: [], body: [{ id: "as", kind: "assert", test: { id: "c", kind: "compare", left: { id: "a", kind: "const", value: 1, ctype: "int" }, ops: ["=="], comparators: [{ id: "b", kind: "const", value: 2, ctype: "int" }] } }] },
    ])];
    const badPath = join(dir, "bad.json");
    writeFileSync(badPath, serializeProject(failing));
    const bad = Bun.spawnSync(["bun", "run", cli, "test", badPath, "--fa"], { stdout: "pipe", stderr: "pipe" });
    expect(bad.exitCode).toBe(1);
    expect(bad.stdout.toString()).toContain("[FAIL] test_bad.py::test_no");
    expect(bad.stdout.toString()).toContain("test_bad.py:2");
    expect(bad.stdout.toString()).toContain("0 قبول، 1 رد");
  });
});

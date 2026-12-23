import { afterAll, describe, expect, test } from "bun:test";
import { createProjectIR, newFile, newFolder, type ProjectIR } from "../src/ir";
import { clearRunSessionsForTests, getRun, runProjectOnce, sendRunInput, startRun, stopAllRuns, stopRun } from "../src/runner";
import { buildFriendlyError, parseTraceback, timeoutError } from "../src/friendly-errors";

afterAll(() => stopAllRuns());

async function waitFor(id: string, pred: (r: NonNullable<ReturnType<typeof getRun>>) => boolean, ms = 6000) {
  const start = Date.now();
  while (Date.now() - start < ms) {
    const r = getRun(id, 0);
    if (r && pred(r)) return r;
    await Bun.sleep(40);
  }
  throw new Error("timed out waiting for run " + id + " state=" + JSON.stringify(getRun(id, 0)?.status));
}

function projectWithRaw(code: string, id = "s_raw"): ProjectIR {
  const p = createProjectIR("p", "Runner Test", "blank");
  const f = p.tree[0];
  if (f.kind === "file") f.body = [{ id, kind: "raw", code }];
  return p;
}

describe("runner: basics", () => {
  test("hello starter runs and exits 0 with stdout", async () => {
    const p = createProjectIR("p", "Hello", "hello");
    const res = await runProjectOnce(p);
    expect(res.status).toBe("exited");
    expect(res.exitCode).toBe(0);
    expect(res.error).toBeNull();
    expect(res.chunks.filter((c) => c.stream === "stdout").map((c) => c.text).join("")).toBe("Hello, world!\n");
  });

  test("stdin feeds input() for a greeter", async () => {
    const p = createProjectIR("p", "Greeter", "greeter");
    const res = await runProjectOnce(p, { stdin: "Ada\n" });
    expect(res.status).toBe("exited");
    expect(res.exitCode).toBe(0);
    const out = res.chunks.filter((c) => c.stream === "stdout").map((c) => c.text).join("");
    expect(out).toContain("What's your name?");
    expect(out).toContain("Hello, Ada! Nice to meet you.");
  });

  test("runs multi-file package projects with imports", async () => {
    const p = createProjectIR("p", "Multi", "blank");
    const app = newFolder("app", "package");
    const util = newFile("util", [
      { id: "f1", kind: "functiondef", name: "double", params: [{ name: "n" }], body: [{ id: "r1", kind: "return", value: { id: "b1", kind: "binop", op: "*", left: { id: "n1", kind: "name", name: "n" }, right: { id: "c1", kind: "const", value: 2, ctype: "int" } } }] },
    ]);
    app.children.push(util);
    const main = newFile("main", [
      { id: "i1", kind: "fromimport", module: "app.util", names: [{ name: "double" }] },
      { id: "s1", kind: "expr", value: { id: "c1", kind: "call", func: { id: "p1", kind: "name", name: "print" }, args: [{ id: "c2", kind: "call", func: { id: "d1", kind: "name", name: "double" }, args: [{ id: "n1", kind: "const", value: 21, ctype: "int" }] }] } },
    ]);
    p.tree = [app, main];
    const res = await runProjectOnce(p);
    expect(res.status).toBe("exited");
    expect(res.exitCode).toBe(0);
    expect(res.chunks.map((c) => c.text).join("")).toBe("42\n");
  });

  test("runs a selected nested file by module id", async () => {
    const p = createProjectIR("p", "Nested", "blank");
    const app = newFolder("app", "package");
    const sub = newFile("sub", [{ id: "s1", kind: "expr", value: { id: "c1", kind: "call", func: { id: "p1", kind: "name", name: "print" }, args: [{ id: "e1", kind: "const", value: "sub!", ctype: "str" }] } }]);
    app.children.push(sub);
    p.tree = [app, newFile("main")];
    const res = await runProjectOnce(p, { fileId: sub.id });
    expect(res.exitCode).toBe(0);
    expect(res.chunks.map((c) => c.text).join("")).toBe("sub!\n");
  });

  test("sandbox isolates cwd, HOME and ambient secrets", async () => {
    process.env.PYTHONIA_TEST_SECRET = "top-secret-value";
    const p = projectWithRaw('import os; print(os.getcwd()); print(os.environ.get("PYTHONIA_TEST_SECRET", "none")); print(os.environ.get("HOME", ""))');
    const res = await runProjectOnce(p);
    expect(res.exitCode).toBe(0);
    const lines = res.chunks.filter((c) => c.stream === "stdout").map((c) => c.text).join("").trim().split("\n");
    expect(lines[0]).toContain("pythonia-run-");
    expect(lines[1]).toBe("none");
    expect(lines[2]).toBe(lines[0]);
    delete process.env.PYTHONIA_TEST_SECRET;
  });
});

describe("runner: friendly errors and mapping", () => {
  test("ZeroDivisionError becomes a friendly EN/FA error mapped to the raw block", async () => {
    const p = projectWithRaw("print(1 / 0)", "raw_zero");
    const res = await runProjectOnce(p);
    expect(res.status).toBe("exited");
    expect(res.exitCode).not.toBe(0);
    expect(res.error).toBeTruthy();
    expect(res.error!.errorType).toBe("ZeroDivisionError");
    expect(res.error!.title.en).toContain("divide by zero");
    expect(res.error!.title.fa).toContain("صفر");
    expect(res.error!.hint.en.length).toBeGreaterThan(10);
    expect(res.error!.frames.length).toBe(1);
    expect(res.error!.frames[0].path).toBe("main.py");
    expect(res.error!.frames[0].fileId).toBe(p.tree[0].id);
    expect(res.error!.frames[0].nodeId).toBe("raw_zero");
    expect(res.error!.frames[0].line).toBe(1);
  });

  test("NameError mentions the unknown name and hints how to fix it", async () => {
    const p = projectWithRaw("print(missing_value)", "raw_name");
    const res = await runProjectOnce(p);
    expect(res.error?.errorType).toBe("NameError");
    expect(res.error?.detail.en).toContain("missing_value");
    expect(res.error?.detail.fa).toContain("missing_value");
    expect(res.error?.frames[0].nodeId).toBe("raw_name");
  });

  test("Nested line numbers in functions map to the innermost statement node", async () => {
    const p = createProjectIR("p", "MapErr", "blank");
    const f = p.tree[0];
    if (f.kind !== "file") throw new Error();
    f.body = [
      { id: "raw_fn", kind: "raw", code: "def boom():\n    x = 1 / 0\n    return x\n\nboom()" },
    ];
    const res = await runProjectOnce(p);
    expect(res.error?.errorType).toBe("ZeroDivisionError");
    // Raw statement emits multiple lines; the inner traceback frame points at
    // line 2 (x = 1 / 0), which belongs to raw_fn.
    const inner = res.error?.frames.find((f) => f.line === 2);
    expect(inner).toBeTruthy();
    expect(inner?.nodeId).toBe("raw_fn");
    expect(inner?.fileId).toBe(f.id);
  });

  test("SyntaxError becomes a friendly syntax message", async () => {
    const p = projectWithRaw("print(", "raw_syntax");
    const res = await runProjectOnce(p);
    expect(res.status).toBe("exited");
    expect(res.exitCode).not.toBe(0);
    expect(res.error).toBeTruthy();
    expect(["SyntaxError", "IndentationError"]).toContain(res.error!.errorType);
    expect(res.error!.title.en).toContain("read this code");
    expect(res.error!.title.fa.length).toBeGreaterThan(2);
  });

  test("parseTraceback handles chained/multi-frame output and sandbox-relative paths", () => {
    const stderr = `Traceback (most recent call last):
  File "/tmp/sbx/main.py", line 3, in <module>
    boom()
  File "/tmp/sbx/app/util.py", line 7, in boom
    return 1 / 0
ZeroDivisionError: division by zero
`;
    const parsed = parseTraceback(stderr)!;
    expect(parsed.errorType).toBe("ZeroDivisionError");
    expect(parsed.message).toBe("division by zero");
    expect(parsed.frames.length).toBe(2);
    const friendly = buildFriendlyError(stderr, "/tmp/sbx", (rel, line) => (rel === "main.py" ? { fileId: "f1", nodeId: "n1" } : { fileId: "f2", nodeId: "n2" }))!;
    expect(friendly.frames.map((f) => f.nodeId)).toEqual(["n1", "n2"]);
    expect(friendly.frames.map((f) => f.path)).toEqual(["main.py", "app/util.py"]);
    expect(parseTraceback("not a traceback at all")).toBeNull();
  });

  test("timeoutError has friendly EN and FA wording", () => {
    const e = timeoutError(1500);
    expect(e.title.en).toContain("too long");
    expect(e.title.fa).toContain("طول");
    expect(e.detail.en).toContain("1.5");
  });
});

describe("runner: sessions, input, stop, timeout, limits", () => {
  test("interactive session streams prompt, accepts input, and finishes", async () => {
    const p = createProjectIR("p", "Greeter", "greeter");
    const snap = startRun(p, { timeoutMs: 5000, interactive: true });
    expect(snap.status).toBe("running");
    await waitFor(snap.id, (r) => r.chunks.some((c) => c.text.includes("What's your name?")));
    const sent = sendRunInput(snap.id, "Grace");
    expect(sent.ok).toBe(true);
    const done = await waitFor(snap.id, (r) => r.status !== "running");
    expect(done.status).toBe("exited");
    expect(done.exitCode).toBe(0);
    const text = done.chunks.map((c) => c.text).join("");
    expect(text).toContain("Hello, Grace! Nice to meet you.");
    expect(done.chunks.some((c) => c.stream === "input" && c.text.includes("Grace"))).toBe(true);
    const incremental = getRun(snap.id, 0);
    expect(incremental?.nextSeq).toBeGreaterThan(0);
    expect(getRun(snap.id, incremental!.nextSeq)?.chunks.length).toBe(0);
  });

  test("stop kills a runaway loop and reports stopped", async () => {
    const p = projectWithRaw("while True: pass", "raw_loop");
    const snap = startRun(p, { timeoutMs: 8000, interactive: true });
    await Bun.sleep(250);
    const stopped = stopRun(snap.id);
    expect(stopped).toBeTruthy();
    const done = await waitFor(snap.id, (r) => r.status !== "running", 4000);
    expect(done.status).toBe("stopped");
    expect(done.error?.code).toBe("stopped");
  });

  test("timeout kills a runaway loop with a friendly timeout error", async () => {
    clearRunSessionsForTests();
    const p = projectWithRaw("while True: pass", "raw_loop");
    const start = Date.now();
    const res = await runProjectOnce(p, { timeoutMs: 450, interactive: false });
    const elapsed = Date.now() - start;
    expect(res.status).toBe("timeout");
    expect(res.error?.code).toBe("timeout");
    expect(res.error?.title.en).toContain("too long");
    expect(elapsed).toBeLessThan(4000);
    expect(elapsed).toBeGreaterThan(300);
  });

  test("output limit stops a printing loop", async () => {
    const p = projectWithRaw("while True: print('x' * 1000)", "raw_spam");
    const res = await runProjectOnce(p, { timeoutMs: 6000, interactive: false, maxOutputBytes: 20_000 });
    expect(res.status).toBe("failed");
    expect(res.error?.code).toBe("output_limit");
    expect(res.chunks.map((c) => c.text).join("").length).toBeLessThan(60_000);
  });

  test("missing file session fails with friendly no-files error", async () => {
    const p = createProjectIR("p", "Empty", "blank");
    p.tree = [];
    const res = await runProjectOnce(p);
    expect(res.status).toBe("failed");
    expect(res.error?.code).toBe("no_files");
    expect(res.error?.title.fa.length).toBeGreaterThan(2);
  });
});

describe("runner CLI", () => {
  test("pythonia run prints stdout and friendly errors with proper exit codes", () => {
    const hello = createProjectIR("p", "CliHello", "hello");
    const err = projectWithRaw("print(1 / 0)", "raw_cli_zero");
    const dir = require("node:fs").mkdtempSync(require("node:path").join(require("node:os").tmpdir(), "pythonia-runcli-"));
    const helloPath = require("node:path").join(dir, "hello.json");
    const errPath = require("node:path").join(dir, "err.json");
    require("node:fs").writeFileSync(helloPath, JSON.stringify(hello));
    require("node:fs").writeFileSync(errPath, JSON.stringify(err));
    const cli = require("node:path").join(import.meta.dir, "..", "src", "cli.ts");
    const ok = Bun.spawnSync(["bun", "run", cli, "run", helloPath], { stdout: "pipe", stderr: "pipe" });
    expect(ok.exitCode).toBe(0);
    expect(ok.stdout.toString()).toBe("Hello, world!\n");
    const bad = Bun.spawnSync(["bun", "run", cli, "run", errPath, "--fa"], { stdout: "pipe", stderr: "pipe" });
    expect(bad.exitCode).toBe(1);
    expect(bad.stderr.toString()).toContain("تقسیم بر صفر");
    expect(bad.stderr.toString()).toContain("raw_cli_zero");
  });
});

describe("runner newline normalization (cross-platform)", () => {
  test("CRLF split across chunks becomes LF and lone CR is preserved", async () => {
    const { createNewlineNormalizer } = await import("../src/runner");
    const n = createNewlineNormalizer();
    expect(n.push("Hello\r\nWorld\r")).toBe("Hello\nWorld");
    expect(n.push("\n")).toBe("\n");
    const m = createNewlineNormalizer();
    expect(m.push("a\r")).toBe("a");
    expect(m.push("b")).toBe("\rb");
    expect(m.flush()).toBe("");
    const k = createNewlineNormalizer();
    expect(k.push("x\r")).toBe("x");
    expect(k.flush()).toBe("\r");
  });
});

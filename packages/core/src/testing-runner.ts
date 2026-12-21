// Executes discovered test functions in a fresh sandbox (Node/Bun only).
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { exportProjectFiles } from "./export";
import { generateFileCodeMapped } from "./codegen";
import type { ProjectIR, TreeNode } from "./ir";
import { findPython } from "./python-discovery";
import { collectTests } from "./testing";
import { parseTraceback, relativeToSandbox } from "./friendly-errors";

export interface TestFrame {
  path: string;
  line: number;
  nodeId?: string;
}

export interface TestCaseResult {
  name: string;
  module: string;
  filePath: string;
  fileId: string;
  nodeId: string;
  status: "passed" | "failed";
  errorType?: string;
  message?: string;
  frames?: TestFrame[];
}

export interface RunTestsResult {
  ok: boolean;
  passed: number;
  failed: number;
  total: number;
  results: TestCaseResult[];
  stdout: string;
  stderr: string;
  durationMs: number;
  error?: string;
}

function findFileByPath(tree: TreeNode[], target: string): { id: string; body: any[] } | null {
  const walk = (nodes: TreeNode[], prefix: string): { id: string; body: any[] } | null => {
    for (const n of nodes) {
      if (n.kind === "file") {
        const p = prefix ? `${prefix}/${n.name}.py` : `${n.name}.py`;
        if (p === target) return { id: n.id, body: n.body };
      } else {
        const found = walk(n.children, prefix ? `${prefix}/${n.name}` : n.name);
        if (found) return found;
      }
    }
    return null;
  };
  return walk(tree, "");
}

export async function runProjectTests(project: ProjectIR, opts: { timeoutMs?: number } = {}): Promise<RunTestsResult> {
  const start = Date.now();
  const inventory = collectTests(project);
  if (inventory.tests.length === 0) {
    return { ok: false, passed: 0, failed: 0, total: 0, results: [], stdout: "", stderr: "", durationMs: Date.now() - start, error: "no_tests" };
  }
  const python = findPython();
  if (!python) {
    return { ok: false, passed: 0, failed: 0, total: inventory.tests.length, results: [], stdout: "", stderr: "", durationMs: Date.now() - start, error: "python_not_found" };
  }
  const sandbox = mkdtempSync(join(tmpdir(), "pythonia-tests-"));
  const resultPath = `${sandbox}.results.json`;
  try {
    for (const f of exportProjectFiles(project, { includeMeta: false })) {
      if (f.path.startsWith("/") || f.path.split("/").includes("..")) continue;
      const dest = join(sandbox, f.path);
      const { mkdirSync } = require("node:fs");
      mkdirSync(require("node:path").dirname(dest), { recursive: true });
      writeFileSync(dest, f.content, "utf8");
    }
    const payload = {
      root: sandbox,
      tests: inventory.tests.map((t) => ({ module: t.module, name: t.name })),
    };
    const helper = fileURLToPath(new URL("../python/test_runner.py", import.meta.url));
    const timeoutMs = opts.timeoutMs ?? 25_000;
    let proc: any;
    try {
      proc = Bun.spawn([python, helper, resultPath], {
        cwd: sandbox,
        stdin: "pipe",
        stdout: "pipe",
        stderr: "pipe",
        env: {
          PATH: process.env.PATH ?? "",
          HOME: sandbox,
          USERPROFILE: sandbox,
          TMPDIR: sandbox,
          TEMP: sandbox,
          TMP: sandbox,
          PYTHONIOENCODING: "utf-8",
          PYTHONUTF8: "1",
          PYTHONDONTWRITEBYTECODE: "1",
          SYSTEMROOT: process.env.SYSTEMROOT ?? "",
          WINDIR: process.env.WINDIR ?? "",
        },
      });
      proc.stdin.write(JSON.stringify(payload));
      proc.stdin.end();
    } catch (err) {
      return { ok: false, passed: 0, failed: inventory.tests.length, total: inventory.tests.length, results: [], stdout: "", stderr: "", durationMs: Date.now() - start, error: String((err as Error)?.message ?? err) };
    }
    let timedOut = false;
    const timer = setTimeout(() => { timedOut = true; try { proc.kill("SIGTERM"); } catch { /* ignore */ } setTimeout(() => { try { proc.kill("SIGKILL"); } catch { /* ignore */ } }, 600); }, timeoutMs);
    const outP = new Response(proc.stdout).text().catch(() => "");
    const errP = new Response(proc.stderr).text().catch(() => "");
    let exitCode = 0;
    try { exitCode = await proc.exited; } catch { exitCode = 1; }
    clearTimeout(timer);
    const [stdout, stderr] = await Promise.all([outP, errP]);
    if (timedOut) {
      return { ok: false, passed: 0, failed: inventory.tests.length, total: inventory.tests.length, results: [], stdout, stderr, durationMs: Date.now() - start, error: "timeout" };
    }
    if (!existsSync(resultPath)) {
      return { ok: false, passed: 0, failed: inventory.tests.length, total: inventory.tests.length, results: [], stdout, stderr, durationMs: Date.now() - start, error: "runner_failed" };
    }
    const raw = JSON.parse(readFileSync(resultPath, "utf8"));
    const byName = new Map<string, any>();
    for (const r of raw.results ?? []) byName.set(`${r.module}::${r.name}`, r);
    const results: TestCaseResult[] = inventory.tests.map((t) => {
      const r = byName.get(`${t.module}::${t.name}`);
      if (!r || r.status === "passed") {
        return { name: t.name, module: t.module, filePath: t.filePath, fileId: t.fileId, nodeId: t.nodeId, status: "passed" };
      }
      const frames: TestFrame[] = [];
      const parsed = parseTraceback(String(r.traceback ?? ""));
      if (parsed) {
        for (const f of parsed.frames) {
          const rel = relativeToSandbox(f.absPath, sandbox);
          if (rel === null) continue;
          const file = findFileByPath(project.tree, rel);
          let nodeId: string | undefined;
          if (file) {
            try {
              const mapped = generateFileCodeMapped(file as any);
              nodeId = mapped.lines[f.line - 1]?.nodeIds[0];
            } catch { /* ignore */ }
          }
          frames.push({ path: rel, line: f.line, ...(nodeId ? { nodeId } : {}) });
        }
      }
      return {
        name: t.name, module: t.module, filePath: t.filePath, fileId: t.fileId, nodeId: t.nodeId,
        status: "failed",
        errorType: r.errorType ?? "Error",
        message: r.message ?? "Test failed",
        frames,
      };
    });
    const passed = results.filter((r) => r.status === "passed").length;
    const failed = results.length - passed;
    return { ok: failed === 0 && exitCode === 0, passed, failed, total: results.length, results, stdout, stderr, durationMs: Date.now() - start };
  } catch (err) {
    return { ok: false, passed: 0, failed: inventory.tests.length, total: inventory.tests.length, results: [], stdout: "", stderr: "", durationMs: Date.now() - start, error: String((err as Error)?.message ?? err) };
  } finally {
    try { rmSync(sandbox, { recursive: true, force: true }); } catch { /* ignore */ }
    try { rmSync(resultPath, { force: true }); } catch { /* ignore */ }
  }
}

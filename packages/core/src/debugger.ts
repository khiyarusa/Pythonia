// Trace-based visual debugger (Node/Bun only).
// Runs the entry/selected file with a Python trace hook, collects user-code
// line steps with local variable snapshots and stdout progress, and maps each
// step back to its IR/block node id.

import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { exportProjectFiles } from "./export";
import { entryFile, generateFileCodeMapped } from "./codegen";
import type { FileNode, ProjectIR, TreeNode } from "./ir";
import { findPython } from "./python-discovery";
import { buildFriendlyError, makeFriendlyError, runnerError, timeoutError, type FriendlyError } from "./friendly-errors";

export interface DebugLocal {
  value: string;
  type: string;
}

export interface DebugStep {
  step: number;
  filePath: string;
  fileId?: string;
  line: number;
  func: string;
  nodeId?: string;
  locals: Record<string, DebugLocal>;
  stdoutLength: number;
}

export interface DebugResult {
  ok: boolean;
  steps: DebugStep[];
  stdout: string;
  stderr: string;
  truncated: boolean;
  error: FriendlyError | null;
  exitCode: number | null;
  durationMs: number;
  filePath?: string;
  target?: string;
}

function findFileByPath(tree: TreeNode[], target: string): { id: string; file: FileNode } | null {
  const walk = (nodes: TreeNode[], prefix: string): { id: string; file: FileNode } | null => {
    for (const n of nodes) {
      if (n.kind === "file") {
        const p = prefix ? `${prefix}/${n.name}.py` : `${n.name}.py`;
        if (p === target) return { id: n.id, file: n };
      } else {
        const found = walk(n.children, prefix ? `${prefix}/${n.name}` : n.name);
        if (found) return found;
      }
    }
    return null;
  };
  return walk(tree, "");
}

export async function debugProject(
  project: ProjectIR,
  opts: { fileId?: string; filePath?: string; maxSteps?: number; timeoutMs?: number; stdin?: string } = {},
): Promise<DebugResult> {
  const start = Date.now();
  let filePath = opts.filePath ?? null;
  if (!filePath && opts.fileId) {
    const node = (() => {
      const walk = (nodes: TreeNode[], prefix: string): string | null => {
        for (const n of nodes) {
          if (n.kind === "file" && n.id === opts.fileId) return prefix ? `${prefix}/${n.name}.py` : `${n.name}.py`;
          if (n.kind !== "file") {
            const p = walk(n.children, prefix ? `${prefix}/${n.name}` : n.name);
            if (p) return p;
          }
        }
        return null;
      };
      return walk(project.tree, "");
    })();
    filePath = node;
  }
  if (!filePath) filePath = entryFile(project);
  if (!filePath || !findFileByPath(project.tree, filePath)) {
    return {
      ok: false, steps: [], stdout: "", stderr: "", truncated: false,
      error: makeFriendlyError("no_files", "NoFiles", "No Python file to debug.", []),
      exitCode: null, durationMs: Date.now() - start,
    };
  }
  const python = findPython();
  if (!python) {
    return {
      ok: false, steps: [], stdout: "", stderr: "", truncated: false,
      error: makeFriendlyError("python_not_found", "PythonNotFound", "Python not found", []),
      exitCode: null, durationMs: Date.now() - start, filePath,
    };
  }

  const sandbox = mkdtempSync(join(tmpdir(), "pythonia-debug-"));
  const resultPath = `${sandbox}.trace.json`;
  const maxSteps = Math.min(Math.max(opts.maxSteps ?? 400, 1), 5000);
  const timeoutMs = Math.min(Math.max(opts.timeoutMs ?? 10_000, 200), 60_000);
  const mode = filePath.includes("/") ? "module" : "path";
  const target = mode === "module" ? filePath.replace(/\.py$/, "").replace(/\//g, ".") : filePath;

  const truncate = (s: string, n = 300_000) => (s.length > n ? s.slice(-n) : s);
  const resolveFrame = (relPath: string, line: number) => {
    const clean = relPath.replace(/\\/g, "/");
    const found = findFileByPath(project.tree, clean);
    if (!found) return null;
    try {
      const mapped = generateFileCodeMapped(found.file);
      return { fileId: found.id, nodeId: mapped.lines[line - 1]?.nodeIds[0] };
    } catch {
      return { fileId: found.id };
    }
  };

  try {
    for (const f of exportProjectFiles(project, { includeMeta: false })) {
      if (f.path.startsWith("/") || f.path.split("/").includes("..")) continue;
      const dest = join(sandbox, f.path);
      mkdirSync(dirname(dest), { recursive: true });
      writeFileSync(dest, f.content, "utf8");
    }
    const helper = fileURLToPath(new URL("../python/trace_runner.py", import.meta.url));
    let proc: any;
    try {
      proc = Bun.spawn([python, helper, sandbox, resultPath, String(maxSteps), mode, target], {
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
      try {
        if (opts.stdin !== undefined) proc.stdin.write(opts.stdin);
        proc.stdin.end();
      } catch { /* stdin closed */ }
    } catch (err) {
      return { ok: false, steps: [], stdout: "", stderr: "", truncated: false, error: runnerError(String((err as Error)?.message ?? err)), exitCode: null, durationMs: Date.now() - start, filePath };
    }
    let timedOut = false;
    const timer = setTimeout(() => { timedOut = true; try { proc.kill("SIGTERM"); } catch { /* ignore */ } setTimeout(() => { try { proc.kill("SIGKILL"); } catch { /* ignore */ } }, 600); }, timeoutMs);
    const outP = new Response(proc.stdout).text().catch(() => "");
    const errP = new Response(proc.stderr).text().catch(() => "");
    let exitCode: number | null = null;
    try { exitCode = await proc.exited; } catch { exitCode = null; }
    clearTimeout(timer);
    const [pipeOut, pipeErr] = await Promise.all([outP, errP]);
    const stderr = truncate(pipeErr);

    if (timedOut) {
      return {
        ok: false, steps: [], stdout: truncate(pipeOut), stderr, truncated: false,
        error: timeoutError(timeoutMs), exitCode, durationMs: Date.now() - start, filePath, target,
      };
    }
    if (!existsSync(resultPath)) {
      return {
        ok: false, steps: [], stdout: truncate(pipeOut), stderr, truncated: false,
        error: runnerError(stderr.trim().split("\n").slice(-1)[0] || "Debugger could not start."),
        exitCode, durationMs: Date.now() - start, filePath, target,
      };
    }
    const raw = JSON.parse(readFileSync(resultPath, "utf8"));
    const lineCache = new Map<string, string[]>();
    const steps: DebugStep[] = (raw.steps ?? []).map((s: any, idx: number) => {
      const filePathRel = String(s.file ?? "");
      const found = findFileByPath(project.tree, filePathRel);
      let nodeId: string | undefined;
      if (found) {
        try {
          let lines = lineCache.get(filePathRel);
          if (!lines) {
            lines = generateFileCodeMapped(found.file).lines.map((l) => l.nodeIds[0] ?? "");
            lineCache.set(filePathRel, lines);
          }
          nodeId = lines[Number(s.line) - 1] || undefined;
        } catch { /* ignore */ }
      }
      return {
        step: idx,
        filePath: filePathRel,
        fileId: found?.id,
        line: Number(s.line ?? 1),
        func: String(s.func ?? "<module>"),
        nodeId,
        locals: s.locals && typeof s.locals === "object" ? s.locals : {},
        stdoutLength: Number(s.stdoutLength ?? 0),
      };
    });
    let error: FriendlyError | null = null;
    if (raw.error) {
      const fromStderr = buildFriendlyError(stderr, sandbox, resolveFrame);
      if (fromStderr) error = fromStderr;
      else {
        error = makeFriendlyError(
          "python_error",
          String(raw.error.type ?? "Error"),
          String(raw.error.message ?? ""),
          [],
        );
      }
    } else if (exitCode !== null && exitCode !== 0) {
      error = buildFriendlyError(stderr, sandbox, resolveFrame) ?? runnerError("Program exited with code " + exitCode);
    }
    return {
      ok: !error,
      steps,
      stdout: String(raw.stdout ?? pipeOut),
      stderr,
      truncated: !!raw.truncated,
      error,
      exitCode,
      durationMs: Date.now() - start,
      filePath,
      target,
    };
  } catch (err) {
    return { ok: false, steps: [], stdout: "", stderr: "", truncated: false, error: runnerError(String((err as Error)?.message ?? err)), exitCode: null, durationMs: Date.now() - start, filePath };
  } finally {
    try { rmSync(sandbox, { recursive: true, force: true }); } catch { /* ignore */ }
    try { rmSync(resultPath, { force: true }); } catch { /* ignore */ }
  }
}

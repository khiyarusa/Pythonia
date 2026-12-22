// Beginner-friendly profiler (Bun/Node only). Runs the active file under
// CPython cProfile and reports project-local functions sorted by cumulative time.

import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { exportProjectFiles } from "./export";
import { entryFile, generateFileCodeMapped } from "./codegen";
import type { FileNode, ProjectIR, TreeNode } from "./ir";
import { findPython } from "./python-discovery";
import { buildFriendlyError, makeFriendlyError, runnerError, timeoutError, type FriendlyError } from "./friendly-errors";

export interface ProfileEntry {
  file: string;
  line: number;
  func: string;
  calls: number;
  primitive: number;
  cumulative: number;
  nodeId?: string;
  percent: number;
}

export interface ProfileResult {
  ok: boolean;
  entries: ProfileEntry[];
  totalCumulative: number;
  error: FriendlyError | null;
  exitCode: number | null;
  durationMs: number;
  filePath?: string;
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

export async function profileProject(
  project: ProjectIR,
  opts: { fileId?: string; filePath?: string; timeoutMs?: number } = {},
): Promise<ProfileResult> {
  const start = Date.now();
  let filePath = opts.filePath ?? null;
  if (!filePath && opts.fileId) {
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
    filePath = walk(project.tree, "");
  }
  if (!filePath) filePath = entryFile(project);
  if (!filePath || !findFileByPath(project.tree, filePath)) {
    return {
      ok: false, entries: [], totalCumulative: 0,
      error: makeFriendlyError("no_files", "NoFiles", "No Python file to profile.", []),
      exitCode: null, durationMs: Date.now() - start,
    };
  }
  const python = findPython();
  if (!python) {
    return {
      ok: false, entries: [], totalCumulative: 0,
      error: makeFriendlyError("python_not_found", "PythonNotFound", "Python not found", []),
      exitCode: null, durationMs: Date.now() - start, filePath,
    };
  }

  const sandbox = mkdtempSync(join(tmpdir(), "pythonia-profile-"));
  const resultPath = `${sandbox}.profile.json`;
  const timeoutMs = Math.min(Math.max(opts.timeoutMs ?? 10_000, 200), 60_000);
  const mode = filePath.includes("/") ? "module" : "path";
  const target = mode === "module" ? filePath.replace(/\.py$/, "").replace(/\//g, ".") : filePath;

  const truncate = (s: string, n = 200_000) => (s.length > n ? s.slice(-n) : s);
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
    const helper = fileURLToPath(new URL("../python/profile_runner.py", import.meta.url));
    let proc: any;
    try {
      proc = Bun.spawn([python, helper, sandbox, resultPath, mode, target], {
        cwd: sandbox,
        stdin: "ignore",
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
    } catch (err) {
      return { ok: false, entries: [], totalCumulative: 0, error: runnerError(String((err as Error)?.message ?? err)), exitCode: null, durationMs: Date.now() - start, filePath };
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
        ok: false, entries: [], totalCumulative: 0, error: timeoutError(timeoutMs),
        exitCode, durationMs: Date.now() - start, filePath,
      };
    }
    if (!existsSync(resultPath)) {
      const fromOut = buildFriendlyError(pipeOut + "\n" + stderr, sandbox, resolveFrame);
      return {
        ok: false, entries: [], totalCumulative: 0,
        error: fromOut ?? runnerError(stderr.trim().split("\n").slice(-1)[0] || pipeOut.trim().split("\n").slice(-1)[0] || "The profiler could not start."),
        exitCode, durationMs: Date.now() - start, filePath,
      };
    }
    const raw = JSON.parse(readFileSync(resultPath, "utf8"));
    const lineCache = new Map<string, string[]>();
    const nodeFor = (file: string, line: number): string | undefined => {
      const found = findFileByPath(project.tree, file);
      if (!found) return undefined;
      try {
        let lines = lineCache.get(file);
        if (!lines) {
          lines = generateFileCodeMapped(found.file).lines.map((l) => l.nodeIds[0] ?? "");
          lineCache.set(file, lines);
        }
        return lines[line - 1] || undefined;
      } catch {
        return undefined;
      }
    };
    const rawEntries: any[] = Array.isArray(raw.entries) ? raw.entries : [];
    const entries: ProfileEntry[] = rawEntries
      .filter((e) => e && typeof e.file === "string" && typeof e.func === "string")
      .slice(0, 120)
      .map((e) => ({
        file: String(e.file),
        line: Number(e.line) || 1,
        func: String(e.func),
        calls: Math.max(0, Number(e.calls) || 0),
        primitive: Math.max(0, Number(e.primitive) || 0),
        cumulative: Math.max(0, Number(e.cumulative) || 0),
        nodeId: nodeFor(String(e.file), Number(e.line) || 1),
        percent: 0,
      }));
    const totalCumulative = entries.reduce((m, e) => Math.max(m, e.cumulative), 0);
    for (const e of entries) e.percent = totalCumulative > 0 ? Math.round((e.cumulative / totalCumulative) * 1000) / 10 : 0;
    entries.sort((a, b) => b.cumulative - a.cumulative || a.func.localeCompare(b.func));

    let error: FriendlyError | null = null;
    if (raw.error) {
      const fromErr = buildFriendlyError(raw.stderr || pipeOut + "\n" + stderr, sandbox, resolveFrame);
      error = fromErr ?? makeFriendlyError(
        "python_error",
        String(raw.error.type ?? "Error"),
        String(raw.error.message ?? ""),
        [],
      );
    } else if (exitCode !== null && exitCode !== 0) {
      error = buildFriendlyError(stderr, sandbox, resolveFrame) ?? runnerError("Program exited with code " + exitCode);
    }
    return {
      ok: !error,
      entries,
      totalCumulative,
      error,
      exitCode,
      durationMs: Date.now() - start,
      filePath,
    };
  } catch (err) {
    return { ok: false, entries: [], totalCumulative: 0, error: runnerError(String((err as Error)?.message ?? err)), exitCode: null, durationMs: Date.now() - start, filePath };
  } finally {
    try { rmSync(sandbox, { recursive: true, force: true }); } catch { /* ignore */ }
    try { rmSync(resultPath, { force: true }); } catch { /* ignore */ }
  }
}

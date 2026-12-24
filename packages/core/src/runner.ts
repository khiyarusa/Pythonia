// Sandboxed-ish local Python runner (Bun/Node only; the browser UI calls the
// local API server). Runs each execution in a fresh temp folder with a minimal
// environment, capture streaming, stdin input, stop, timeout, output limit, and
// traceback-to-block mapping.

import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync, realpathSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { findPython, resetPythonCache } from "./python-discovery";
import { projectVenvPython } from "./packages-manager";
import { exportProjectFiles } from "./export";
import { generateFileCodeMapped, entryFile } from "./codegen";
import type { FileNode, ProjectIR, TreeNode } from "./ir";
import {
  buildFriendlyError,
  makeFriendlyError,
  outputLimitError,
  pythonNotFoundError,
  runnerError,
  stoppedError,
  timeoutError,
  type FriendlyError,
} from "./friendly-errors";

export type RunStatus = "running" | "exited" | "stopped" | "timeout" | "failed";
export type ChunkStream = "stdout" | "stderr" | "input" | "system";

export interface RunChunk {
  seq: number;
  stream: ChunkStream;
  text: string;
  ts: number;
}

export interface RunSnapshot {
  id: string;
  status: RunStatus;
  exitCode: number | null;
  error: FriendlyError | null;
  startedAt: number;
  endedAt?: number;
  durationMs?: number;
  timeoutMs: number;
  filePath?: string;
  killedBy?: "timeout" | "stopped" | "output" | null;
}

export interface RunResult extends RunSnapshot {
  chunks: RunChunk[];
}

export interface StartRunOptions {
  fileId?: string;
  filePath?: string;
  stdin?: string;
  timeoutMs?: number;
  interactive?: boolean;
  maxOutputBytes?: number;
}

interface InternalSession {
  snapshot: RunSnapshot;
  chunks: RunChunk[];
  seq: number;
  stdoutRaw: string;
  stderrRaw: string;
  outputBytes: number;
  outChunkBytes: number;
  maxOutputBytes: number;
  timeoutTimer?: ReturnType<typeof setTimeout>;
  killTimer?: ReturnType<typeof setTimeout>;
  sandbox: string;
  proc: any;
  stdinSink: any;
  stdinClosed: boolean;
  killedBy: "timeout" | "stopped" | "output" | null;
  finalized: boolean;
  done: Promise<void>;
  resolveDone: () => void;
  project: ProjectIR;
}

const sessions = new Map<string, InternalSession>();
const MAX_SESSIONS = 60;
const DEFAULT_TIMEOUT_MS = 10_000;
const DEFAULT_MAX_OUTPUT = 512 * 1024;

export { findPython } from "./python-discovery";

function resetPythonCacheForTests(): void {
  resetPythonCache();
}

function newRunId(): string {
  return `run_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function snapshotOf(s: InternalSession): RunSnapshot {
  return { ...s.snapshot };
}

function pruneSessions(): void {
  if (sessions.size <= MAX_SESSIONS) return;
  const finished = [...sessions.values()].filter((s) => s.finalized).sort((a, b) => (a.snapshot.endedAt ?? 0) - (b.snapshot.endedAt ?? 0));
  while (sessions.size > MAX_SESSIONS && finished.length) {
    const old = finished.shift()!;
    sessions.delete(old.snapshot.id);
  }
}

/** Normalizes CRLF output from Windows Python pipes into LF across chunk splits. */
export function createNewlineNormalizer() {
  let pendingCR = "";
  return {
    push(text: string): string {
      if (!text) return "";
      let input = pendingCR + text;
      pendingCR = "";
      if (input.endsWith("\r")) {
        pendingCR = "\r";
        input = input.slice(0, -1);
      }
      return input.replace(/\r\n/g, "\n");
    },
    flush(): string {
      const out = pendingCR;
      pendingCR = "";
      return out;
    },
  };
}

function addChunk(s: InternalSession, stream: ChunkStream, text: string): void {
  if (!text) return;
  const isOutput = stream === "stdout" || stream === "stderr";
  if (s.killedBy === "output" && isOutput) return;
  let truncated = false;
  if (isOutput) {
    // Enforce the output cap strictly: never push bytes past the budget, even
    // when the child flushes a huge chunk before the kill lands (BUG-049).
    const remaining = s.maxOutputBytes - s.outputBytes;
    if (remaining <= 0) {
      if (s.snapshot.status === "running" && !s.killedBy) {
        s.killedBy = "output";
        killChild(s);
      }
      return;
    }
    const bytes = new TextEncoder().encode(text);
    if (bytes.length > remaining) {
      text = new TextDecoder().decode(bytes.slice(0, remaining));
      s.outChunkBytes = remaining;
      truncated = true;
    } else {
      s.outChunkBytes = bytes.length;
    }
  }
  s.seq += 1;
  s.chunks.push({ seq: s.seq, stream, text, ts: Date.now() });
  if (stream === "stdout") s.stdoutRaw += text;
  else if (stream === "stderr") s.stderrRaw += text;
  // Keep raw buffers bounded for traceback parsing.
  if (s.stdoutRaw.length > 400_000) s.stdoutRaw = s.stdoutRaw.slice(-200_000);
  if (s.stderrRaw.length > 400_000) s.stderrRaw = s.stderrRaw.slice(-200_000);
  if (isOutput) {
    s.outputBytes += s.outChunkBytes || 0;
    if ((truncated || s.outputBytes >= s.maxOutputBytes) && s.snapshot.status === "running" && !s.killedBy) {
      s.killedBy = "output";
      killChild(s);
    }
  }
}

function killChild(s: InternalSession): void {
  try {
    if (process.platform === "win32") {
      // Best-effort tree termination on Windows.
      try {
        Bun.spawnSync(["taskkill", "/pid", String(s.proc.pid), "/T", "/F"], { stdout: "ignore", stderr: "ignore" });
      } catch { /* ignore */ }
    }
    s.proc.kill("SIGTERM");
  } catch { /* already exited */ }
  if (!s.killTimer) {
    s.killTimer = setTimeout(() => {
      try { s.proc.kill("SIGKILL"); } catch { /* ignore */ }
    }, 700);
  }
}

function projectFilePath(tree: TreeNode[], fileId: string): string | null {
  const walk = (nodes: TreeNode[], prefix: string): string | null => {
    for (const n of nodes) {
      if (n.id === fileId && n.kind === "file") return prefix ? `${prefix}/${n.name}.py` : `${n.name}.py`;
      if (n.kind !== "file") {
        const found = walk(n.children, prefix ? `${prefix}/${n.name}` : n.name);
        if (found) return found;
      }
    }
    return null;
  };
  return walk(tree, "");
}

function findFileByPath(tree: TreeNode[], target: string): FileNode | null {
  const walk = (nodes: TreeNode[], prefix: string): FileNode | null => {
    for (const n of nodes) {
      if (n.kind === "file") {
        const p = prefix ? `${prefix}/${n.name}.py` : `${n.name}.py`;
        if (p === target) return n;
      } else {
        const found = walk(n.children, prefix ? `${prefix}/${n.name}` : n.name);
        if (found) return found;
      }
    }
    return null;
  };
  return walk(tree, "");
}

function buildFrameResolver(project: ProjectIR, sandbox: string) {
  return (relPath: string, line: number) => {
    const clean = relPath.replace(/\\/g, "/");
    const file = findFileByPath(project.tree, clean);
    if (!file) return null;
    try {
      const mapped = generateFileCodeMapped(file);
      const nodeId = mapped.lines[line - 1]?.nodeIds[0];
      return { fileId: file.id, nodeId };
    } catch {
      return { fileId: file.id };
    }
  };
}

function finalize(s: InternalSession, exitCode: number | null): void {
  if (s.finalized) return;
  s.finalized = true;
  if (s.timeoutTimer) clearTimeout(s.timeoutTimer);
  if (s.killTimer) clearTimeout(s.killTimer);
  const now = Date.now();
  s.snapshot.endedAt = now;
  s.snapshot.durationMs = now - s.snapshot.startedAt;
  s.snapshot.exitCode = exitCode;
  s.snapshot.killedBy = s.killedBy;

  if (s.killedBy === "timeout") {
    s.snapshot.status = "timeout";
    s.snapshot.error = timeoutError(s.snapshot.timeoutMs);
  } else if (s.killedBy === "stopped") {
    s.snapshot.status = "stopped";
    s.snapshot.error = stoppedError();
  } else if (s.killedBy === "output") {
    s.snapshot.status = "failed";
    s.snapshot.error = outputLimitError();
  } else if (exitCode === 0) {
    s.snapshot.status = "exited";
    s.snapshot.error = null;
  } else {
    s.snapshot.status = "exited";
    s.snapshot.error = buildFriendlyError(s.stderrRaw, s.sandbox, buildFrameResolver(s.project, s.sandbox));
    if (!s.snapshot.error) {
      s.snapshot.status = "failed";
      s.snapshot.error = runnerError(s.stderrRaw.trim().split("\n").slice(-1)[0] || "Python stopped unexpectedly.");
    }
  }
  // Clean up the temporary sandbox.
  try {
    if (s.sandbox && existsSync(s.sandbox)) rmSync(s.sandbox, { recursive: true, force: true });
  } catch { /* best effort */ }
  s.resolveDone();
  pruneSessions();
}

export function startRun(project: ProjectIR, opts: StartRunOptions = {}): RunSnapshot {
  const id = newRunId();
  const timeoutMs = Math.min(Math.max(opts.timeoutMs ?? DEFAULT_TIMEOUT_MS, 100), 120_000);
  const interactive = opts.interactive ?? true;
  // Canonical path: on macOS tmpdir() is /var/... but Python resolves
  // os.getcwd()/traceback paths to /private/var/..., so keep every path equal.
  let sandbox = mkdtempSync(join(tmpdir(), "pythonia-run-"));
  try { sandbox = realpathSync(sandbox); } catch { /* keep raw path */ }
  let resolveDone!: () => void;
  const done = new Promise<void>((res) => { resolveDone = res; });
  const snapshot: RunSnapshot = {
    id,
    status: "running",
    exitCode: null,
    error: null,
    startedAt: Date.now(),
    timeoutMs,
    killedBy: null,
  };
  const session: InternalSession = {
    snapshot,
    chunks: [],
    seq: 0,
    stdoutRaw: "",
    stderrRaw: "",
    outputBytes: 0,
    outChunkBytes: 0,
    maxOutputBytes: opts.maxOutputBytes ?? DEFAULT_MAX_OUTPUT,
    sandbox,
    proc: null,
    stdinSink: null,
    stdinClosed: false,
    killedBy: null,
    finalized: false,
    done,
    resolveDone,
    project,
  };
  sessions.set(id, session);

  // Resolve target file path.
  let filePath: string | null = opts.filePath ?? null;
  if (!filePath && opts.fileId) filePath = projectFilePath(project.tree, opts.fileId);
  if (!filePath) filePath = entryFile(project);
  if (!filePath || !findFileByPath(project.tree, filePath)) {
    snapshot.status = "failed";
    snapshot.error = makeFriendlyError("no_files", "NoFiles", "There is no Python file to run yet.", []);
    snapshot.error.title = { en: "Nothing to run yet", fa: "هنوز چیزی برای اجرا نیست" };
    snapshot.error.detail = {
      en: "Add a File block with some blocks inside, then press Run.",
      fa: "یک بلوک فایل با چند بلوک داخلش اضافه کن، بعد دکمه اجرا را بزن.",
    };
    snapshot.error.hint = {
      en: "Go to the Block tree on the left and press + File.",
      fa: "به درخت بلوک‌ها در سمت چپ برو و دکمه + فایل را بزن.",
    };
    snapshot.endedAt = Date.now();
    snapshot.durationMs = 0;
    session.finalized = true;
    try { rmSync(sandbox, { recursive: true, force: true }); } catch { /* ignore */ }
    session.resolveDone();
    return snapshotOf(session);
  }
  snapshot.filePath = filePath;

  // Write the exported project into the fresh sandbox.
  try {
    const files = exportProjectFiles(project, { includeMeta: false });
    for (const f of files) {
      if (f.path.startsWith("/") || f.path.split("/").includes("..")) continue;
      const dest = join(sandbox, f.path);
      mkdirSync(dirname(dest), { recursive: true });
      writeFileSync(dest, f.content, "utf8");
    }
  } catch (err) {
    snapshot.status = "failed";
    snapshot.error = runnerError(String((err as Error)?.message ?? err));
    snapshot.endedAt = Date.now();
    snapshot.durationMs = 0;
    session.finalized = true;
    try { rmSync(sandbox, { recursive: true, force: true }); } catch { /* ignore */ }
    session.resolveDone();
    return snapshotOf(session);
  }

  const python = projectVenvPython(project.id) ?? findPython();
  if (!python) {
    snapshot.status = "failed";
    snapshot.error = pythonNotFoundError();
    snapshot.endedAt = Date.now();
    snapshot.durationMs = 0;
    session.finalized = true;
    try { rmSync(sandbox, { recursive: true, force: true }); } catch { /* ignore */ }
    session.resolveDone();
    return snapshotOf(session);
  }

  const baseEnv: Record<string, string> = {
    PATH: process.env.PATH ?? "",
    HOME: sandbox,
    USERPROFILE: sandbox,
    TMPDIR: sandbox,
    TEMP: sandbox,
    TMP: sandbox,
    PYTHONIOENCODING: "utf-8",
    PYTHONUTF8: "1",
    PYTHONDONTWRITEBYTECODE: "1",
    PYTHONUNBUFFERED: "1",
    PYTHONHASHSEED: "0",
    LANG: "C.UTF-8",
    LC_ALL: "C.UTF-8",
  };
  for (const key of ["SYSTEMROOT", "SYSTEMDRIVE", "WINDIR", "PATHEXT", "COMSPEC"]) {
    if (process.env[key]) baseEnv[key] = process.env[key]!;
  }

  const modulePath = filePath.includes("/") ? filePath.replace(/\.py$/, "").replace(/\//g, ".") : null;
  const args = modulePath
    ? [python, "-u", "-s", "-m", modulePath]
    : [python, "-u", "-s", filePath];

  try {
    const proc = Bun.spawn(args, {
      cwd: sandbox,
      env: baseEnv,
      stdin: "pipe",
      stdout: "pipe",
      stderr: "pipe",
    });
    session.proc = proc;
    session.stdinSink = proc.stdin;

    const decoderOut = new TextDecoder();
    const decoderErr = new TextDecoder();
    const newlineOut = createNewlineNormalizer();
    const newlineErr = createNewlineNormalizer();
    const pump = async (stream: ReadableStream<Uint8Array>, which: "stdout" | "stderr") => {
      const reader = stream.getReader();
      const newline = which === "stdout" ? newlineOut : newlineErr;
      try {
        while (true) {
          const { done: d, value } = await reader.read();
          if (d) break;
          const text = (which === "stdout" ? decoderOut : decoderErr).decode(value, { stream: true });
          const normalized = newline.push(text);
          if (normalized) addChunk(session, which, normalized);
        }
        const tail = (which === "stdout" ? decoderOut : decoderErr).decode();
        const normalizedTail = newline.push(tail) + newline.flush();
        if (normalizedTail) addChunk(session, which, normalizedTail);
      } catch { /* stream closed by kill */ }
    };
    const outPump = pump(proc.stdout as ReadableStream<Uint8Array>, "stdout");
    const errPump = pump(proc.stderr as ReadableStream<Uint8Array>, "stderr");

    // Timeout guard.
    session.timeoutTimer = setTimeout(() => {
      if (session.snapshot.status !== "running" || session.finalized) return;
      session.killedBy = "timeout";
      addChunk(session, "system", `\n[stopped after ${Math.round(timeoutMs / 100) / 10}s timeout]\n`);
      killChild(session);
    }, timeoutMs);

    // Seed stdin.
    const writeInitial = async () => {
      try {
        if (!session.stdinSink) return;
        if (opts.stdin !== undefined && opts.stdin !== "") {
          const text = opts.stdin.endsWith("\n") ? opts.stdin : opts.stdin + "\n";
          session.stdinSink.write(text);
          await session.stdinSink.flush();
        }
        if (!interactive) {
          session.stdinSink.end();
          session.stdinClosed = true;
        }
      } catch { /* stdin may already be closed */ }
    };
    void writeInitial();

    proc.exited.then(async (code: number) => {
      try { await Promise.all([outPump, errPump]); } catch { /* ignore */ }
      finalize(session, typeof code === "number" ? code : null);
    }).catch((err: unknown) => {
      if (!session.finalized) {
        snapshot.status = "failed";
        snapshot.error = runnerError(String((err as Error)?.message ?? err));
        finalize(session, null);
      }
    });
  } catch (err) {
    snapshot.status = "failed";
    snapshot.error = runnerError(String((err as Error)?.message ?? err));
    snapshot.endedAt = Date.now();
    snapshot.durationMs = 0;
    session.finalized = true;
    try { rmSync(sandbox, { recursive: true, force: true }); } catch { /* ignore */ }
    session.resolveDone();
  }

  return snapshotOf(session);
}

export function getRun(id: string, since = 0): (RunSnapshot & { chunks: RunChunk[]; nextSeq: number }) | null {
  const s = sessions.get(id);
  if (!s) return null;
  const chunks = s.chunks.filter((c) => c.seq > since);
  return { ...snapshotOf(s), chunks, nextSeq: s.seq };
}

export function sendRunInput(id: string, text: string): { ok: boolean; error?: string } {
  const s = sessions.get(id);
  if (!s) return { ok: false, error: "not_found" };
  if (s.snapshot.status !== "running" || s.stdinClosed || !s.stdinSink) return { ok: false, error: "not_running" };
  const line = text.replace(/\r?\n$/, "");
  try {
    s.stdinSink.write(line + "\n");
    s.stdinSink.flush?.();
    addChunk(s, "input", line + "\n");
    return { ok: true };
  } catch {
    return { ok: false, error: "write_failed" };
  }
}

export function stopRun(id: string): RunSnapshot | null {
  const s = sessions.get(id);
  if (!s) return null;
  if (s.snapshot.status === "running" && !s.finalized) {
    s.killedBy = "stopped";
    killChild(s);
  }
  return snapshotOf(s);
}

export async function runProjectOnce(project: ProjectIR, opts: StartRunOptions = {}): Promise<RunResult> {
  const started = startRun(project, { ...opts, interactive: opts.interactive ?? false });
  const session = sessions.get(started.id);
  if (session) await session.done;
  const final = getRun(started.id, 0);
  if (!final) return { ...started, chunks: [] };
  const { chunks, nextSeq: _nextSeq, ...snap } = final;
  return { ...snap, chunks };
}

/** Stops every running session (used by server shutdown and tests). */
export function stopAllRuns(): void {
  for (const s of sessions.values()) {
    if (s.snapshot.status === "running" && !s.finalized) {
      s.killedBy = "stopped";
      killChild(s);
    }
  }
}

export function clearRunSessionsForTests(): void {
  sessions.clear();
  resetPythonCacheForTests();
}

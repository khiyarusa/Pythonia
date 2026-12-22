// Persistent Python REPL sessions for the block playground (Bun/Node only).
// Each session spawns one lightweight helper process in a fresh temp folder
// and keeps variables alive between evaluations.

import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { findPython } from "./python-discovery";

export interface ReplError {
  type: string;
  message: string;
  line: number | null;
}

export interface ReplVariable {
  type: string;
  value: string;
}

export interface ReplEvalResult {
  ok: boolean;
  stdout: string;
  stderr: string;
  result: string | null;
  error: ReplError | null;
  variables: Record<string, ReplVariable>;
  durationMs: number;
}

export interface ReplSession {
  id: string;
  sandbox: string;
  proc: any;
  closed: boolean;
  seq: number;
  buffer: string;
  pending: Map<number, { resolve: (value: ReplEvalResult) => void; timer: ReturnType<typeof setTimeout> }>;
}

const sessions = new Map<string, ReplSession>();
const MAX_SESSIONS = 12;

function newId(): string {
  return `repl_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function failResult(type: string, message: string, ms = 0): ReplEvalResult {
  return {
    ok: false, stdout: "", stderr: "", result: null,
    error: { type, message, line: null }, variables: {}, durationMs: ms,
  };
}

function settle(session: ReplSession, response: any) {
  const id = Number(response?.id);
  const pending = session.pending.get(id);
  if (!pending) return;
  clearTimeout(pending.timer);
  session.pending.delete(id);
  pending.resolve({
    ok: !!response?.ok,
    stdout: String(response?.stdout ?? ""),
    stderr: String(response?.stderr ?? ""),
    result: response?.result === null || response?.result === undefined ? null : String(response.result),
    error: response?.error && typeof response.error === "object"
      ? {
          type: String(response.error.type ?? "Error"),
          message: String(response.error.message ?? ""),
          line: typeof response.error.line === "number" ? response.error.line : null,
        }
      : null,
    variables: response?.variables && typeof response.variables === "object" ? response.variables : {},
    durationMs: 0,
  });
}

function readLoop(session: ReplSession) {
  const proc = session.proc;
  if (!proc?.stdout) return;
  const reader = (proc.stdout as ReadableStream<Uint8Array>).getReader();
  const decoder = new TextDecoder();
  let closed = false;
  (async () => {
    try {
      while (!closed) {
        const { value, done } = await reader.read();
        if (done) break;
        session.buffer += decoder.decode(value, { stream: true });
        let idx: number;
        while ((idx = session.buffer.indexOf("\n")) >= 0) {
          const line = session.buffer.slice(0, idx).trim();
          session.buffer = session.buffer.slice(idx + 1);
          if (!line) continue;
          try {
            settle(session, JSON.parse(line));
          } catch { /* ignore malformed helper line */ }
        }
      }
    } catch { /* stream closed */ }
    closed = true;
    for (const [, pending] of session.pending) {
      clearTimeout(pending.timer);
      pending.resolve(failResult("ReplClosed", "The playground session closed unexpectedly."));
    }
    session.pending.clear();
  })();
}

export function createReplSession(pythonOverride?: string): { ok: true; session: ReplSession } | { ok: false; error: string } {
  const python = pythonOverride ?? findPython();
  if (!python) return { ok: false, error: "python_not_found" };
  // prune closed/old sessions
  for (const [id, s] of sessions) {
    if (s.closed) sessions.delete(id);
  }
  if (sessions.size >= MAX_SESSIONS) {
    const oldest = [...sessions.values()][0];
    closeReplSession(oldest.id);
  }
  const sandbox = mkdtempSync(join(tmpdir(), "pythonia-repl-"));
  const helper = fileURLToPath(new URL("../python/repl_runner.py", import.meta.url));
  let proc: any;
  try {
    proc = Bun.spawn([python, "-u", helper], {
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
  } catch {
    rmSync(sandbox, { recursive: true, force: true });
    return { ok: false, error: "repl_start_failed" };
  }
  const session: ReplSession = {
    id: newId(),
    sandbox,
    proc,
    closed: false,
    seq: 0,
    buffer: "",
    pending: new Map(),
  };
  sessions.set(session.id, session);
  readLoop(session);
  (proc.exited as Promise<number>).then(() => {
    session.closed = true;
    for (const [, pending] of session.pending) {
      clearTimeout(pending.timer);
      pending.resolve(failResult("ReplClosed", "The playground session ended."));
    }
    session.pending.clear();
  }).catch(() => { /* ignore */ });
  return { ok: true, session };
}

export function closeReplSession(sessionId: string): boolean {
  const session = sessions.get(sessionId);
  if (!session) return false;
  session.closed = true;
  sessions.delete(sessionId);
  for (const [, pending] of session.pending) {
    clearTimeout(pending.timer);
    pending.resolve(failResult("ReplClosed", "The playground session was closed."));
  }
  session.pending.clear();
  try { session.proc?.stdin?.end?.(); } catch { /* ignore */ }
  try { session.proc?.kill?.(); } catch { /* ignore */ }
  try { rmSync(session.sandbox, { recursive: true, force: true }); } catch { /* ignore */ }
  return true;
}

export async function evalRepl(sessionId: string, code: string, timeoutMs = 5000): Promise<ReplEvalResult> {
  const start = Date.now();
  const session = sessions.get(sessionId);
  if (!session || session.closed) return failResult("ReplClosed", "The playground session is not open.");
  const trimmed = String(code ?? "");
  if (!trimmed.trim()) return failResult("EmptyCode", "Type a line of Python first.");
  if (trimmed.length > 8000) return failResult("TooLong", "Code is too long for the playground (8000 characters max).");
  const id = ++session.seq;
  const timeout = Math.min(Math.max(timeoutMs, 200), 20_000);
  const result = await new Promise<ReplEvalResult>((resolve) => {
    const timer = setTimeout(() => {
      session.pending.delete(id);
      closeReplSession(sessionId);
      resolve(failResult("TimeoutError", `Stopped after ${Math.round(timeout / 100) / 10}s to keep things safe.`, Date.now() - start));
    }, timeout);
    session.pending.set(id, { resolve, timer });
    try {
      session.proc.stdin.write(JSON.stringify({ id, code: trimmed }) + "\n");
      session.proc.stdin.flush?.();
    } catch {
      clearTimeout(timer);
      session.pending.delete(id);
      resolve(failResult("ReplClosed", "The playground session could not accept input.", Date.now() - start));
    }
  });
  result.durationMs = Date.now() - start;
  return result;
}

export function activeReplCount(): number {
  let count = 0;
  for (const s of sessions.values()) if (!s.closed) count += 1;
  return count;
}

export function closeAllReplSessions(): void {
  for (const id of [...sessions.keys()]) closeReplSession(id);
}

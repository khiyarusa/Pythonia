// Per-project Python venv + pip management (Node/Bun only).
// Venvs live under ~/.pythonia/venvs/<project-key> (override with PYTHONIA_VENV_ROOT).
// Pip output/lockfiles are per project; tests can inject a fake command runner.

import { copyFileSync, existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { findPython } from "./python-discovery";
import { normalizeDependencies } from "./packages";

export interface CommandResult {
  exitCode: number;
  stdout: string;
  stderr: string;
  timedOut?: boolean;
}

export type CommandRunner = (args: string[], timeoutMs: number, cwd?: string) => Promise<CommandResult>;

export interface LockedPackage {
  name: string;
  version: string;
}

export interface ProjectLock {
  schemaVersion: 1;
  projectId: string;
  requirements: string[];
  installed: LockedPackage[];
  updatedAt: string;
}

export interface EnvironmentStatus {
  projectId: string;
  venvDir: string;
  venvExists: boolean;
  pythonPath: string;
  pipPath: string;
  lock: ProjectLock | null;
}

export interface EnsureVenvResult {
  ok: boolean;
  created?: boolean;
  error?: string;
  log?: string;
  status?: EnvironmentStatus;
}

export interface InstallResult {
  ok: boolean;
  error?: string;
  invalid?: string[];
  log?: string;
  installed?: LockedPackage[];
  requirements?: string[];
  status?: EnvironmentStatus;
}

const OUTPUT_CAP = 400_000;

function clip(s: string): string {
  return s.length > OUTPUT_CAP ? s.slice(-OUTPUT_CAP) : s;
}

export async function defaultCommandRunner(args: string[], timeoutMs: number, cwd?: string): Promise<CommandResult> {
  let proc: any;
  try {
    proc = Bun.spawn(args, {
      cwd,
      stdout: "pipe",
      stderr: "pipe",
      env: {
        PATH: process.env.PATH ?? "",
        HOME: process.env.HOME ?? homedir(),
        USERPROFILE: process.env.USERPROFILE ?? homedir(),
        TMPDIR: process.env.TMPDIR ?? process.env.TEMP ?? "",
        TEMP: process.env.TEMP ?? "",
        TMP: process.env.TMP ?? "",
        SYSTEMROOT: process.env.SYSTEMROOT ?? "",
        WINDIR: process.env.WINDIR ?? "",
        PATHEXT: process.env.PATHEXT ?? "",
        PYTHONIOENCODING: "utf-8",
        PYTHONUTF8: "1",
        PIP_DISABLE_PIP_VERSION_CHECK: "1",
      },
    });
  } catch (err) {
    return { exitCode: 1, stdout: "", stderr: String((err as Error)?.message ?? err) };
  }
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    try { proc.kill("SIGTERM"); } catch { /* ignore */ }
    setTimeout(() => { try { proc.kill("SIGKILL"); } catch { /* ignore */ } }, 800);
  }, timeoutMs);
  const outPromise = new Response(proc.stdout).text().catch(() => "");
  const errPromise = new Response(proc.stderr).text().catch(() => "");
  try {
    const code = await proc.exited;
    const [stdout, stderr] = await Promise.all([outPromise, errPromise]);
    return { exitCode: typeof code === "number" ? code : 1, stdout: clip(stdout), stderr: clip(stderr), timedOut };
  } catch (err) {
    return { exitCode: 1, stdout: "", stderr: clip(String((err as Error)?.message ?? err)), timedOut };
  } finally {
    clearTimeout(timer);
  }
}

export function venvRoot(): string {
  return process.env.PYTHONIA_VENV_ROOT && process.env.PYTHONIA_VENV_ROOT.trim()
    ? process.env.PYTHONIA_VENV_ROOT
    : join(homedir(), ".pythonia", "venvs");
}

function hash6(s: string): string {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(36).padStart(6, "0").slice(0, 6);
}

export function projectKey(projectId: string): string {
  const raw = String(projectId || "project");
  const clean = raw.replace(/[^A-Za-z0-9_.-]/g, "_").replace(/^\.+/, "_").slice(0, 48) || "project";
  return `${clean}-${hash6(raw)}`;
}

export function venvDirFor(projectId: string): string {
  return join(venvRoot(), projectKey(projectId), "venv");
}

function lockPathFor(projectId: string): string {
  return join(venvRoot(), projectKey(projectId), "pythonia.lock.json");
}

function prevLockPathFor(projectId: string): string {
  return join(venvRoot(), projectKey(projectId), "pythonia.lock.prev.json");
}

function binDir(venvDir: string): string {
  return process.platform === "win32" ? join(venvDir, "Scripts") : join(venvDir, "bin");
}

export function venvPythonPath(venvDir: string): string {
  return join(binDir(venvDir), process.platform === "win32" ? "python.exe" : "python");
}

export function venvPipPath(venvDir: string): string {
  return join(binDir(venvDir), process.platform === "win32" ? "pip.exe" : "pip");
}

export function projectVenvPython(projectId: string): string | null {
  if (!projectId) return null;
  const p = venvPythonPath(venvDirFor(projectId));
  return existsSync(p) ? p : null;
}

function readLockFile(path: string): ProjectLock | null {
  try {
    const raw = JSON.parse(readFileSync(path, "utf8"));
    if (!raw || raw.schemaVersion !== 1 || typeof raw.projectId !== "string") return null;
    return raw as ProjectLock;
  } catch {
    return null;
  }
}

export function readLock(projectId: string): ProjectLock | null {
  return readLockFile(lockPathFor(projectId));
}

export function environmentStatus(projectId: string): EnvironmentStatus {
  const venvDir = venvDirFor(projectId);
  const pythonPath = venvPythonPath(venvDir);
  return {
    projectId,
    venvDir,
    venvExists: existsSync(pythonPath),
    pythonPath,
    pipPath: venvPipPath(venvDir),
    lock: readLock(projectId),
  };
}

function atomicWrite(path: string, content: string): void {
  const tmp = `${path}.tmp-${process.pid}-${Math.random().toString(36).slice(2, 8)}`;
  writeFileSync(tmp, content, "utf8");
  renameSync(tmp, path);
}

export function parseFreezeOutput(output: string): LockedPackage[] {
  const out: LockedPackage[] = [];
  const seen = new Set<string>();
  for (const line of output.split(/\r?\n/)) {
    const m = line.trim().match(/^([A-Za-z0-9_.\-]+)==([^\s]+)$/);
    if (!m) continue;
    const name = m[1];
    if (seen.has(name.toLowerCase())) continue;
    seen.add(name.toLowerCase());
    out.push({ name, version: m[2] });
  }
  return out;
}

export async function ensureVenv(
  projectId: string,
  opts: { run?: CommandRunner; timeoutMs?: number } = {},
): Promise<EnsureVenvResult> {
  if (!projectId || !String(projectId).trim()) return { ok: false, error: "bad_project_id" };
  const run = opts.run ?? defaultCommandRunner;
  const status0 = environmentStatus(projectId);
  if (status0.venvExists) return { ok: true, created: false, status: status0 };
  const python = findPython();
  if (!python) return { ok: false, error: "python_not_found" };
  mkdirSync(join(venvRoot(), projectKey(projectId)), { recursive: true });
  const res = await run([python, "-m", "venv", status0.venvDir], opts.timeoutMs ?? 90_000);
  const log = [res.stdout, res.stderr].filter(Boolean).join("\n").trim();
  if (res.timedOut) {
    try { rmSync(status0.venvDir, { recursive: true, force: true }); } catch { /* ignore */ }
    return { ok: false, error: "venv_timeout", log: log.slice(-2000) };
  }
  const status = environmentStatus(projectId);
  if (res.exitCode !== 0 || !status.venvExists) {
    try { rmSync(status0.venvDir, { recursive: true, force: true }); } catch { /* ignore */ }
    return { ok: false, error: "venv_failed", log: log.slice(-2000) || res.stderr.slice(-2000) };
  }
  return { ok: true, created: true, log: log.slice(-2000), status };
}

export async function installDependencies(
  projectId: string,
  rawDependencies: string[],
  opts: { run?: CommandRunner; timeoutMs?: number } = {},
): Promise<InstallResult> {
  if (!projectId || !String(projectId).trim()) return { ok: false, error: "bad_project_id" };
  const norm = normalizeDependencies(rawDependencies);
  if (!norm.ok) return { ok: false, error: "invalid_requirement", invalid: norm.invalid };
  const run = opts.run ?? defaultCommandRunner;

  const env = await ensureVenv(projectId, opts);
  if (!env.ok) return { ok: false, error: env.error, log: env.log };

  const logs: string[] = [];
  const dir = venvDirFor(projectId);
  const pip = venvPipPath(dir);
  const requirements = norm.dependencies;

  if (requirements.length > 0) {
    const installArgs = [pip, "install", "--disable-pip-version-check", "--no-input", ...requirements];
    const res = await run(installArgs, opts.timeoutMs ?? 240_000);
    logs.push(res.stdout, res.stderr);
    if (res.timedOut) {
      return { ok: false, error: "install_timeout", log: logs.join("\n").trim().slice(-6000), requirements };
    }
    if (res.exitCode !== 0) {
      const tail = [res.stdout, res.stderr].join("\n").trim();
      return { ok: false, error: "install_failed", log: tail.slice(-6000), requirements };
    }
  } else {
    // Nothing to install; still refresh the lockfile below.
  }

  const freeze = await run([pip, "freeze"], 30_000);
  logs.push(freeze.stdout, freeze.stderr);
  const installed = freeze.exitCode === 0 ? parseFreezeOutput(freeze.stdout) : [];
  const lockPath = lockPathFor(projectId);
  mkdirSync(join(venvRoot(), projectKey(projectId)), { recursive: true });
  if (existsSync(lockPath)) {
    try { copyFileSync(lockPath, prevLockPathFor(projectId)); } catch { /* ignore */ }
  }
  const lock: ProjectLock = {
    schemaVersion: 1,
    projectId,
    requirements,
    installed,
    updatedAt: new Date().toISOString(),
  };
  atomicWrite(lockPath, JSON.stringify(lock, null, 2));
  return { ok: true, log: logs.join("\n").trim().slice(-6000), installed, requirements, status: environmentStatus(projectId) };
}

/** Restores the previous lockfile metadata (the venv itself is untouched). */
export function rollbackLock(projectId: string): { ok: boolean } {
  const prev = prevLockPathFor(projectId);
  const cur = lockPathFor(projectId);
  if (!existsSync(prev)) return { ok: false };
  try {
    atomicWrite(cur, readFileSync(prev, "utf8"));
    return { ok: true };
  } catch {
    return { ok: false };
  }
}

export function readPreviousLock(projectId: string): ProjectLock | null {
  return readLockFile(prevLockPathFor(projectId));
}

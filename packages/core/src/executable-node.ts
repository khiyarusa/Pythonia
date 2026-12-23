// Node-side toolchain detection + local executable build wrapper (stage 48).
import { existsSync } from "node:fs";
import { join } from "node:path";
import { runLocalExecutableBuild, type ExecutableOptions } from "./executable";

export function detectTauriToolchain(cwd = process.cwd()): { localAvailable: boolean; detail: string } {
  const candidates = [join(cwd, "src-tauri/Cargo.toml"), join(cwd, "../src-tauri/Cargo.toml")];
  const crate = candidates.find((p) => existsSync(p));
  if (!crate) return { localAvailable: false, detail: "No src-tauri desktop shell next to this app." };
  try {
    const r = Bun.spawnSync(["bun", "x", "tauri", "--version"], { stdout: "pipe", stderr: "pipe", timeout: 5000 });
    if (r.exitCode === 0) return { localAvailable: true, detail: `${r.stdout.toString().trim()}` };
    return { localAvailable: false, detail: "Tauri toolchain is not installed; use the CI template instead." };
  } catch {
    return { localAvailable: false, detail: "Tauri toolchain is not installed; use the CI template instead." };
  }
}

export async function buildExecutableLocally(options: ExecutableOptions, cwd = process.cwd()) {
  const tc = detectTauriToolchain(cwd);
  if (!tc.localAvailable) return { ok: false, code: "toolchain_missing" as const, log: tc.detail };
  const res = await runLocalExecutableBuild(options, async (args) => {
    const proc = Bun.spawn(args, { cwd, stdout: "pipe", stderr: "pipe" });
    const timer = setTimeout(() => { try { proc.kill(); } catch { /* ignore */ } }, 290000);
    const [exitCode, stdout, stderr] = await Promise.all([proc.exited, new Response(proc.stdout).text(), new Response(proc.stderr).text()]);
    clearTimeout(timer);
    return { exitCode, stdout, stderr };
  });
  return res;
}

// Node-side detection + guided installer steps for stage 47. Pure models live
// in prerequisites.ts; this file touches the machine.
import { existsSync, mkdirSync, statSync, writeFileSync, renameSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { findPython } from "./python-discovery";
import {
  advanceDownload,
  createDownload,
  createInstallJob,
  evaluatePrerequisites,
  offlineFallback,
  pauseDownload,
  resumeDownload,
  setJobItem,
  verifyDownload,
  type Bi,
  type InstallItem,
  type InstallJob,
  type Platform,
  type PrereqId,
  type PrereqStatus,
  type ProbeResult,
} from "./prerequisites";

export function normalizePlatform(p: string = process.platform): Platform {
  if (p === "win32" || p === "darwin") return p;
  return "linux";
}

function runQuick(cmd: string[], timeoutMs = 4000): { ok: boolean; out: string } {
  try {
    const r = Bun.spawnSync(cmd, { stdout: "pipe", stderr: "pipe", timeout: timeoutMs });
    const out = `${r.stdout?.toString?.() ?? ""}${r.stderr?.toString?.() ?? ""}`.trim();
    return { ok: r.exitCode === 0, out };
  } catch (e: any) {
    return { ok: false, out: String(e?.message ?? e) };
  }
}

export function probePython(): ProbeResult {
  const py = findPython();
  if (!py) return { ok: false, error: "Python was not found yet." };
  const res = runQuick([py, "--version"]);
  if (!res.ok) return { ok: false, error: "Python could not start." };
  const version = (res.out.match(/(\d+\.\d+\.\d+)/) ?? [])[1] ?? res.out;
  const [maj, min] = version.split(".").map(Number);
  const ok = maj > 3 || (maj === 3 && min >= 10);
  return { ok, version, detail: ok ? "Python is ready." : "Python 3.10 or newer is needed." };
}

export function probePip(): ProbeResult {
  const py = findPython();
  if (!py) return { ok: false, error: "Install Python first." };
  const res = runQuick([py, "-m", "pip", "--version"]);
  if (!res.ok) return { ok: false, error: "pip is not ready yet." };
  const version = (res.out.match(/pip\s+(\d+[\w.]*)/) ?? [])[1] ?? res.out.split(/\s+/).slice(0, 2).join(" ");
  return { ok: true, version };
}

export function probeVenv(): ProbeResult {
  const py = findPython();
  if (!py) return { ok: false, error: "Install Python first." };
  const res = runQuick([py, "-c", "import venv; print('ok')"]);
  return res.ok && res.out.includes("ok") ? { ok: true, version: "built-in" } : { ok: false, error: "The private project folder tool (venv) is missing." };
}

export function probeWebView2(): ProbeResult {
  if (process.platform !== "win32") return { ok: true, detail: "Only needed on Windows." };
  const candidates = [
    process.env["PROGRAMFILES(X86)"] ? join(process.env["PROGRAMFILES(X86)"], "Microsoft/EdgeWebView/Application") : "",
    process.env["PROGRAMFILES"] ? join(process.env["PROGRAMFILES"], "Microsoft/EdgeWebView/Application") : "",
  ].filter(Boolean);
  const found = candidates.find((p) => existsSync(p));
  return found ? { ok: true, version: "installed", detail: found } : { ok: false, error: "WebView2 is missing." };
}

export function probeRuntime(): ProbeResult {
  if (process.platform === "win32") return { ok: true, detail: "Windows uses WebView2." };
  if (process.platform === "darwin") {
    const r = runQuick(["xcode-select", "-p"]);
    return r.ok ? { ok: true, version: "Command Line Tools" } : { ok: false, error: "Optional desktop build helpers are not installed." };
  }
  const ld = runQuick(["sh", "-c", "ldconfig -p 2>/dev/null | grep -Ec 'libgtk-3|libwebkit2gtk' || true"], 2500);
  const n = Number(ld.out.trim()) || 0;
  return n > 0 ? { ok: true, version: `${n} library group(s)` } : { ok: false, error: "Optional desktop window helpers are missing (Python projects still run)." };
}

export function collectPrerequisiteStatuses(platform: Platform = normalizePlatform()): PrereqStatus[] {
  const probes: Partial<Record<PrereqId, ProbeResult>> = {
    python: probePython(),
    pip: probePip(),
    venv: probeVenv(),
    webview2: probeWebView2(),
    runtime: probeRuntime(),
  };
  return evaluatePrerequisites(probes, platform);
}

function prereqCacheDir(): string {
  const dir = join(tmpdir(), "pythonia-prereqs");
  try { mkdirSync(dir, { recursive: true }); } catch { /* ignore */ }
  return dir;
}

async function downloadWithResume(url: string, dest: string, id: PrereqId, expectedHash?: string, offline = false) {
  const part = dest + ".part";
  const existing = existsSync(part) ? statSync(part).size : 0;
  let d = createDownload(id, url, 0, expectedHash);
  if (existing > 0) { d = advanceDownload(d, existing); d = pauseDownload(d); d = resumeDownload(d, offline); }
  if (offline) return { ok: false, state: resumeDownload(d, true), offline: true as const };
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15000);
    const res = await fetch(url, { headers: existing > 0 ? { Range: `bytes=${existing}-` } : {}, signal: controller.signal });
    clearTimeout(timer);
    if (!res.ok && res.status !== 206) return { ok: false, state: resumeDownload(d, true), offline: true as const };
    const buf = new Uint8Array(await res.arrayBuffer());
    const total = Number(res.headers.get("content-length") || buf.length) + (res.status === 206 ? existing : 0);
    d = total > 0 ? advanceDownload(d.status === "paused" ? d : createDownload(id, url, total, expectedHash), buf.length, total) : advanceDownload(createDownload(id, url, buf.length, expectedHash), buf.length);
    writeFileSync(part, buf);
    const check = expectedHash ? verifyDownload({ ...d, receivedBytes: d.totalBytes }, "") : { ok: true, state: { ...d, status: "done" as const } };
    if (expectedHash && !check.ok) return { ok: false, state: check.state, offline: false as const };
    renameSync(part, dest);
    return { ok: true, state: { ...d, status: "done" as const }, offline: false as const };
  } catch {
    return { ok: false, state: resumeDownload(d, true), offline: true as const };
  }
}

export interface InstallOptions {
  offline?: boolean;
  platform?: Platform;
  downloadDir?: string;
}

export async function installPrerequisites(ids: PrereqId[], opts: InstallOptions = {}): Promise<{ job: InstallJob; fallbacks: Array<{ id: PrereqId; fallback: ReturnType<typeof offlineFallback> }>; statuses: PrereqStatus[] }> {
  const platform = opts.platform ?? normalizePlatform();
  let job = createInstallJob(ids, platform);
  const fallbacks: Array<{ id: PrereqId; fallback: ReturnType<typeof offlineFallback> }> = [];
  for (let i = 0; i < ids.length; i++) {
    const id = ids[i];
    job = setJobItem(job, i, { status: "checking", percent: 15, message: { en: "Checking…", fa: "در حال بررسی…" } });
    if (opts.offline) {
      job = setJobItem(job, i, { status: "offline", percent: 0, message: { en: "Offline · use the download link", fa: "آفلاین · از لینک دانلود استفاده کن" } });
      fallbacks.push({ id, fallback: offlineFallback(id, platform) });
      continue;
    }
    const current = collectPrerequisiteStatuses(platform).find((s) => s.id === id);
    if (current?.ok || !current?.needed) {
      job = setJobItem(job, i, { status: "done", percent: 100, message: { en: "Already ready", fa: "از قبل آماده است" } });
      continue;
    }
    if (id === "pip") {
      const py = findPython();
      if (py) {
        job = setJobItem(job, i, { status: "installing", percent: 45, message: { en: "Turning on pip…", fa: "روشن کردن pip…" } });
        runQuick([py, "-m", "ensurepip", "--upgrade"], 20000);
      }
      const ok = probePip().ok;
      if (ok) job = setJobItem(job, i, { status: "done", percent: 100, message: { en: "pip is ready", fa: "pip آماده است" } });
      else { job = setJobItem(job, i, { status: "failed", percent: 45, message: { en: "Needs Python installer repair", fa: "نیاز به تعمیر نصب پایتون دارد" } }); fallbacks.push({ id, fallback: offlineFallback(id, platform) }); }
      continue;
    }
    if (id === "python" || id === "webview2") {
      const url = id === "python"
        ? (platform === "win32" ? "https://www.python.org/ftp/python/3.12.8/python-3.12.8-amd64.exe" : platform === "darwin" ? "https://www.python.org/ftp/python/3.12.8/python-3.12.8-macos11.pkg" : "https://www.python.org/downloads/")
        : "https://go.microsoft.com/fwlink/?linkid=2124703";
      job = setJobItem(job, i, { status: "downloading", percent: 10, message: { en: "Downloading safely…", fa: "دانلود امن…" } });
      const dir = opts.downloadDir ?? prereqCacheDir();
      const dest = join(dir, id === "python" ? (platform === "win32" ? "python-setup.exe" : "python-setup.pkg") : "webview2-setup.exe");
      const dl = await downloadWithResume(url, dest, id, undefined, false);
      if (!dl.ok) {
        const offline = dl.offline;
        job = setJobItem(job, i, { status: offline ? "offline" : "failed", percent: 10, message: offline ? { en: "Offline — use the download button", fa: "آفلاین — دکمه دانلود را بزن" } : { en: "Download could not finish", fa: "دانلود کامل نشد" } });
        fallbacks.push({ id, fallback: offlineFallback(id, platform) });
        continue;
      }
      // On Windows run the downloaded installer silently; other platforms open manual fallback (no terminal).
      if (platform === "win32" && id === "webview2") {
        job = setJobItem(job, i, { status: "installing", percent: 70, message: { en: "Installing quietly…", fa: "نصب بی‌صدا…" } });
        runQuick([dest, "/silent", "/install"], 60000);
      } else if (platform === "win32" && id === "python") {
        job = setJobItem(job, i, { status: "installing", percent: 70, message: { en: "Installing quietly…", fa: "نصب بی‌صدا…" } });
        runQuick([dest, "/quiet", "InstallAllUsers=0", "PrependPath=1"], 120000);
      } else {
        job = setJobItem(job, i, { status: "failed", percent: 60, message: { en: "Downloaded — open the file to finish", fa: "دانلود شد — برای پایان فایل را باز کن" } });
        fallbacks.push({ id, fallback: { ...offlineFallback(id, platform), title: { en: "Downloaded — one more step", fa: "دانلود شد — یک قدم دیگر" }, url: dest } as any });
        continue;
      }
      job = setJobItem(job, i, { status: "verifying", percent: 90, message: { en: "Checking it works…", fa: "بررسی کار کردن…" } });
      const ok = collectPrerequisiteStatuses(platform).find((s) => s.id === id)?.ok;
      if (ok) job = setJobItem(job, i, { status: "done", percent: 100, message: { en: "Ready", fa: "آماده" } });
      else { job = setJobItem(job, i, { status: "failed", percent: 90, message: { en: "Please finish the installer window", fa: "لطفاً پنجره نصب را تمام کن" } }); fallbacks.push({ id, fallback: offlineFallback(id, platform) }); }
      continue;
    }
    // venv / runtime: guided fallback, no terminal.
    job = setJobItem(job, i, { status: "failed", percent: 30, message: { en: "Needs the guided helper", fa: "به کمک‌کننده راهنما نیاز دارد" } });
    fallbacks.push({ id, fallback: offlineFallback(id, platform) });
  }
  return { job, fallbacks, statuses: collectPrerequisiteStatuses(platform) };
}

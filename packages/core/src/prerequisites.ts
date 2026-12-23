// Stage 47: in-app prerequisites — detect Python, pip, venv, WebView2 and
// runtime helpers, guided install progress with resume + verify, and
// graceful offline/manual fallback. Never sends beginners to a terminal.
export interface Bi { en: string; fa: string; }

export type PrereqId = "python" | "pip" | "venv" | "webview2" | "runtime";
export type Platform = "win32" | "darwin" | "linux";
export type PrereqAction = "none" | "install" | "optional" | "verify";

export interface PrerequisiteDef {
  id: PrereqId;
  icon: string;
  name: Bi;
  why: Bi;
  required: boolean;
  sizeMb: number;
}

export const PREREQUISITES: readonly PrerequisiteDef[] = [
  { id: "python", icon: "🐍", required: true, sizeMb: 28,
    name: { en: "Python 3.10+", fa: "پایتون ۳.۱۰ به بالا" },
    why: { en: "Runs your programs and exports.", fa: "برنامه‌ها و خروجی‌هایت را اجرا می‌کند." } },
  { id: "pip", icon: "📦", required: true, sizeMb: 3,
    name: { en: "pip (package installer)", fa: "pip (نصب‌کننده بسته‌ها)" },
    why: { en: "Adds libraries from library packs.", fa: "کتابخانه‌ها را از بسته‌ها اضافه می‌کند." } },
  { id: "venv", icon: "🧪", required: true, sizeMb: 1,
    name: { en: "Project library box", fa: "جعبهٔ کتابخانه‌های پروژه" },
    why: { en: "Keeps each project's libraries separate and safe.", fa: "کتابخانه‌های هر پروژه را جدا و امن نگه می‌دارد." } },
  { id: "webview2", icon: "🪟", required: true, sizeMb: 2,
    name: { en: "WebView2 window helper (Windows)", fa: "کمک‌کنندهٔ پنجره WebView2 (ویندوز)" },
    why: { en: "Draws the Pythonia window on Windows.", fa: "پنجره پایتونیا را در ویندوز نشان می‌دهد." } },
  { id: "runtime", icon: "🧩", required: false, sizeMb: 18,
    name: { en: "Desktop window helpers (optional)", fa: "کمک‌کننده‌های پنجره دسکتاپ (اختیاری)" },
    why: { en: "Extra system pieces for the desktop window. Your Python projects run without them.", fa: "قطعه‌های اضافه سیستمی برای پنجره دسکتاپ. پروژه‌های پایتونی‌ات بدون آن‌ها هم اجرا می‌شوند." } },
] as const;

export function prereqDef(id: string): PrerequisiteDef | null {
  return PREREQUISITES.find((p) => p.id === id) ?? null;
}

export function prereqNeeded(id: PrereqId, platform: Platform): boolean {
  if (id === "webview2") return platform === "win32";
  if (id === "runtime") return platform === "linux" || platform === "darwin";
  return true;
}

export interface ProbeResult {
  ok: boolean;
  version?: string;
  detail?: string;
  error?: string;
}

export interface PrereqStatus {
  id: PrereqId;
  icon: string;
  name: Bi;
  why: Bi;
  required: boolean;
  needed: boolean;
  ok: boolean;
  version?: string;
  detail?: string;
  action: PrereqAction;
  sizeMb: number;
}

export function evaluatePrerequisites(
  probes: Partial<Record<PrereqId, ProbeResult>>,
  platform: Platform,
): PrereqStatus[] {
  return PREREQUISITES.map((def) => {
    const needed = prereqNeeded(def.id, platform);
    const probe = probes[def.id];
    const ok = !needed ? true : !!probe?.ok;
    const action: PrereqAction = !needed || ok ? "none" : def.required ? "install" : "optional";
    return {
      id: def.id,
      icon: def.icon,
      name: def.name,
      why: def.why,
      required: def.required,
      needed,
      ok,
      version: probe?.version,
      detail: probe?.detail ?? probe?.error,
      action,
      sizeMb: def.sizeMb,
    };
  });
}

export function prerequisitesSummary(statuses: PrereqStatus[]): { ready: boolean; done: number; total: number; missingRequired: PrereqId[]; missingOptional: PrereqId[]; percent: number } {
  const relevant = statuses.filter((s) => s.needed);
  const done = relevant.filter((s) => s.ok).length;
  const missingRequired = relevant.filter((s) => !s.ok && s.required).map((s) => s.id);
  const missingOptional = relevant.filter((s) => !s.ok && !s.required).map((s) => s.id);
  return {
    ready: missingRequired.length === 0,
    done,
    total: relevant.length,
    missingRequired,
    missingOptional,
    percent: relevant.length ? Math.round((done / relevant.length) * 100) : 100,
  };
}

/** Official download pages/installers per platform (no terminal commands). */
export function downloadTarget(id: PrereqId, platform: Platform): { url: string; label: Bi } | null {
  if (id === "python") {
    if (platform === "win32") return { url: "https://www.python.org/ftp/python/3.12.8/python-3.12.8-amd64.exe", label: { en: "Python installer for Windows", fa: "نصب‌کننده پایتون برای ویندوز" } };
    if (platform === "darwin") return { url: "https://www.python.org/ftp/python/3.12.8/python-3.12.8-macos11.pkg", label: { en: "Python installer for macOS", fa: "نصب‌کننده پایتون برای مک" } };
    return { url: "https://www.python.org/downloads/", label: { en: "Python downloads page", fa: "صفحه دانلود پایتون" } };
  }
  if (id === "webview2") return { url: "https://go.microsoft.com/fwlink/?linkid=2124703", label: { en: "WebView2 installer", fa: "نصب‌کننده WebView2" } };
  if (id === "pip") return { url: "https://bootstrap.pypa.io/get-pip.py", label: { en: "pip helper", fa: "کمک‌کننده pip" } };
  if (id === "runtime") return { url: "https://tauri.app/start/prerequisites/", label: { en: "Desktop setup guide", fa: "راهنمای آماده‌سازی دسکتاپ" } };
  return null;
}

export interface OfflineFallback {
  id: PrereqId;
  title: Bi;
  body: Bi;
  url: string | null;
  linkLabel: Bi;
  steps: Bi[];
}

export function offlineFallback(id: PrereqId, platform: Platform): OfflineFallback {
  const target = downloadTarget(id, platform);
  return {
    id,
    title: { en: "We couldn't download it right now", fa: "الان نتوانستیم دانلودش کنیم" },
    body: { en: "You may be offline. Your projects are safe. Try again when internet is back, or install the small helper yourself — no typing needed.", fa: "شاید اینترنت قطع است. پروژه‌هایت امن‌اند. وقتی اینترنت برگشت دوباره امتحان کن، یا خودت کمک‌کننده کوچک را نصب کن — نیازی به ترمینال نیست." },
    url: target?.url ?? null,
    linkLabel: target?.label ?? { en: "Open download page", fa: "باز کردن صفحه دانلود" },
    steps: [
      { en: "Press the download link and open the file you downloaded.", fa: "لینک دانلود را بزن و فایل دانلودشده را باز کن." },
      { en: "Press Next/Install in the installer window, then come back here.", fa: "در پنجره نصب دکمه بعدی/نصب را بزن، بعد به اینجا برگرد." },
      { en: "Press Check again in Pythonia.", fa: "در پایتونیا دوباره دکمه بررسی را بزن." },
    ],
  };
}

export interface DownloadState {
  id: PrereqId;
  url: string;
  receivedBytes: number;
  totalBytes: number;
  expectedHash?: string;
  status: "pending" | "downloading" | "paused" | "verifying" | "done" | "failed" | "offline";
  attempts: number;
}

export function createDownload(id: PrereqId, url: string, totalBytes: number, expectedHash?: string): DownloadState {
  return { id, url, receivedBytes: 0, totalBytes: Math.max(0, totalBytes), expectedHash, status: "pending", attempts: 0 };
}

export function requestHeaders(state: DownloadState): Record<string, string> {
  return state.receivedBytes > 0 ? { Range: `bytes=${state.receivedBytes}-` } : {};
}

export function advanceDownload(state: DownloadState, chunkBytes: number, totalBytes?: number): DownloadState {
  const total = totalBytes && totalBytes > 0 ? totalBytes : state.totalBytes;
  const received = Math.max(0, Math.min(total > 0 ? total : Number.MAX_SAFE_INTEGER, state.receivedBytes + Math.max(0, chunkBytes)));
  const done = total > 0 && received >= total;
  return {
    ...state,
    receivedBytes: received,
    totalBytes: total,
    status: done ? "verifying" : "downloading",
    attempts: state.status === "pending" || state.status === "paused" || state.status === "failed" || state.status === "offline" ? state.attempts + 1 : state.attempts,
  };
}

export function downloadPercent(state: DownloadState): number {
  if (state.totalBytes <= 0) return state.status === "done" ? 100 : 0;
  return Math.min(100, Math.round((state.receivedBytes / state.totalBytes) * 100));
}

export function pauseDownload(state: DownloadState): DownloadState {
  return state.status === "downloading" || state.status === "pending" ? { ...state, status: "paused" } : state;
}

export function resumeDownload(state: DownloadState, offline = false): DownloadState {
  if (offline) return { ...state, status: "offline" };
  if (state.status === "done") return state;
  return { ...state, status: "downloading", attempts: state.attempts + 1 };
}

export function failDownload(state: DownloadState, offline = false): DownloadState {
  return { ...state, status: offline ? "offline" : "failed" };
}

export function verifyDownload(state: DownloadState, actualHash: string): { ok: boolean; state: DownloadState } {
  if (state.receivedBytes < state.totalBytes || state.totalBytes <= 0) return { ok: false, state: { ...state, status: "failed" } };
  if (state.expectedHash && actualHash.toLowerCase() !== state.expectedHash.toLowerCase()) {
    // Corrupt partial: start over safely.
    return { ok: false, state: { ...state, receivedBytes: 0, status: "failed", attempts: state.attempts + 1 } };
  }
  return { ok: true, state: { ...state, status: "done" } };
}

export interface InstallItem {
  id: PrereqId;
  status: "waiting" | "checking" | "downloading" | "installing" | "verifying" | "done" | "failed" | "offline";
  percent: number;
  message: Bi;
}

export interface InstallJob {
  platform: Platform;
  items: InstallItem[];
  current: number;
  resumed: boolean;
}

export function createInstallJob(ids: PrereqId[], platform: Platform): InstallJob {
  return {
    platform,
    current: 0,
    resumed: false,
    items: ids.map((id) => ({ id, status: "waiting", percent: 0, message: { en: "Waiting", fa: "در انتظار" } })),
  };
}

export function setJobItem(job: InstallJob, index: number, patch: Partial<InstallItem>): InstallJob {
  return { ...job, items: job.items.map((it, i) => (i === index ? { ...it, ...patch } : it)) };
}

export function jobPercent(job: InstallJob): number {
  if (!job.items.length) return 100;
  const sum = job.items.reduce((a, it) => a + (it.status === "done" ? 100 : it.percent), 0);
  return Math.round(sum / job.items.length);
}

export function jobDone(job: InstallJob): boolean {
  return job.items.length > 0 && job.items.every((it) => it.status === "done");
}

/** Resume an interrupted job from the first unfinished item. */
export function resumeInstallJob(job: InstallJob): InstallJob {
  const idx = job.items.findIndex((it) => it.status !== "done");
  if (idx < 0) return job;
  return {
    ...job,
    current: idx,
    resumed: true,
    items: job.items.map((it, i) => (i === idx && (it.status === "paused" as any || it.status === "failed" || it.status === "offline") ? { ...it, status: "waiting", message: { en: "Resuming…", fa: "ادامه…" } } : it)),
  };
}

export function parseInstallJob(raw: string | null | undefined): InstallJob | null {
  if (!raw) return null;
  try {
    const j = JSON.parse(raw);
    if (!j || typeof j !== "object" || !Array.isArray(j.items) || !j.items.length) return null;
    return j as InstallJob;
  } catch { return null; }
}

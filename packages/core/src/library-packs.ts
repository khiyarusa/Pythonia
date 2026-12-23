// Stage 46: curated one-click library packs (web, bot, data, game,
// automation, AI-lite) with sizes/compatibility shown plainly, project
// lockfile, offline cache and failure recovery.
import { dependenciesOf, normalizeDependencies } from "./packages";
import type { ProjectIR } from "./ir";

export interface Bi { en: string; fa: string; }

export type LibraryPackId = "web" | "bot" | "data" | "game" | "automation" | "ai-lite";

export interface LibraryPack {
  id: LibraryPackId;
  icon: string;
  version: string;
  name: Bi;
  desc: Bi;
  warning?: Bi;
  packages: Array<{ spec: string; sizeMb: number }>;
  python: string; // minimum Python version, e.g. ">=3.10"
  offlineCache: boolean;
}

export const MIN_PYTHON = "3.10";

export const LIBRARY_PACKS: readonly LibraryPack[] = [
  { id: "web", icon: "🌐", version: "1.0.0", python: ">=3.10", offlineCache: true,
    name: { en: "Web Starter", fa: "شروع وب" },
    desc: { en: "Flask and requests for small websites and APIs.", fa: "Flask و requests برای وب‌سایت‌ها و APIهای کوچک." },
    warning: { en: "Web code can connect to the internet. Only open trusted addresses.", fa: "کد وب می‌تواند به اینترنت وصل شود. فقط نشانی‌های مورد اعتماد را باز کن." },
    packages: [{ spec: "flask>=3.0", sizeMb: 3.2 }, { spec: "requests>=2.31", sizeMb: 0.6 }] },
  { id: "bot", icon: "🤖", version: "1.0.0", python: ">=3.10", offlineCache: true,
    name: { en: "Bot Kit", fa: "جعبه ربات" },
    desc: { en: "Telegram and Discord helpers. Tokens live only in .env.", fa: "کمک‌کننده‌های تلگرام و دیسکورد. توکن‌ها فقط در ‎.env‎ می‌مانند." },
    warning: { en: "Bots need a secret token. Never paste tokens into blocks.", fa: "ربات‌ها به توکن محرمانه نیاز دارند. هرگز توکن را داخل بلوک‌ها نگذار." },
    packages: [{ spec: "python-telegram-bot>=21.0", sizeMb: 4.1 }, { spec: "discord.py>=2.3", sizeMb: 1.4 }] },
  { id: "data", icon: "📊", version: "1.0.0", python: ">=3.10", offlineCache: true,
    name: { en: "Data Explorer", fa: "کاوش داده" },
    desc: { en: "pandas and matplotlib for tables and clear charts.", fa: "pandas و matplotlib برای جدول‌ها و نمودارهای واضح." },
    packages: [{ spec: "pandas>=2.2", sizeMb: 42 }, { spec: "matplotlib>=3.8", sizeMb: 28 }] },
  { id: "game", icon: "🎮", version: "1.0.0", python: ">=3.10", offlineCache: true,
    name: { en: "Game Maker", fa: "بازی‌ساز" },
    desc: { en: "pygame for windows, shapes and simple 2D games.", fa: "pygame برای پنجره، شکل‌ها و بازی‌های ساده دوبعدی." },
    packages: [{ spec: "pygame>=2.5", sizeMb: 18 }] },
  { id: "automation", icon: "🗂️", version: "1.0.0", python: ">=3.10", offlineCache: true,
    name: { en: "File Automation", fa: "خودکارسازی فایل" },
    desc: { en: "requests and python-dotenv for tidy file helpers.", fa: "requests و python-dotenv برای کمک‌کننده‌های مرتب فایل." },
    packages: [{ spec: "requests>=2.31", sizeMb: 0.6 }, { spec: "python-dotenv>=1.0", sizeMb: 0.1 }] },
  { id: "ai-lite", icon: "🧠", version: "1.0.0", python: ">=3.10", offlineCache: true,
    name: { en: "AI-lite", fa: "هوش مصنوعی سبک" },
    desc: { en: "A tiny dotenv helper for AI demos; keys stay in .env only.", fa: "یک کمک‌کننده کوچک dotenv برای نمایش‌های هوش مصنوعی؛ کلیدها فقط در ‎.env‎." },
    warning: { en: "AI services may cost money and send prompts to the internet.", fa: "سرویس‌های هوش مصنوعی ممکن است هزینه داشته باشند و پرامپت را به اینترنت بفرستند." },
    packages: [{ spec: "python-dotenv>=1.0", sizeMb: 0.1 }] },
] as const;

export function libraryPack(id: string): LibraryPack | null {
  return LIBRARY_PACKS.find((p) => p.id === id) ?? null;
}

export function packSizeMb(pack: LibraryPack): number {
  return Math.round(pack.packages.reduce((a, p) => a + p.sizeMb, 0) * 10) / 10;
}

function parseVersion(v: string): [number, number] {
  const m = /^(\d+)\.(\d+)/.exec(v.trim());
  return m ? [Number(m[1]), Number(m[2])] : [0, 0];
}

export function checkCompatibility(pack: LibraryPack, pythonVersion = "3.12.0"): { ok: boolean; message: Bi } {
  const [minMaj, minMin] = parseVersion(pack.python.replace(/^[>=]+/, ""));
  const [maj, min] = parseVersion(pythonVersion);
  const ok = maj > minMaj || (maj === minMaj && min >= minMin);
  return {
    ok,
    message: ok
      ? { en: `Works with Python ${pythonVersion}`, fa: `با پایتون ${pythonVersion} کار می‌کند` }
      : { en: `Needs Python ${pack.python} or newer`, fa: `به پایتون ${pack.python} یا جدیدتر نیاز دارد` },
  };
}

export interface InstalledPack {
  version: string;
  installedAt: string;
  packages: string[];
}

export interface ProjectPackState {
  version: 1;
  installed: Record<string, InstalledPack>;
}

export function emptyPackState(): ProjectPackState {
  return { version: 1, installed: {} };
}

export function parsePackState(raw: string | null | undefined): ProjectPackState {
  if (!raw) return emptyPackState();
  try {
    const p = JSON.parse(raw);
    if (!p || p.version !== 1 || typeof p.installed !== "object") return emptyPackState();
    const installed: Record<string, InstalledPack> = {};
    for (const [id, v] of Object.entries(p.installed)) {
      const x = v as any;
      if (x && typeof x.version === "string" && Array.isArray(x.packages)) {
        installed[id] = { version: x.version, installedAt: String(x.installedAt ?? ""), packages: x.packages.filter((s: unknown) => typeof s === "string") };
      }
    }
    return { version: 1, installed };
  } catch { return emptyPackState(); }
}

export function serializePackState(state: ProjectPackState): string {
  return JSON.stringify(state);
}

export function hasPackUpdate(pack: LibraryPack, state: ProjectPackState): boolean {
  const cur = state.installed[pack.id];
  return !!cur && cur.version !== pack.version;
}

export interface PackMutation {
  ok: boolean;
  project: ProjectIR;
  state: ProjectPackState;
  changed: string[];
  error?: "unknown_pack" | "incompatible" | "not_installed" | "invalid_requirement";
}

function uniqueDeps(deps: string[]): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const d of deps) {
    const norm = normalizeDependencies([d]);
    if (!norm.ok) return [];
    const spec = norm.dependencies[0];
    const name = spec.split(/[<>=!~\s]/)[0].toLowerCase();
    if (seen.has(name)) continue;
    seen.add(name);
    out.push(spec);
  }
  return out;
}

export function installPack(project: ProjectIR, state: ProjectPackState, packId: string, now = new Date().toISOString(), pythonVersion = "3.12.0"): PackMutation {
  const pack = libraryPack(packId);
  if (!pack) return { ok: false, project, state, changed: [], error: "unknown_pack" };
  if (!checkCompatibility(pack, pythonVersion).ok) return { ok: false, project, state, changed: [], error: "incompatible" };
  const specs = pack.packages.map((p) => p.spec);
  const nextDeps = uniqueDeps([...dependenciesOf(project), ...specs]);
  if (nextDeps.length === 0) return { ok: false, project, state, changed: [], error: "invalid_requirement" };
  const prev = new Set(dependenciesOf(project));
  const added = nextDeps.filter((d) => !prev.has(d));
  const nextProject: ProjectIR = { ...project, settings: { ...project.settings, dependencies: nextDeps }, updatedAt: now };
  const nextState: ProjectPackState = {
    version: 1,
    installed: { ...state.installed, [pack.id]: { version: pack.version, installedAt: now, packages: specs } },
  };
  return { ok: true, project: nextProject, state: nextState, changed: added.length ? added : specs };
}

export function removePack(project: ProjectIR, state: ProjectPackState, packId: string, now = new Date().toISOString()): PackMutation {
  const pack = libraryPack(packId);
  if (!pack) return { ok: false, project, state, changed: [], error: "unknown_pack" };
  if (!state.installed[pack.id]) return { ok: false, project, state, changed: [], error: "not_installed" };
  const keepNames = new Set<string>();
  for (const [id, info] of Object.entries(state.installed)) {
    if (id === packId) continue;
    for (const spec of info.packages) keepNames.add(spec.split(/[<>=!~\s]/)[0].toLowerCase());
  }
  const before = dependenciesOf(project);
  const nextDeps = before.filter((d) => {
    const name = d.split(/[<>=!~\s]/)[0].toLowerCase();
    if (keepNames.has(name)) return true;
    return !pack.packages.some((p) => p.spec.split(/[<>=!~\s]/)[0].toLowerCase() === name);
  });
  const removed = before.filter((d) => !nextDeps.includes(d));
  const installed = { ...state.installed };
  delete installed[pack.id];
  return {
    ok: true,
    project: { ...project, settings: { ...project.settings, dependencies: nextDeps }, updatedAt: now },
    state: { version: 1, installed },
    changed: removed,
  };
}

export function updatePack(project: ProjectIR, state: ProjectPackState, packId: string, now = new Date().toISOString()): PackMutation {
  const pack = libraryPack(packId);
  if (!pack) return { ok: false, project, state, changed: [], error: "unknown_pack" };
  if (!state.installed[pack.id]) return { ok: false, project, state, changed: [], error: "not_installed" };
  const specs = pack.packages.map((p) => p.spec);
  const others = Object.entries(state.installed)
    .filter(([id]) => id !== packId)
    .flatMap(([, info]) => info.packages);
  const nextDeps = uniqueDeps([...others, ...specs, ...dependenciesOf(project).filter((d) => !state.installed[pack.id].packages.includes(d))]);
  if (nextDeps.length === 0) return { ok: false, project, state, changed: [], error: "invalid_requirement" };
  const installed = { ...state.installed, [pack.id]: { version: pack.version, installedAt: now, packages: specs } };
  return {
    ok: true,
    project: { ...project, settings: { ...project.settings, dependencies: nextDeps }, updatedAt: now },
    state: { version: 1, installed },
    changed: specs,
  };
}

export interface PackLockfile {
  lockVersion: 1;
  generatedAt: string;
  requirements: string[];
  packs: Array<{ id: string; version: string; packages: string[] }>;
}

export function buildPackLockfile(project: ProjectIR, state: ProjectPackState, generatedAt = new Date().toISOString()): PackLockfile {
  return {
    lockVersion: 1,
    generatedAt,
    requirements: [...dependenciesOf(project)].sort(),
    packs: Object.entries(state.installed).sort(([a], [b]) => a.localeCompare(b)).map(([id, info]) => ({ id, version: info.version, packages: [...info.packages] })),
  };
}

export function serializePackLockfile(lock: PackLockfile): string {
  return JSON.stringify(lock, null, 2);
}

export interface OfflinePackCache {
  version: 1;
  cachedAt: string;
  packs: Record<string, { version: string; sizeMb: number; packages: string[] }>;
}

export function cacheLibraryPacks(packs: readonly LibraryPack[], when = new Date().toISOString()): OfflinePackCache {
  const cached: OfflinePackCache["packs"] = {};
  for (const p of packs) {
    if (!p.offlineCache) continue;
    cached[p.id] = { version: p.version, sizeMb: packSizeMb(p), packages: p.packages.map((x) => x.spec) };
  }
  return { version: 1, cachedAt: when, packs: cached };
}

export function parseOfflineCache(raw: string | null | undefined): OfflinePackCache | null {
  if (!raw) return null;
  try {
    const p = JSON.parse(raw);
    if (!p || p.version !== 1 || typeof p.packs !== "object") return null;
    return p as OfflinePackCache;
  } catch { return null; }
}

export function isPackCachedOffline(cache: OfflinePackCache | null, packId: string): boolean {
  return !!cache?.packs?.[packId];
}

export function offlineCacheSizeMb(cache: OfflinePackCache | null): number {
  if (!cache) return 0;
  return Math.round(Object.values(cache.packs).reduce((a, p) => a + p.sizeMb, 0) * 10) / 10;
}

/** One-click install with rollback snapshot for failure recovery. */
export function installPackSafe(project: ProjectIR, state: ProjectPackState, packId: string, now = new Date().toISOString(), pythonVersion = "3.12.0"): PackMutation & { rollback?: { project: ProjectIR; state: ProjectPackState; message: Bi } } {
  const res = installPack(project, state, packId, now, pythonVersion);
  if (!res.ok) {
    return {
      ...res,
      rollback: {
        project,
        state,
        message: {
          en: "Nothing was changed, so your project is safe. Try another pack or update Python, then install again.",
          fa: "هیچ چیز عوض نشد، پس پروژه‌ات امن است. بسته دیگری را امتحان کن یا پایتون را به‌روز کن و دوباره نصب کن.",
        },
      },
    };
  }
  return res;
}

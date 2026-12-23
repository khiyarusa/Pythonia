// Stage 48: one-click executable export plan (.exe / .app / .AppImage) via CI
// templates and local build when the Tauri toolchain is present.
export interface Bi { en: string; fa: string; }

export type ExecutableTarget = "windows" | "macos" | "linux";

export interface ExecutableTargetDef {
  id: ExecutableTarget;
  icon: string;
  os: Bi;
  extension: string;
  artifactSuffix: string;
  baseSizeMb: number;
}

export const EXECUTABLE_TARGETS: readonly ExecutableTargetDef[] = [
  { id: "windows", icon: "🪟", extension: ".exe", artifactSuffix: "x64-setup.exe", baseSizeMb: 14, os: { en: "Windows 10/11", fa: "ویندوز ۱۰/۱۱" } },
  { id: "macos", icon: "🍎", extension: ".app / .dmg", artifactSuffix: "aarch64.dmg", baseSizeMb: 18, os: { en: "macOS", fa: "مک" } },
  { id: "linux", icon: "🐧", extension: ".AppImage", artifactSuffix: "amd64.AppImage", baseSizeMb: 16, os: { en: "Linux", fa: "لینوکس" } },
] as const;

export const BUNDLED_PYTHON_MB = 28;

export interface ExecutableOptions {
  appName: string;
  version: string;
  projectName: string;
  projectFilesBytes: number;
  target: ExecutableTarget;
  bundlePython: boolean;
  iconName?: string;
  iconBytes?: number;
  iconMime?: string;
}

export interface IconCheck { ok: boolean; error?: "icon_too_large" | "icon_type" | "icon_name"; message?: Bi; }

export function validateIcon(name: string | undefined, bytes: number | undefined, mime: string | undefined): IconCheck {
  if (!name && !bytes) return { ok: true };
  const n = name ?? "";
  const ext = n.toLowerCase().split(".").pop() ?? "";
  const allowed = ["png", "svg", "ico", "icns"];
  if (!allowed.includes(ext)) return { ok: false, error: "icon_type", message: { en: "Pick a PNG, SVG or ICO image for the icon.", fa: "یک تصویر PNG، SVG یا ICO برای آیکون انتخاب کن." } };
  if (!/^[a-zA-Z0-9._-]+$/.test(n)) return { ok: false, error: "icon_name", message: { en: "Rename the icon file with letters and numbers only.", fa: "نام فایل آیکون را فقط با حرف و عدد بنویس." } };
  if ((bytes ?? 0) <= 0 || (bytes ?? 0) > 512 * 1024) return { ok: false, error: "icon_too_large", message: { en: "Icon should be smaller than 512 KB.", fa: "حجم آیکون باید کمتر از ۵۱۲ کیلوبایت باشد." } };
  const okMime = !mime || ["image/png", "image/svg+xml", "image/x-icon", "image/vnd.microsoft.icon"].includes(mime);
  if (!okMime) return { ok: false, error: "icon_type", message: { en: "That image type is not supported for app icons.", fa: "این نوع تصویر برای آیکون برنامه پشتیبانی نمی‌شود." } };
  return { ok: true };
}

export function validateVersion(version: string): boolean {
  return /^\d+\.\d+\.\d+$/.test(version.trim());
}

export function safeAppName(name: string): string {
  return name
    .trim()
    .replace(/[\\/:*?"<>|]+/g, "")
    .replace(/\s+/g, " ")
    .slice(0, 48);
}

export function validateExecutableOptions(opts: ExecutableOptions): { ok: boolean; errors: string[]; appName: string; version: string } {
  const errors: string[] = [];
  const appName = safeAppName(opts.appName);
  const version = opts.version.trim();
  if (!appName || appName.length < 2) errors.push("appName");
  if (!validateVersion(version)) errors.push("version");
  if (!EXECUTABLE_TARGETS.some((t) => t.id === opts.target)) errors.push("target");
  if (!Number.isFinite(opts.projectFilesBytes) || opts.projectFilesBytes < 0) errors.push("projectFilesBytes");
  const icon = validateIcon(opts.iconName, opts.iconBytes, opts.iconMime);
  if (!icon.ok) errors.push(icon.error ?? "icon");
  return { ok: errors.length === 0, errors, appName, version };
}

export function artifactName(appName: string, version: string, target: ExecutableTarget): string {
  const safe = safeAppName(appName).replace(/\s+/g, "-");
  const def = EXECUTABLE_TARGETS.find((t) => t.id === target) ?? EXECUTABLE_TARGETS[0];
  if (target === "macos") return `${safe}_${version}_${def.artifactSuffix}`;
  return `${safe}_${version}_${def.artifactSuffix}`;
}

export function estimateSizeMb(opts: Pick<ExecutableOptions, "target" | "bundlePython" | "projectFilesBytes">): number {
  const def = EXECUTABLE_TARGETS.find((t) => t.id === opts.target) ?? EXECUTABLE_TARGETS[0];
  const projectMb = Math.max(0, opts.projectFilesBytes) / (1024 * 1024);
  return Math.round((def.baseSizeMb + (opts.bundlePython ? BUNDLED_PYTHON_MB : 0) + projectMb) * 10) / 10;
}

export interface SizeReportEntry { path: string; bytes: number; }

export function sizeReport(files: SizeReportEntry[]): { totalBytes: number; totalKb: number; largest: Array<{ path: string; bytes: number }>; count: number } {
  const sorted = [...files].sort((a, b) => b.bytes - a.bytes);
  const totalBytes = files.reduce((a, f) => a + Math.max(0, f.bytes), 0);
  return { totalBytes, totalKb: Math.round((totalBytes / 1024) * 10) / 10, largest: sorted.slice(0, 5), count: files.length };
}

export interface BuildStep { id: string; title: Bi; detail: string; }

export const CI_WORKFLOW_TEMPLATE = `name: Pythonia Executable Export
on:
  workflow_dispatch:
    inputs:
      app_name: { required: true, type: string }
      version: { required: true, type: string, default: "1.0.0" }
jobs:
  build:
    strategy:
      matrix:
        include:
          - os: windows-latest
            target: windows
            artifact: exe
          - os: macos-latest
            target: macos
            artifact: dmg
          - os: ubuntu-22.04
            target: linux
            artifact: AppImage
    runs-on: \${{ matrix.os }}
    steps:
      - uses: actions/checkout@v4
      - uses: dtolnay/rust-toolchain@stable
      - run: bun install --frozen-lockfile
      - run: bun run build:web
      - run: bunx tauri build
        env:
          PYTHONIA_APP_NAME: \${{ inputs.app_name }}
          PYTHONIA_APP_VERSION: \${{ inputs.version }}
      - uses: actions/upload-artifact@v4
        with:
          name: pythonia-\${{ matrix.target }}
          path: src-tauri/target/release/bundle/**
`;

export function tauriConfigSnippet(opts: Pick<ExecutableOptions, "appName" | "version" | "iconName">): string {
  return JSON.stringify({
    productName: safeAppName(opts.appName),
    version: opts.version,
    identifier: `app.pythonia.${safeAppName(opts.appName).toLowerCase().replace(/[^a-z0-9]+/g, "") || "project"}`,
    bundle: { active: true, icon: [opts.iconName ? `icons/${opts.iconName}` : "icons/icon.png"] },
  }, null, 2);
}

export interface ExecutablePlan {
  manifest: {
    schemaVersion: 1;
    appName: string;
    version: string;
    target: ExecutableTarget;
    artifact: string;
    estimatedSizeMb: number;
    bundlePython: boolean;
    icon: string;
    projectName: string;
    generatedAt: string;
  };
  workflowPath: string;
  workflow: string;
  steps: BuildStep[];
  localAvailable: boolean;
  localCommand: string[] | null;
  tauriConfig: string;
}

export const LOCAL_BUILD_ENV = "PYTHONIA_ALLOW_LOCAL_BUILD";

export function localBuildCommand(target: ExecutableTarget): string[] {
  // Tauri builds all host bundles with `tauri build`; platform is chosen by the host OS.
  void target;
  return ["bunx", "tauri", "build"];
}

export function buildExecutablePlan(opts: ExecutableOptions, toolchain: { localAvailable: boolean }, now = new Date().toISOString()): { ok: boolean; errors?: string[]; plan?: ExecutablePlan } {
  const v = validateExecutableOptions(opts);
  if (!v.ok) return { ok: false, errors: v.errors };
  const appName = v.appName;
  const version = v.version;
  const estimated = estimateSizeMb(opts);
  const artifact = artifactName(appName, version, opts.target);
  const icon = opts.iconName || "icon.png";
  const manifest = {
    schemaVersion: 1 as const,
    appName,
    version,
    target: opts.target,
    artifact,
    estimatedSizeMb: estimated,
    bundlePython: !!opts.bundlePython,
    icon,
    projectName: opts.projectName,
    generatedAt: now,
  };
  const steps: BuildStep[] = [
    { id: "check", title: { en: "Check your project", fa: "بررسی پروژه‌ات" }, detail: "validate" },
    { id: "bundle", title: { en: "Add your Python files + icon", fa: "افزودن فایل‌های پایتون و آیکون" }, detail: `${opts.projectFilesBytes} bytes` },
    { id: "python", title: { en: "Bundle Python runtime", fa: "همراه کردن پایتون" }, detail: opts.bundlePython ? "bundled" : "uses installed Python" },
    { id: "wrap", title: { en: "Wrap as app", fa: "تبدیل به برنامه" }, detail: artifact },
    { id: "deliver", title: { en: "Give you the app file", fa: "تحویل فایل برنامه" }, detail: targetLabel(opts.target, "en") },
  ];
  return {
    ok: true,
    plan: {
      manifest,
      workflowPath: "docs/ci/executable-export.yml",
      workflow: CI_WORKFLOW_TEMPLATE,
      steps,
      localAvailable: toolchain.localAvailable,
      localCommand: toolchain.localAvailable ? localBuildCommand(opts.target) : null,
      tauriConfig: tauriConfigSnippet(opts),
    },
  };
}

export function targetLabel(target: ExecutableTarget, lang: "en" | "fa"): string {
  const def = EXECUTABLE_TARGETS.find((t) => t.id === target) ?? EXECUTABLE_TARGETS[0];
  return lang === "fa" ? def.os.fa : def.os.en;
}

/** Fake-runner friendly local build invocation (real command only when toolchain exists). */
export async function runLocalExecutableBuild(
  opts: ExecutableOptions,
  run: (args: string[], timeoutMs: number) => Promise<{ exitCode: number; stdout: string; stderr: string }>,
): Promise<{ ok: boolean; code: "built" | "toolchain_missing" | "failed"; log: string; artifact?: string }> {
  const v = validateExecutableOptions(opts);
  if (!v.ok) return { ok: false, code: "failed", log: `invalid: ${v.errors.join(", ")}` };
  const res = await run(localBuildCommand(opts.target), 300000);
  if (res.exitCode !== 0) {
    const missing = /not found|no such file|enoent/i.test(`${res.stderr} ${res.stdout}`);
    return { ok: false, code: missing ? "toolchain_missing" : "failed", log: `${res.stdout}\n${res.stderr}`.trim() };
  }
  return { ok: true, code: "built", log: res.stdout, artifact: artifactName(v.appName, v.version, opts.target) };
}

export function parseExecutableOptions(raw: unknown): ExecutableOptions | null {
  const o = raw as any;
  if (!o || typeof o !== "object") return null;
  const targets: ExecutableTarget[] = ["windows", "macos", "linux"];
  if (!targets.includes(o.target)) return null;
  return {
    appName: String(o.appName ?? "").slice(0, 60),
    version: String(o.version ?? "1.0.0").slice(0, 20),
    projectName: String(o.projectName ?? "Project").slice(0, 60),
    projectFilesBytes: Number(o.projectFilesBytes) || 0,
    target: o.target,
    bundlePython: !!o.bundlePython,
    iconName: typeof o.iconName === "string" ? o.iconName.slice(0, 120) : undefined,
    iconBytes: Number(o.iconBytes) || undefined,
    iconMime: typeof o.iconMime === "string" ? o.iconMime.slice(0, 60) : undefined,
  };
}

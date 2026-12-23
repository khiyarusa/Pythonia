import { describe, expect, test } from "bun:test";
import {
  BUNDLED_PYTHON_MB,
  CI_WORKFLOW_TEMPLATE,
  EXECUTABLE_TARGETS,
  artifactName,
  buildExecutablePlan,
  estimateSizeMb,
  parseExecutableOptions,
  runLocalExecutableBuild,
  safeAppName,
  sizeReport,
  tauriConfigSnippet,
  validateExecutableOptions,
  validateIcon,
  validateVersion,
  type ExecutableOptions,
} from "../src/executable";

const base: ExecutableOptions = {
  appName: "Sara Studio",
  version: "1.2.0",
  projectName: "Sara Site",
  projectFilesBytes: 24 * 1024,
  target: "windows",
  bundlePython: true,
  iconName: "logo.png",
  iconBytes: 12000,
  iconMime: "image/png",
};

describe("stage 48 executable export core", () => {
  test("three targets (.exe, .app/.dmg, .AppImage) with plain labels", () => {
    expect(EXECUTABLE_TARGETS.map((t) => t.id)).toEqual(["windows", "macos", "linux"]);
    expect(EXECUTABLE_TARGETS[0].extension).toContain(".exe");
    expect(EXECUTABLE_TARGETS[1].extension).toContain(".app");
    expect(EXECUTABLE_TARGETS[2].extension).toContain(".AppImage");
    for (const t of EXECUTABLE_TARGETS) expect(/[\u0600-\u06FF]/.test(t.os.fa)).toBe(true);
    expect(artifactName("Sara Studio", "1.2.0", "windows")).toBe("Sara-Studio_1.2.0_x64-setup.exe");
    expect(artifactName("Sara Studio", "1.2.0", "macos")).toContain(".dmg");
    expect(artifactName("Sara Studio", "1.2.0", "linux")).toContain(".AppImage");
  });

  test("name/version/icon validation catches beginner mistakes cleanly", () => {
    expect(safeAppName(" My: App? ")).toBe("My App");
    expect(validateVersion("1.2.0")).toBe(true);
    expect(validateVersion("v1.2")).toBe(false);
    expect(validateIcon("logo.png", 12000, "image/png").ok).toBe(true);
    expect(validateIcon("logo.svg", 500, "image/svg+xml").ok).toBe(true);
    expect(validateIcon("bad.exe", 100).ok).toBe(false);
    expect(validateIcon("huge.png", 900 * 1024, "image/png").ok).toBe(false);
    expect(validateExecutableOptions({ ...base, appName: "A" }).ok).toBe(false);
    expect(validateExecutableOptions({ ...base, version: "nope" }).ok).toBe(false);
    expect(validateExecutableOptions(base).ok).toBe(true);
  });

  test("size estimate and size report are honest and positive", () => {
    const win = estimateSizeMb({ target: "windows", bundlePython: true, projectFilesBytes: 1024 * 1024 });
    expect(win).toBeGreaterThan(BUNDLED_PYTHON_MB);
    const noPy = estimateSizeMb({ target: "windows", bundlePython: false, projectFilesBytes: 1024 * 1024 });
    expect(win - noPy).toBeCloseTo(BUNDLED_PYTHON_MB, 1);
    const rep = sizeReport([{ path: "main.py", bytes: 5000 }, { path: "assets.dat", bytes: 1000 }]);
    expect(rep.totalBytes).toBe(6000);
    expect(rep.largest[0].path).toBe("main.py");
    expect(rep.count).toBe(2);
  });

  test("plan includes CI workflow template, manifest, steps and local command only when toolchain ready", () => {
    const remote = buildExecutablePlan(base, { localAvailable: false }, "2026-01-01T00:00:00Z");
    expect(remote.ok).toBe(true);
    expect(remote.plan?.manifest.artifact).toContain(".exe");
    expect(remote.plan?.manifest.estimatedSizeMb).toBeGreaterThan(30);
    expect(remote.plan?.workflow).toContain("windows-latest");
    expect(remote.plan?.workflow).toContain("macos-latest");
    expect(remote.plan?.workflow).toContain("ubuntu-22.04");
    expect(CI_WORKFLOW_TEMPLATE).toContain("upload-artifact");
    expect(remote.plan?.steps.length).toBeGreaterThanOrEqual(4);
    expect(remote.plan?.localCommand).toBeNull();
    const local = buildExecutablePlan(base, { localAvailable: true });
    expect(local.plan?.localCommand).toEqual(["bunx", "tauri", "build"]);
    expect(tauriConfigSnippet(base)).toContain("Sara Studio");
    expect(parseExecutableOptions(base)?.target).toBe("windows");
    expect(parseExecutableOptions({ ...base, target: "android" })).toBeNull();
  });

  test("local build helper distinguishes success, missing toolchain and failure", async () => {
    const ok = await runLocalExecutableBuild(base, async () => ({ exitCode: 0, stdout: "built", stderr: "" }));
    expect(ok.ok).toBe(true);
    expect(ok.code).toBe("built");
    expect(ok.artifact).toContain(".exe");
    const missing = await runLocalExecutableBuild(base, async () => ({ exitCode: 1, stdout: "", stderr: "command not found" }));
    expect(missing.ok).toBe(false);
    expect(missing.code).toBe("toolchain_missing");
    const failed = await runLocalExecutableBuild(base, async () => ({ exitCode: 2, stdout: "", stderr: "compile error" }));
    expect(failed.code).toBe("failed");
  });
});

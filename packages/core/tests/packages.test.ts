import { afterAll, describe, expect, test } from "bun:test";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  PACKAGE_CATALOG,
  addPackage,
  dependenciesOf,
  hasPackage,
  isValidRequirement,
  normalizeDependencies,
  packageById,
  parseRequirementName,
  removePackage,
  requirementFor,
  searchCatalog,
} from "../src/packages";
import { createProjectIR } from "../src/ir";
import { exportProjectFiles, generateRequirements, generatePyproject } from "../src/export";
import {
  defaultCommandRunner,
  ensureVenv,
  environmentStatus,
  installDependencies,
  parseFreezeOutput,
  projectVenvPython,
  readLock,
  readPreviousLock,
  rollbackLock,
  venvDirFor,
} from "../src/packages-manager";

const tmpRoots: string[] = [];
function tempVenvRoot(): string {
  const d = mkdtempSync(join(tmpdir(), "pythonia-venvs-"));
  process.env.PYTHONIA_VENV_ROOT = d;
  tmpRoots.push(d);
  return d;
}
afterAll(() => {
  delete process.env.PYTHONIA_VENV_ROOT;
  for (const d of tmpRoots) { try { rmSync(d, { recursive: true, force: true }); } catch { /* ignore */ } }
});

describe("package catalog", () => {
  test("catalog entries are complete and searchable in EN/FA", () => {
    expect(PACKAGE_CATALOG.length).toBeGreaterThanOrEqual(10);
    const ids = new Set<string>();
    const pips = new Set<string>();
    for (const p of PACKAGE_CATALOG) {
      expect(ids.has(p.id)).toBe(false);
      expect(pips.has(p.pip)).toBe(false);
      ids.add(p.id); pips.add(p.pip);
      expect(p.name.en.length).toBeGreaterThan(0);
      expect(p.summary.en.length).toBeGreaterThan(10);
      expect(/[\u0600-\u06FF]/.test(p.summary.fa)).toBe(true);
      expect(isValidRequirement(requirementFor(p))).toBe(true);
      expect(["small", "medium", "large"]).toContain(p.size);
    }
    expect(searchCatalog("telegram").some((p) => p.id === "python-telegram-bot")).toBe(true);
    expect(searchCatalog("جدول").some((p) => p.id === "pandas")).toBe(true);
    expect(packageById("requests")?.pip).toBe("requests");
    expect(packageById("nope")).toBeUndefined();
  });
  test("requirement validation rejects injection attempts and dedupes", () => {
    for (const bad of ["", "requests; rm -rf /", "foo bar", "a && b", "$$$", "x`echo`", "a\nb"]) {
      expect(isValidRequirement(bad)).toBe(false);
    }
    for (const ok of ["requests>=2.31", "uvicorn[standard]>=0.30", "python-telegram-bot>=21.0", "pytest==8.2.0", "flask", "numpy~=2.0"]) {
      expect(isValidRequirement(ok)).toBe(true);
    }
    const norm = normalizeDependencies(["requests>=2.31", "Requests>=2.0", "rich", "", "bad;spec"]);
    expect(norm.ok).toBe(false);
    expect(norm.invalid).toEqual(["bad;spec"]);
    expect(norm.dependencies).toEqual(["requests>=2.31", "rich"]);
    expect(parseRequirementName("python-telegram-bot>=21")).toBe("python-telegram-bot");
  });
  test("project dependency helpers add/remove without duplicates", () => {
    let p = createProjectIR("p", "Demo", "blank");
    const req = packageById("requests")!;
    const rich = packageById("rich")!;
    p = addPackage(p, req);
    p = addPackage(p, rich);
    p = addPackage(p, req);
    expect(dependenciesOf(p)).toEqual(["requests>=2.31", "rich>=13.7"]);
    expect(hasPackage(p, req)).toBe(true);
    p = removePackage(p, req);
    expect(dependenciesOf(p)).toEqual(["rich>=13.7"]);
    expect(hasPackage(p, req)).toBe(false);
    // invalid dependency never gets saved
    const same = { ...p, settings: { ...p.settings, dependencies: ["rich>=13.7", "bad;x"] } };
    expect(dependenciesOf(same)).toEqual(["rich>=13.7"]);
  });
  test("export writes dependencies into requirements.txt, pyproject.toml and .env.example for dotenv", () => {
    let p = createProjectIR("p", "With Deps", "blank");
    p = addPackage(p, packageById("requests")!);
    p = addPackage(p, packageById("python-dotenv")!);
    const req = generateRequirements(p);
    expect(req).toContain("requests>=2.31\n");
    expect(req).toContain("python-dotenv>=1.0\n");
    expect(req.split("\n").filter((l) => l.startsWith("#")).length).toBe(1);
    const pyproj = generatePyproject(p);
    expect(pyproj).toContain('dependencies = ["requests>=2.31", "python-dotenv>=1.0"]');
    const files = exportProjectFiles(p);
    const env = files.find((f) => f.path === ".env.example");
    expect(env).toBeTruthy();
    expect(env!.content).toContain("Never commit .env");
    // no deps -> no .env.example
    const plain = createProjectIR("q", "Plain", "blank");
    expect(exportProjectFiles(plain).some((f) => f.path === ".env.example")).toBe(false);
  });
});

describe("venv and pip manager (injected runner)", () => {
  const fakeRunner = (opts: { failInstall?: boolean; freeze?: string } = {}) => {
    const calls: string[][] = [];
    const run = async (args: string[], _timeout: number, _cwd?: string) => {
      calls.push(args);
      if (args[1] === "-m" && args[2] === "venv") {
        const dir = args[3];
        const p = process.platform === "win32" ? join(dir, "Scripts", "python.exe") : join(dir, "bin", "python");
        require("node:fs").mkdirSync(require("node:path").dirname(p), { recursive: true });
        writeFileSync(p, "fake");
        return { exitCode: 0, stdout: "", stderr: "" };
      }
      if (args.includes("install")) {
        if (opts.failInstall) return { exitCode: 1, stdout: "", stderr: "ERROR: Could not find a version that satisfies the requirement" };
        return { exitCode: 0, stdout: "Successfully installed requests-2.32.0", stderr: "" };
      }
      if (args.includes("freeze")) {
        return { exitCode: 0, stdout: opts.freeze ?? "requests==2.32.0\nurllib3==2.2.0\n", stderr: "" };
      }
      return { exitCode: 0, stdout: "", stderr: "" };
    };
    return { calls, run };
  };

  test("ensureVenv creates once and reuses; pip install writes lockfile with freeze output", async () => {
    const root = tempVenvRoot();
    const fake = fakeRunner();
    const id = "proj-install";
    expect(existsSync(venvDirFor(id))).toBe(false);
    const first = await ensureVenv(id, { run: fake.run });
    expect(first.ok).toBe(true);
    expect(first.created).toBe(true);
    expect(projectVenvPython(id)).toBeTruthy();
    expect(first.status?.venvExists).toBe(true);
    const second = await ensureVenv(id, { run: fake.run });
    expect(second.ok).toBe(true);
    expect(second.created).toBe(false);
    expect(fake.calls.filter((c) => c[2] === "venv").length).toBe(1);

    const res = await installDependencies(id, ["requests>=2.31", "Requests>=2.0"], { run: fake.run });
    expect(res.ok).toBe(true);
    expect(res.installed).toEqual([{ name: "requests", version: "2.32.0" }, { name: "urllib3", version: "2.2.0" }]);
    expect(res.requirements).toEqual(["requests>=2.31"]);
    const installCall = fake.calls.find((c) => c.includes("install"))!;
    expect(installCall).toContain("requests>=2.31");
    expect(installCall.filter((x) => x.startsWith("Requests"))).toEqual([]);
    const lock = readLock(id)!;
    expect(lock.requirements).toEqual(["requests>=2.31"]);
    expect(lock.installed.length).toBe(2);
    expect(environmentStatus(id).lock?.requirements).toEqual(["requests>=2.31"]);
  });

  test("invalid requirements are rejected before touching the venv; pip failures keep old lockfile", async () => {
    const root = tempVenvRoot();
    const bad = await installDependencies("p", ["bad; rm -rf /"], { run: fakeRunner().run });
    expect(bad.ok).toBe(false);
    expect(bad.error).toBe("invalid_requirement");
    expect(bad.invalid).toEqual(["bad; rm -rf /"]);

    const id = "proj-fail";
    const okRun = fakeRunner();
    const ok = await installDependencies(id, ["rich>=13.7"], { run: okRun.run });
    expect(ok.ok).toBe(true);
    const lockBefore = readFileSync(join(root, require("node:path").basename(require("node:path").dirname(venvDirFor(id))), "pythonia.lock.json"), "utf8");

    const failRun = fakeRunner({ failInstall: true });
    const failed = await installDependencies(id, ["requests>=2.31"], { run: failRun.run });
    expect(failed.ok).toBe(false);
    expect(failed.error).toBe("install_failed");
    expect(failed.log).toContain("Could not find a version");
    expect(readLock(id)!.requirements).toEqual(["rich>=13.7"]);
    const lockPath = join(require("node:path").dirname(venvDirFor(id)), "pythonia.lock.json");
    expect(readFileSync(lockPath, "utf8")).toBe(lockBefore);

    // successful second install rotates previous lock so rollback can restore
    const ok2 = await installDependencies(id, ["rich>=13.7", "requests>=2.31"], { run: fakeRunner().run });
    expect(ok2.ok).toBe(true);
    expect(readPreviousLock(id)?.requirements).toEqual(["rich>=13.7"]);
    expect(rollbackLock(id).ok).toBe(true);
    expect(readLock(id)!.requirements).toEqual(["rich>=13.7"]);
  });

  test("parseFreezeOutput handles extras/markers and duplicates", () => {
    const pkgs = parseFreezeOutput("requests==2.32.0\nRequests==2.0.0\nurllib3==2.2.0\n-e git+https://x\n");
    expect(pkgs).toEqual([{ name: "requests", version: "2.32.0" }, { name: "urllib3", version: "2.2.0" }]);
  });

  test("real venv creation works with the system Python and reports status", async () => {
    tempVenvRoot();
    const id = "proj-real-venv";
    const res = await ensureVenv(id, { timeoutMs: 90_000 });
    expect(res.ok).toBe(true);
    expect(res.status?.venvExists).toBe(true);
    const status = environmentStatus(id);
    expect(status.pythonPath.length).toBeGreaterThan(0);
    const ver = await defaultCommandRunner([status.pythonPath, "--version"], 10_000);
    expect(ver.exitCode).toBe(0);
    expect(ver.stdout + ver.stderr).toContain("Python");
  }, 120_000);
});

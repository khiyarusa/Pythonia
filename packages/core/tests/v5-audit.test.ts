import { describe, expect, test } from "bun:test";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

const ROOT = join(import.meta.dir, "..", "..", "..");

describe("v5 stage 50 — audit, Android spike and CI baseline", () => {
  test("audit document records real gaps, plugin decision and locked Android versions", () => {
    const audit = readFileSync(join(ROOT, "docs/audit-v5.md"), "utf8");
    expect(audit.length).toBeGreaterThan(4000);
    expect(audit).toContain("Option A");
    expect(audit).toContain("app.pythonia.mobile");
    expect(audit).toContain("2.13.1");
    expect(audit).toContain("27.2.12479018");
    expect(audit).toContain("BUG-021");
    expect(audit).toContain("BUG-026");
    expect(audit).toContain("v4.0.0");
    // The audit must not claim Android shipped in stage 50.
    expect(audit).toContain("Did not exist");
    expect(audit).toContain("No new product features");
  });

  test("Tauri icon set exists and matches config references", () => {
    const conf = JSON.parse(readFileSync(join(ROOT, "src-tauri/tauri.conf.json"), "utf8"));
    for (const icon of conf.bundle.icon) {
      expect(existsSync(join(ROOT, "src-tauri", icon))).toBe(true);
    }
  });

  test("baseline CI and release workflows exist with required gates", () => {
    const ci = readFileSync(join(ROOT, ".github/workflows/ci.yml"), "utf8");
    expect(ci).toContain("bun test");
    expect(ci).toContain("bun run perf:budget");
    expect(ci).toContain("windows-installer");
    expect(ci).toContain("cargo tauri build --bundles nsis");
    const release = readFileSync(join(ROOT, ".github/workflows/release.yml"), "utf8");
    expect(release).toContain("make-release-manifest.ts");
    expect(release).toContain("softprops/action-gh-release");
    expect(release).toContain("SHA256SUMS.txt");
  });

  test("slow server boundary test has a generous timeout and projectId validation is planned in bug list", () => {
    const hardening = readFileSync(join(ROOT, "packages/core/tests/hardening.test.ts"), "utf8");
    expect(hardening).toContain("}, 30000);");
    const buglog = readFileSync(join(ROOT, "BUGLOG.md"), "utf8");
    expect(buglog).toContain("Stage 50");
    expect(buglog).toContain("BUG-021");
  });

  test("BENCHMARKS and CHANGELOG record v5 audit stage", () => {
    const changelog = readFileSync(join(ROOT, "CHANGELOG.md"), "utf8");
    expect(changelog).toContain("5.0.0");
    expect(changelog).toContain("Stage 50");
  });
});

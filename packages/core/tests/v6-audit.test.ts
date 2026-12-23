import { describe, expect, test } from "bun:test";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

const ROOT = join(import.meta.dir, "..", "..", "..");
const read = (rel: string) => readFileSync(join(ROOT, rel), "utf8");

describe("stage 60 — v6 truth audit & reproducible baselines", () => {
  test("audit document and machine-readable baseline exist with locked numbers", () => {
    const doc = read("docs/112-v6-audit.md");
    expect(doc.length).toBeGreaterThan(4000);
    expect(existsSync(join(ROOT, "docs/perf/v6-baseline.json"))).toBe(true);
    const base = JSON.parse(read("docs/perf/v6-baseline.json"));
    expect(base.stage).toBe(60);
    // Locked v5 numbers must match the JSON the audit script produces.
    expect(base.bundle.jsGzip).toBe(105420);
    expect(base.bundle.jsRaw).toBe(330234);
    expect(base.bundle.cssGzip).toBe(20317);
    expect(doc).toContain("330,234");
    expect(doc).toContain("105,420");
    expect(doc).toContain("20,317");
    expect(doc).toContain("30.4 FPS");
    expect(doc).toContain("53.3 FPS");
    // Canvas share baseline is at/above the v6 rule already.
    expect(base.pages["workspace-desktop-en"].canvasShare).toBeGreaterThanOrEqual(0.75);
    expect(base.pages["workspace-1440-en"].canvasShare).toBeGreaterThanOrEqual(0.75);
    expect(base.pages["workspace-1440-fa"].canvasShare).toBeGreaterThanOrEqual(0.75);
    // Home choices and beginner categories are within budget.
    expect(base.pages["home-desktop-en"].choiceCards).toBeLessThanOrEqual(3);
    expect(base.pages["home-desktop-fa"].choiceCards).toBeLessThanOrEqual(3);
    expect(base.static.beginnerToolboxCategories.en).toBeLessThanOrEqual(8);
    expect(base.static.beginnerToolboxCategories.fa).toBeLessThanOrEqual(8);
    // All primary screens are recorded in EN and FA, desktop and phone.
    for (const screen of ["home", "templates", "learn", "gallery", "settings", "workspace"]) {
      expect(base.pages[`${screen}-desktop-en`]).toBeTruthy();
      expect(base.pages[`${screen}-desktop-fa`]).toBeTruthy();
    }
    expect(base.pages["home-mobile-en"]).toBeTruthy();
    expect(base.pages["workspace-mobile-fa"]).toBeTruthy();
  });

  test("audit script is wired into npm scripts and CI so baselines are reproducible", () => {
    const pkg = JSON.parse(read("package.json"));
    expect(pkg.scripts["audit:v6"]).toBe("bun run scripts/v6-audit.ts");
    const ci = read(".github/workflows/ci.yml");
    expect(ci).toContain("bun run audit:v6");
    const script = read("scripts/v6-audit.ts");
    expect(script).toContain("docs/perf/v6-baseline.json");
    expect(script).toContain("canvasShare");
    expect(script).toContain("BEGINNER_BLOCK_TYPES");
  });

  test("audit records known v5 clutter and jargon debt explicitly", () => {
    const doc = read("docs/112-v6-audit.md");
    expect(doc).toContain("BUG-051");
    expect(doc).toContain("BUG-052");
    expect(doc).toContain("BUG-053");
    expect(doc).toContain("Templates shows 6 primary buttons");
    const buglog = read("BUGLOG.md");
    expect(buglog).toContain("BUG-051");
    expect(buglog).toContain("BUG-052");
    expect(buglog).toContain("BUG-053");
    const changelog = read("CHANGELOG.md");
    expect(changelog).toContain("Stage 60");
  });
});

import { describe, expect, test } from "bun:test";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

const ROOT = join(import.meta.dir, "..", "..", "..");
const read = (rel: string) => readFileSync(join(ROOT, rel), "utf8");

describe("stage 75 — vertical-letter class fix, detector and policy audit", () => {
  test("text-layout audit report is green over all 80 states and broken fixture is flagged", () => {
    const path = join(ROOT, "docs/perf/v7-text-layout-audit.json");
    expect(existsSync(path)).toBe(true);
    const audit = JSON.parse(read("docs/perf/v7-text-layout-audit.json"));
    expect(audit.stage).toBe(75);
    expect(audit.passed).toBe(true);
    expect(audit.totalStates).toBe(80);
    expect(audit.totalFlags).toBe(0);
    expect(audit.rows.length).toBe(80);
    for (const r of audit.rows) {
      expect(r.flags).toEqual([]);
      expect(r.policyFlags).toEqual([]);
      expect(r.letterFlags).toEqual([]);
      expect(r.labelFlags).toEqual([]);
      expect(r.overflowX).toBe(false);
    }
    const broken = audit.brokenFixture;
    const found = (broken.flags?.length ?? 0) + (broken.policyFlags?.length ?? 0) + (broken.letterFlags?.length ?? 0);
    expect(found).toBeGreaterThanOrEqual(2);
    expect(broken.flags.some((f: any) => f.kind === "stacked-element" || f.kind === "stacked-word")).toBe(true);
    expect(broken.policyFlags.some((f: any) => f.kind === "overflow-wrap:anywhere")).toBe(true);
    // all 4 viewports x 2 languages represented
    const vps = new Set(audit.rows.map((r: any) => `${r.viewport.width}x${r.viewport.height}-${r.lang}`));
    for (const v of ["1366x768-en", "1366x768-fa", "390x844-en", "390x844-fa", "910x512-en", "910x512-fa", "683x384-en", "683x384-fa"]) {
      expect(vps.has(v)).toBe(true);
    }
  });

  test("fix policy is present in CSS and helpers have contracts", () => {
    const css = read("apps/desktop/src/styles/app.css");
    expect(css).toContain('[dir="rtl"] body * { letter-spacing: normal !important; }');
    expect(css).toContain("overflow-wrap: break-word");
    expect(css).toContain("min-inline-size: 12ch");
    expect(css).toContain("minmax(0, 1fr)");
    expect(css).not.toContain("overwrote-sentinel");
    // prose selectors no longer use anywhere
    const proseRules = css.split("\n").filter((l) => /\.(workspace-title|project-card h3|test-fail-msg|var-value)/.test(l) && l.includes("overflow-wrap: anywhere"));
    expect(proseRules.length).toBe(0);
    const text = read("packages/core/src/text.ts");
    expect(text).toContain("Contract: wrapPolicy");
    expect(text).toContain("Contract: truncateForChip");
    expect(text).toContain('case "code":');
    expect(text).toContain("minInlineSize: \"12ch\"");
  });

  test("detector is wired into package scripts and CI with broken fixture + screenshots", () => {
    const pkg = JSON.parse(read("package.json"));
    expect(pkg.scripts["audit:text-layout"]).toBe("bun run scripts/audit-text-layout.ts");
    const ci = read(".github/workflows/ci.yml");
    expect(ci).toContain("bun run audit:text-layout");
    expect(ci).toContain("docs/screenshots/stage75-*.png");
    const script = read("scripts/audit-text-layout.ts");
    expect(script).toContain("BROKEN_HTML");
    expect(script).toContain("broken fixture");
    expect(script).toContain("policyFlags");
    expect(script).toContain("letterFlags");
    expect(script).toContain("labelFlags");
    expect(script).toContain("stage75-");
    const buglog = read("BUGLOG.md");
    expect(buglog).toContain("BUG-057");
    expect(buglog).toMatch(/BUG-057[^\n]*fixed stage 75/);
    const progress = read("PROGRESS.md");
    expect(progress).toContain("Stage 75");
  });
});

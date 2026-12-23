import { describe, expect, test } from "bun:test";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { PERF_BUDGETS, withinBudget } from "../src/performance";

const ROOT = join(import.meta.dir, "..", "..", "..");

describe("Stage 36 performance budgets", () => {
  test("numeric budgets are sane and helpers behave", () => {
    expect(PERF_BUDGETS.entryJsRawBytes).toBeLessThan(1024 * 1024);
    expect(PERF_BUDGETS.entryJsGzipBytes).toBeLessThan(300 * 1024);
    expect(PERF_BUDGETS.cssGzipBytes).toBeLessThan(50 * 1024);
    expect(PERF_BUDGETS.codegen500Ms).toBeLessThanOrEqual(250);
    expect(PERF_BUDGETS.memoryRssBytes).toBeLessThanOrEqual(1024 * 1024 * 1024);
    expect(withinBudget(10, 20)).toBe(true);
    expect(withinBudget(21, 20)).toBe(false);
    expect(withinBudget(Number.NaN, 20)).toBe(false);
  });

  test("perf budget script, build splitting and CI gate are wired", () => {
    const pkg = JSON.parse(readFileSync(join(ROOT, "package.json"), "utf8"));
    expect(pkg.scripts["perf:budget"]).toContain("scripts/perf-budget.ts");
    const build = readFileSync(join(ROOT, "apps/desktop/build.ts"), "utf8");
    expect(build).toContain("--splitting");
    const script = readFileSync(join(ROOT, "scripts/perf-budget.ts"), "utf8");
    expect(script).toContain("gzipSync");
    expect(script).toContain("process.memoryUsage().rss");
    expect(script).toContain("docs/perf/3.0-after.json");
    const ci = readFileSync(join(ROOT, ".github/workflows/ci.yml"), "utf8");
    expect(ci).toContain("bun run perf:budget");
  });

  test("lazy loading splits heavy views and dialogs", () => {
    const app = readFileSync(join(ROOT, "apps/desktop/src/App.tsx"), "utf8");
    for (const name of ["Workspace", "Settings", "Wizard", "Tour", "ImportDialog", "TemplatesView", "LearnView", "GalleryView"]) {
      expect(app).toContain(`const ${name} = lazy(() => import`);
    }
    expect(app).toContain("<Suspense");
    const ws = readFileSync(join(ROOT, "apps/desktop/src/components/Workspace.tsx"), "utf8");
    for (const name of ["ExportDialog", "PackagesDialog", "MarketplaceDialog", "DataDialog", "DebugDialog", "TestsDialog", "ProfilerDialog", "ReplDialog", "ShareDialog", "CommentsDialog", "HistoryDialog", "ClassroomDialog"]) {
      expect(ws).toContain(`const ${name} = lazy(() => import`);
    }
  });

  test("perf report doc + after JSON exist and record before/after numbers", () => {
    const doc = readFileSync(join(ROOT, "docs/perf-v3.md"), "utf8");
    expect(doc).toContain("Before → after");
    expect(doc).toContain("−71.4%");
    expect(doc).toContain("534,858");
    expect(existsSync(join(ROOT, "docs/perf/3.0-after.json"))).toBe(true);
    const report = JSON.parse(readFileSync(join(ROOT, "docs/perf/3.0-after.json"), "utf8"));
    expect(report.passed).toBe(true);
    expect(report.bundle.jsRaw).toBeLessThanOrEqual(PERF_BUDGETS.entryJsRawBytes);
    expect(report.core.validate500Ms).toBeLessThanOrEqual(PERF_BUDGETS.validate500Ms);
  });
});

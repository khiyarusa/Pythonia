import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { PERF_BUDGETS, withinBudget } from "../src/performance";

const ROOT = join(import.meta.dir, "..", "..", "..");
const read = (rel: string) => readFileSync(join(ROOT, rel), "utf8");

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe("stage 79 — bundle diet budgets, lazy collab, profile evidence", () => {
  test("withinBudget contract + 500 random pairs (seed 0x79b0a)", () => {
    for (let i = 0; i < 500; i++) {
      const rng = mulberry32(0x79b0a + i);
      const budget = Math.floor(rng() * 200000);
      const value = Math.floor(rng() * 220000);
      expect(withinBudget(value, budget)).toBe(value <= budget);
      expect(withinBudget(NaN, budget)).toBe(false);
      expect(withinBudget(value, NaN)).toBe(false);
      // shrinking value never turns pass into fail
      if (withinBudget(value, budget)) expect(withinBudget(Math.max(0, value - 1), budget)).toBe(true);
    }
  });

  test("v7 entry JS budgets tightened to stage 79 numbers and −5% target met", () => {
    expect(PERF_BUDGETS.entryJsRawBytes).toBe(256000);
    expect(PERF_BUDGETS.entryJsGzipBytes).toBe(86000);
    expect(PERF_BUDGETS.cssGzipBytes).toBeLessThanOrEqual(27400);
    const report = JSON.parse(read("docs/perf/v7-core-profile.json"));
    expect(report.stage).toBe(79);
    expect(report.passed).toBe(true);
    expect(report.bundle.entry.jsGzip).toBeLessThanOrEqual(PERF_BUDGETS.entryJsGzipBytes);
    expect(report.bundle.targetJsGzipMinus5PctFromStage70).toBe(86194);
    expect(report.bundle.entry.jsGzip).toBeLessThanOrEqual(report.bundle.targetJsGzipMinus5PctFromStage70);
    expect(report.bundle.deltaVsStage70.jsGzipPct).toBeLessThanOrEqual(-5);
    expect(report.lazyWins.collabDecodersLazy).toBe(true);
    expect(report.lazyWins.classroomStoreLazy).toBe(true);
    expect(report.lazyWins.staticCollabValueImportAbsent).toBe(true);
    expect(report.bundle.lazyLoad.additionalGzipBytes).toBeLessThan(20000);
    expect(report.core.statements[5000].validateMs).toBeLessThan(50);
    expect(report.core.stress5000Blocks100Files.exportZipMs).toBeLessThan(500);
  });

  test("App keeps collab/share/classroom lazily loaded and build cleans stale chunks", () => {
    const app = read("apps/desktop/src/App.tsx");
    expect(app).toContain('await import("../../../packages/core/src/collab")');
    expect(app).toContain('import("./collabStore")');
    expect(app).not.toMatch(/import\s*\{[^}]*decodeShareBundle/);
    expect(app).not.toContain('import { saveClassroom } from "./collabStore";');
    const build = read("apps/desktop/build.ts");
    expect(build).toContain('rmSync("dist"');
    const bench = read("scripts/bench-v7.ts");
    expect(bench).toContain("v7-core-profile.json");
    const pkg = JSON.parse(read("package.json"));
    expect(pkg.scripts["bench:v7"]).toContain("scripts/bench-v7.ts");
  });
});

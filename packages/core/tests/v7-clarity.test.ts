import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { GOLDEN_PATH_MAX_CLICKS, summarizeClutter, withinClickBudget, type ClutterControl } from "../src/clarity";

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

describe("stage 78 — beginner clarity contracts, golden path click budget, wrong-rail guard", () => {
  test("summarizeClutter counts + limits with 500 random control sets (seed 0x78c1e)", () => {
    const rng = mulberry32(0x78c1e);
    const kinds = ["primary", "secondary", "rail", "topbar", "other"] as const;
    for (let i = 0; i < 500; i++) {
      const n = Math.floor(rng() * 45);
      const controls: ClutterControl[] = Array.from({ length: n }, (_, j) => ({
        id: `c${j}`,
        kind: kinds[Math.floor(rng() * kinds.length)],
        visible: rng() > 0.25,
        hasAccessibleName: rng() > 0.08,
        primary: rng() > 0.88,
        choice: rng() > 0.85,
      }));
      const maxPrimary = rng() > 0.5 ? 1 : 3;
      const maxChoices = rng() > 0.5 ? 3 : 2;
      const s = summarizeClutter(controls, { maxPrimary, maxChoices });
      const vis = controls.filter((c) => c.visible);
      expect(s.visibleInteractive).toBe(vis.length);
      expect(s.primaryActions).toBe(vis.filter((c) => c.primary).length);
      expect(s.choiceCards).toBe(vis.filter((c) => c.choice).length);
      expect(s.unlabeled).toBe(vis.filter((c) => !c.hasAccessibleName).length);
      expect(s.hasObviousPrimary).toBe(s.primaryActions === 1);
      const shouldFlag = s.primaryActions > maxPrimary || s.choiceCards > maxChoices || s.unlabeled > 0;
      expect(s.issues.length > 0).toBe(shouldFlag);
      expect(s.visibleInteractive).toBeGreaterThanOrEqual(s.primaryActions);
      expect(s.visibleInteractive).toBeLessThanOrEqual(n);
    }
    // malformed input never throws
    expect(summarizeClutter(null as any).issues.length).toBeGreaterThan(0);
    expect(summarizeClutter([null as any, { visible: true, hasAccessibleName: true, kind: "other" }]).visibleInteractive).toBe(1);
    expect(summarizeClutter([], { maxPrimary: -5, maxChoices: NaN }).issues).toEqual([]);
  });

  test("withinClickBudget boundary + 500 random values + monotonicity", () => {
    expect(GOLDEN_PATH_MAX_CLICKS).toBe(8);
    expect(withinClickBudget(0)).toBe(true);
    expect(withinClickBudget(6)).toBe(true);
    expect(withinClickBudget(8)).toBe(true);
    expect(withinClickBudget(9)).toBe(false);
    expect(withinClickBudget(NaN)).toBe(false);
    expect(withinClickBudget(-1)).toBe(false);
    expect(withinClickBudget(Infinity)).toBe(false);
    const rng = mulberry32(0x78b0d);
    for (let i = 0; i < 500; i++) {
      const c = Math.floor(rng() * 20);
      const ok = withinClickBudget(c);
      expect(ok).toBe(c <= 8);
      expect(withinClickBudget(c + 1) && !ok).toBe(false);
    }
  });

  test("clarity audit script, CI wiring and baseline evidence exist", () => {
    const script = read("scripts/shots-stage78.ts");
    expect(script).toContain("visibleInteractive");
    expect(script).toContain("problems-panel");
    expect(script).toContain("physicalRight");
    expect(script).toContain("rail-tips");
    const ci = read(".github/workflows/ci.yml");
    expect(ci).toContain("audit:v7-clarity");
    expect(ci).toContain("stage78-*.png");
    const ev = JSON.parse(read("docs/perf/v7-clarity-evidence.json"));
    expect(ev.stage).toBe(78);
    expect(ev.screens.length).toBeGreaterThanOrEqual(12);
    for (const row of ev.screens) {
      expect(row.visibleInteractive).toBeGreaterThan(0);
      expect(row.primaryActions).toBeLessThanOrEqual(1);
      expect(row.unlabeled).toBe(0);
      expect(row.overflowX).toBe(false);
    }
    expect(ev.golden.length).toBeGreaterThanOrEqual(4);
    for (const g of ev.golden) {
      expect(g.ok).toBe(true);
      expect(g.clicks).toBeLessThanOrEqual(8);
      expect(g.tipOverlap).toBe(false);
    }
    expect(ev.guideSkip).toBeTruthy();
    expect(ev.rail.physicalRight).toBe(true);
    expect(ev.rail.faPhysicalRight).toBe(true);
    expect(ev.problems.length).toBeGreaterThanOrEqual(2);
    for (const p of ev.problems) expect(p.fixed).toBe(true);
  });
});

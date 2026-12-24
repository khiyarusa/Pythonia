import { describe, expect, test } from "bun:test";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

const ROOT = join(import.meta.dir, "..", "..", "..");
const read = (rel: string) => readFileSync(join(ROOT, rel), "utf8");

describe("stage 73 — contextual tips evidence + wiring", () => {
  test("browser evidence: no auto-open, <=3 tips/actions, tips-only golden path EN/FA desktop+phone", () => {
    const path = join(ROOT, "docs/perf/v7-tips-evidence.json");
    expect(existsSync(path)).toBe(true);
    const ev = JSON.parse(read("docs/perf/v7-tips-evidence.json"));
    expect(ev.stage).toBe(73);
    expect(ev.golden.length).toBe(4);
    for (const g of ev.golden) {
      expect(g.fails).toEqual([]);
      expect(g.autoOpened).toBe(false);
      expect(g.dot).toBe(true);
      expect(g.tipCount).toBeLessThanOrEqual(3);
      expect(g.actionCount).toBeLessThanOrEqual(3);
      expect(g.beforeBlocks).toBe(0);
      expect(g.afterBlocks).toBeGreaterThan(0);
      expect(g.status).toBe("exited");
      expect(g.out).toContain("Hello");
      expect(g.clicks).toBeLessThanOrEqual(8);
    }
    expect(ev.autoOpen.every((a: any) => a.autoOpened === false && a.dot === true)).toBe(true);
    expect(ev.dismiss.length).toBe(2);
    for (const d of ev.dismiss) {
      expect(d.pre.ok).toBe(true);
      expect(d.pre.gone1).toBe(true);
      expect(d.pre.gone2).toBe(true);
      expect(d.pre.stored).toBe(true);
      expect(d.post.ok).toBe(true);
      expect(d.post.gone).toBe(true);
      expect(d.post.stored).toBe(true);
    }
    expect(ev.tutorial.length).toBe(2);
    for (const t of ev.tutorial) {
      expect(t.before.guideVisible).toBe(true);
      expect(t.before.tutorialTip).toBe(true);
      expect(t.before.actions).toBeLessThanOrEqual(3);
      expect(t.after.guideGone).toBe(true);
    }
  });

  test("UI wiring: Workspace uses selectTips, dismiss storage, tip actions, rail dot and no auto-open", () => {
    const ws = read("apps/desktop/src/components/Workspace.tsx");
    expect(ws).toContain("selectTips");
    expect(ws).toContain("tipContextKey");
    expect(ws).toContain("pythonia.tips.dismissed.v1");
    expect(ws).toContain("data-testid=\"tips-dot\"");
    expect(ws).toContain("data-testid={`tip-card-${tip.id}`}");
    expect(ws).toContain("data-testid={`tip-action-${action.id}`}");
    expect(ws).toContain("add-first-block");
    expect(ws).toContain("tips-empty");
    // no auto-open effect on tips panel
    expect(ws).not.toContain('dispatchPanel({ type: "open", panel: "tips" })');
    const css = read("apps/desktop/src/styles/app.css");
    expect(css).toContain(".v7-rail-dot");
    expect(css).toContain(".tip-card");
  });

  test("tips script and CI wiring exist", () => {
    const pkg = JSON.parse(read("package.json"));
    expect(pkg.scripts["audit:v7-tips"]).toBe("bun run scripts/shots-stage73.ts");
    const ci = read(".github/workflows/ci.yml");
    expect(ci).toContain("bun run audit:v7-tips");
    expect(ci).toContain("docs/screenshots/stage73-*.png");
    const script = read("scripts/shots-stage73.ts");
    expect(script).toContain("no tip auto-opens");
    expect(script).toContain("stage73-tips-");
    expect(script).toContain("dismiss persists");
    expect(script).toContain("tips alone");
  });

  test("docs record stage 73 decisions/evidence", () => {
    const doc = read("docs/baseline-v7.md");
    expect(doc).toContain("Stage 73");
  });
});

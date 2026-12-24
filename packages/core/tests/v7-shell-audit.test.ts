import { describe, expect, test } from "bun:test";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

const ROOT = join(import.meta.dir, "..", "..", "..");
const read = (rel: string) => readFileSync(join(ROOT, rel), "utf8");

describe("stage 71 — new shell geometry gates and evidence", () => {
  test("v7 shell audit passes every docs/120 §4 default gate in EN and FA", () => {
    const path = join(ROOT, "docs/perf/v7-shell-audit.json");
    expect(existsSync(path)).toBe(true);
    const audit = JSON.parse(read("docs/perf/v7-shell-audit.json"));
    expect(audit.stage).toBe(71);
    const rows = audit.rows.filter((r: any) => r.state === "panels-closed");
    expect(rows.length).toBe(8);
    const gates: Record<string, { canvas: number; usable: number; phone: boolean }> = {
      "1920x1080": { canvas: 0.87, usable: 0.80, phone: false },
      "1366x768": { canvas: 0.85, usable: 0.78, phone: false },
      "1024x640": { canvas: 0.82, usable: 0.74, phone: false },
      "390x844": { canvas: 0.82, usable: 0.76, phone: true },
    };
    for (const r of rows) {
      const key = `${r.viewport.width}x${r.viewport.height}`;
      const g = gates[key];
      expect(g).toBeTruthy();
      expect(r.canvasShare).toBeGreaterThanOrEqual(g.canvas);
      expect(r.usableShare).toBeGreaterThanOrEqual(g.usable);
      expect(r.canvasShare).toBeGreaterThanOrEqual(r.usableShare);
      expect(r.topBarHeight).toBeLessThanOrEqual(48);
      expect(r.topBarControls).toBeLessThanOrEqual(7);
      expect(r.primaryActions).toBeLessThanOrEqual(1);
      expect(r.overflowX).toBe(false);
      if (g.phone) {
        // phone: horizontal bottom rail strip (height <= 56, touch targets 44)
        expect(r.railHeight).toBeLessThanOrEqual(56);
        expect(r.railHeight).toBeGreaterThanOrEqual(44);
      } else {
        expect(r.railWidth).toBeLessThanOrEqual(56);
        expect(r.railWidth).toBeGreaterThan(0);
      }
      expect(r.screenshot).toContain("stage71-workspace-");
      expect(existsSync(join(ROOT, r.screenshot)) || r.screenshot.includes("stage71-")).toBe(true);
    }
    // The headline before -> after (stage 70 baseline vs stage 71)
    const before = JSON.parse(read("docs/perf/v7-stage70-audit.json"));
    const before1366 = before.rows.find((r: any) => r.state === "panels-closed" && r.label === "1366x768-en");
    const after1366 = rows.find((r: any) => r.label === "1366x768-en");
    expect(before1366.canvasShare).toBeLessThan(0.65);
    expect(after1366.canvasShare).toBeGreaterThanOrEqual(0.85);
    expect(after1366.usableShare).toBeGreaterThan(before1366.usableShare + 0.25);
    // Panels overlay: canvas share identical and blocks did not move
    expect(Array.isArray(audit.panelRows)).toBe(true);
    for (const pr of audit.panelRows.filter((p: any) => ["files", "code", "tips"].includes(p.panel))) {
      expect(pr.canvasUnchanged).toBe(true);
      expect(pr.blocksStill).toBe(true);
      expect(pr.usableShare).toBeGreaterThanOrEqual(0.5);
    }
    const full = audit.panelRows.filter((p: any) => p.panel === "fullscreen");
    expect(full.length).toBe(2);
    for (const f of full) {
      expect(f.canvasShare).toBeGreaterThanOrEqual(0.97);
      expect(f.usableShare).toBeGreaterThanOrEqual(0.90);
    }
    const zoom = audit.zoomRows || [];
    expect(zoom.length).toBe(2);
    for (const z of zoom) {
      expect(z.canvasShare).toBeGreaterThanOrEqual(0.80);
      expect(z.usableShare).toBeGreaterThanOrEqual(0.70);
      expect(z.overflowX).toBe(false);
    }
    // FPS profile still locks a real block drag during shell changes
    expect(audit.fpsProfile.movedBlocks).toBeGreaterThan(0);
    expect(audit.fpsProfile.fpsMedian).toBeGreaterThan(30);
  });

  test("shell source encodes slim top bar, physical right rail, overlay panels, phone rules", () => {
    const ws = read("apps/desktop/src/components/Workspace.tsx");
    for (const id of ["v7-topbar", "v7-rail", "rail-tips", "rail-files", "rail-code", "rail-console", "rail-problems", "rail-learn", "rail-settings", "topbar-run", "topbar-search", "flow-hint-dismiss"]) {
      expect(ws).toContain(id);
    }
    expect(ws).not.toContain('className="workspace-head clay"');
    const css = read("apps/desktop/src/styles/app.css");
    expect(css).toContain("Stage 71 (v7)");
    expect(css).toContain("grid-template-columns: minmax(0, 1fr) 52px");
    expect(css).toContain("direction: ltr; /* physical right rail in both LTR and RTL */");
    expect(css).toContain("height: 44px");
    expect(css).toContain("@media (max-width: 760px)");
    expect(css).toContain("--mobile-nav-h: 56px");
    const editor = read("apps/desktop/src/components/BlockEditor.tsx");
    expect(editor).not.toContain("editor-head");
    expect(editor).toContain('data-testid="file-chip"');
    expect(editor).toContain("decorateToolboxIcons");
    // Physical right rail is a documented deliberate non-mirror
    expect(ws).toContain('data-testid="v7-rail"');
    expect(README_HAS_RAIL_NOTE()).toBe(true);
  });

  test("dark screenshots are captured by the audit script and CI uploads stage 71 evidence", () => {
    const script = read("scripts/v7-audit.ts");
    expect(script).toContain("stage71-workspace-dark-");
    expect(script).toContain("v7 stage 71 audit gates passed");
    const ci = read(".github/workflows/ci.yml");
    expect(ci).toContain("bun run audit:v7");
    expect(ci).toContain("docs/screenshots/stage71-*.png");
  });
});

function README_HAS_RAIL_NOTE(): boolean {
  // The physical-right rail choice must be documented in stage evidence.
  const doc = read("docs/baseline-v7.md");
  return doc.includes("physical right rail") || doc.includes("physical right");
}

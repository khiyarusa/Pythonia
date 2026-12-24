import { describe, expect, test } from "bun:test";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

const ROOT = join(import.meta.dir, "..", "..", "..");
const read = (rel: string) => readFileSync(join(ROOT, rel), "utf8");

describe("stage 72 — floating panel system evidence + wiring", () => {
  test("browser panel evidence: every panel open EN/FA desktop+phone, invariance and usable gates", () => {
    const path = join(ROOT, "docs/perf/v7-panels-evidence.json");
    expect(existsSync(path)).toBe(true);
    const ev = JSON.parse(read("docs/perf/v7-panels-evidence.json"));
    expect(ev.stage).toBe(72);
    expect(ev.panels.length).toBe(24);
    for (const p of ev.panels) {
      expect(p.hostOpen).toBe(true);
      if (p.label.startsWith("desktop")) {
        expect(p.canvasUnchanged).toBe(true);
        expect(p.blocksStill).toBe(true);
        if (p.panel === "files" || p.panel === "code" || p.panel === "console") expect(p.usableShare).toBeGreaterThanOrEqual(0.50);
        if (p.panel === "tips" || p.panel === "learn") expect(p.usableShare).toBeGreaterThanOrEqual(0.55);
        expect(p.usableShare).toBeGreaterThanOrEqual(0.50);
      }
      expect(p.overflowX).toBe(false);
    }
    expect(ev.keyboard.length).toBe(4);
    for (const k of ev.keyboard) {
      expect(k.kbOpen.open).toBe(true);
      expect(k.kbOpen.focusInside).toBe(true);
      expect(k.kbClosed.closed).toBe(true);
      expect(k.kbClosed.focusRail).toBe(true);
    }
    for (const p of ev.pin) {
      expect(p.pinResult.codeStays).toBe(true);
      expect(p.pinResult.tipsClosed).toBe(true);
      expect(p.pinResult.pinnedAttr).toBe(true);
      expect(p.afterEsc.codeClosed).toBe(true);
      expect(p.afterEsc.focusRail).toBe(true);
    }
    for (const r of ev.resize.filter((x: any) => x.label.startsWith("desktop"))) {
      expect(r.resizeAfter.after).toBeGreaterThan(r.resizeBefore.before + 5);
      expect(Math.abs(r.resizeReset.reset - 360)).toBeLessThanOrEqual(2);
    }
  });

  test("Workspace uses the panel reducer, pin buttons, resize separators and phone rail strip", () => {
    const ws = read("apps/desktop/src/components/Workspace.tsx");
    expect(ws).toContain("panelReducer");
    expect(ws).toContain("dispatchPanel({ type: \"canvasClick\" })");
    expect(ws).toContain("dispatchPanel({ type: \"escape\" })");
    expect(ws).toContain("dispatchPanel({ type: \"resize\"");
    expect(ws).toContain("data-panel-host");
    for (const id of ["files", "code", "console", "tips", "problems", "learn"]) {
      expect(ws).toContain(`data-testid="pin-${id}"`);
      expect(ws).toContain(`data-testid="resize-${id}"`);
    }
    expect(ws).toContain("onDoubleClick={() => resetPanelWidth(");
    expect(ws).toContain("onPanelSeparatorKey(");
    const css = read("apps/desktop/src/styles/app.css");
    expect(css).toContain(".v7-pin-btn");
    expect(css).toContain("grid-template-columns: repeat(7, 44px)");
    expect(css).toContain("v7-panel-resize");
    expect(css).toContain("[data-motion=\"reduced\"] .workspace.v4-canvas-first .drawer-panel { animation: none; }");
    const shell = read("apps/desktop/src/shell.ts");
    expect(shell).toContain("migratePrefs");
  });

  test("panel evidence script is wired into CI and tests rather than stubs", () => {
    const pkg = JSON.parse(read("package.json"));
    expect(pkg.scripts["audit:v7-panels"]).toBe("bun run scripts/shots-stage72.ts");
    const ci = read(".github/workflows/ci.yml");
    expect(ci).toContain("bun run audit:v7-panels");
    expect(ci).toContain("docs/screenshots/stage72-*.png");
    const script = read("scripts/shots-stage72.ts");
    expect(script).toContain("usableShare");
    expect(script).toContain("sameBlocks");
    expect(script).toContain("stage72-");
  });

  test("stage 72 decisions documented (pin survives project switch, not app restart)", () => {
    const doc = read("docs/baseline-v7.md");
    expect(doc).toContain("Stage 72");
    expect(doc).toContain("pinned");
  });
});

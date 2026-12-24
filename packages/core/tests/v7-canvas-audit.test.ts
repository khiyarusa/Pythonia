import { describe, expect, test } from "bun:test";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

const ROOT = join(import.meta.dir, "..", "..", "..");
const read = (rel: string) => readFileSync(join(ROOT, rel), "utf8");

describe("stage 74 — canvas maximisation evidence + wiring", () => {
  test("browser evidence: slim toolbox, floating flyout close/pin, cluster zoom/trash, search keyboard insert, label sanity", () => {
    const path = join(ROOT, "docs/perf/v7-stage74-evidence.json");
    expect(existsSync(path)).toBe(true);
    const ev = JSON.parse(read("docs/perf/v7-stage74-evidence.json"));
    expect(ev.stage).toBe(74);
    expect(ev.viewports.length).toBe(4);
    for (const v of ev.viewports) {
      expect(v.toolboxWidth).toBeLessThanOrEqual(56);
      expect(v.canvasUnchanged).toBe(true);
      expect(v.pinnedStays).toBe(true);
      expect(v.unpinnedCloses).toBe(true);
      expect(v.ops.zoomOut).toBeLessThan(-0.005);
      expect(v.ops.zoomIn).toBeGreaterThan(0.005);
      expect(v.ops.blocksAfterTrash).toBeLessThan(v.ops.blocksBeforeTrash);
      expect(v.closed.canvasShare).toBeGreaterThanOrEqual(0.85);
      expect(v.flyoutOpen.usableShare).toBeGreaterThan(v.closed.usableShare - 0.5);
    }
    // Flyout open does not shrink canvas; usableShare honestly improved vs stage 70 baseline (0.351/0.335 desktop EN/FA, ~0 phone)
    const dEn = ev.viewports.find((v: any) => v.label === "desktop-en");
    expect(dEn.flyoutOpen.usableShare).toBeGreaterThan(0.50);
    expect(dEn.canvasUnchanged).toBe(true);
    expect(ev.search.length).toBe(2);
    for (const s of ev.search) {
      expect(s.before.focused).toBe("block-search");
      expect(s.before.results).toBeGreaterThan(0);
      expect(s.before.firstType).toBe("py_print");
      expect(s.after.blocks).toBeGreaterThan(s.before.blocks);
    }
    expect(ev.labels.length).toBe(2);
    for (const l of ev.labels) {
      expect(l.before.length).toBeGreaterThan(0);
      expect(l.after.length).toBeGreaterThan(0);
      for (const x of [...l.before, ...l.after]) {
        expect(x.w).toBeGreaterThanOrEqual(8);
        expect(x.h).toBeLessThan(42);
      }
    }
  });

  test("BlockEditor wires slim toolbox labels, flyout close/pin, zoom/trash, font relayout and search palette", () => {
    const ed = read("apps/desktop/src/components/BlockEditor.tsx");
    for (const s of ["v7-tb-short", "toolboxShortLabel", "pythonia.toolbox.pinned", "zoom-in", "zoom-out", "trash-selected", "toolbox-pin", "zoomCenter", "document.fonts.ready", "BLOCK_CREATE", "onToolboxPointer", "data-testid=\"block-search\""]) {
      expect(ed).toContain(s);
    }
    const css = read("apps/desktop/src/styles/app.css");
    expect(css).toContain(".v7-tb-short");
    expect(css).toContain("Stage 74");
    const search = read("apps/desktop/src/blockly/search.ts");
    expect(search).toContain("Contract: searchBlocks");
    expect(search).toContain("STARTER_TYPES");
    const script = read("scripts/shots-stage74.ts");
    expect(script).toContain("usableShare");
    expect(script).toContain("stage74-");
    expect(script).toContain("document.fonts.ready");
  });

  test("canvas script wired into package scripts and CI", () => {
    const pkg = JSON.parse(read("package.json"));
    expect(pkg.scripts["audit:v7-canvas"]).toBe("bun run scripts/shots-stage74.ts");
    const ci = read(".github/workflows/ci.yml");
    expect(ci).toContain("bun run audit:v7-canvas");
    expect(ci).toContain("docs/screenshots/stage74-*.png");
  });

  test("docs record stage 74 decisions", () => {
    const doc = read("docs/baseline-v7.md");
    expect(doc).toContain("Stage 74");
  });
});

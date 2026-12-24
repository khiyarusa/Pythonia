import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const ROOT = join(import.meta.dir, "..", "..", "..");
const read = (rel: string) => readFileSync(join(ROOT, rel), "utf8");

describe("stage 72 — floating panel UI wiring and contracts", () => {
  test("Workspace uses the pure reducer, pin controls, resize separators, focus and canvas-click rules", () => {
    const ws = read("apps/desktop/src/components/Workspace.tsx");
    expect(ws).toContain("panelReducer");
    expect(ws).toContain("useReducer(panelReducer");
    expect(ws).toContain("initialPanelState");
    expect(ws).toContain("loadV7Prefs");
    expect(ws).toContain("saveV7Prefs");
    expect(ws).toContain("sessionPinnedPanel");
    expect(ws).toContain("viewportResize");
    for (const panel of ["files", "code", "console", "problems", "tips", "learn"]) {
      expect(ws).toContain(`data-testid="pin-${panel}"`);
      expect(ws).toContain(`data-testid="resize-${panel}"`);
      expect(ws).toContain(`data-panel-host="${panel}"`);
    }
    expect(ws).toContain('type: "canvasClick"');
    expect(ws).toContain('type: "escape"');
    expect(ws).toContain('type: "pin"');
    expect(ws).toContain('type: "unpin"');
    expect(ws).toContain("onPanelSeparatorKey");
    expect(ws).toContain("onDoubleClick={() => resetPanelWidth");
    expect(ws).toContain("ArrowLeft");
    expect(ws).toContain("getClientRects().length > 0");
    expect(ws).toContain("more-panel-");
    // panel chunks are lazy-loaded (entry bundle stays light)
    expect(ws).toContain('lazy(() => import("./LiveCodePanel")');
    expect(ws).toContain('lazy(() => import("./RunConsole")');
    expect(ws).toContain('import("./LiveCodePanel")');
    expect(ws).toContain('import("./RunConsole")');
  });

  test("panel contracts and CSS invariants are present", () => {
    const panels = read("packages/core/src/panels.ts");
    expect(panels).toContain("Contract: panelReducer");
    expect(panels).toContain("invariant: at most one pinned");
    expect(panels).toContain("canvas rect cannot change");
    expect(panels).toContain("Contract: panelMaxWidth");
    expect(panels).toContain("Contract: clampPanelWidth");
    const css = read("apps/desktop/src/styles/app.css");
    expect(css).toContain("var(--v7-panel-right, 60px)");
    expect(css).toContain(".v7-panel-resize");
    expect(css).toContain(".v7-pin-btn");
    expect(css).toContain(".more-panels");
    expect(css).toContain("@media (max-width: 760px)");
    const shell = read("apps/desktop/src/shell.ts");
    expect(shell).toContain("loadV7Prefs");
    expect(shell).toContain("saveV7Prefs");
    expect(shell).toContain("panelWidths");
  });

  test("stage 72 browser flow covers every panel on desktop and phone EN/FA", () => {
    const script = read("scripts/shots-stage72.ts");
    for (const panel of ["tips", "files", "code", "console", "problems", "learn"]) {
      expect(script).toContain(panel);
    }
    expect(script).toContain("stage72-");
    expect(script).toContain("sameBlocks");
    expect(script).toContain("canvasShare");
    expect(script).toContain("pin-code");
    expect(script).toContain("resize-files");
    expect(script).toContain("focusRail");
    const ci = read(".github/workflows/ci.yml");
    expect(ci).toContain("audit:v7-panels");
    expect(ci).toContain("docs/screenshots/stage72-*.png");
  });
});

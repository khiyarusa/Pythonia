import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";

const src = (p: string) => readFileSync(new URL(`../src/${p}`, import.meta.url), "utf8");

describe("Stage 37 bug sweep fixes & edge states", () => {
  test("advanced settings disclosure is user-controllable in beginner mode", () => {
    const settings = src("components/Settings.tsx");
    expect(settings).toContain("advancedOpen");
    expect(settings).toContain("onToggle");
    expect(settings).toContain('data-testid="advanced-settings-toggle"');
    // not hard-wired to mode on every render
    expect(settings).not.toContain('data-testid="advanced-settings" open={mode === "advanced"}');
  });

  test("More tools closes after choosing a tool so the overlay never traps beginners", () => {
    const ws = src("components/Workspace.tsx");
    expect(ws).toContain("more-tools-panel clay");
    expect(ws).toContain("d.open = false");
  });

  test("initial workspace mount does not clobber a fast first selection", () => {
    const ws = src("components/Workspace.tsx");
    expect(ws).toContain("lastProjectIdRef");
    expect(ws).toContain("if (lastProjectIdRef.current === projectSummary.id) return;");
  });

  test("glossary tooltip can be dismissed with Escape", () => {
    const tip = src("components/GlossaryTip.tsx");
    expect(tip).toContain('e.key === "Escape"');
    expect(tip).toContain("removeEventListener");
  });

  test("loading fallback is localized and rendered during lazy view loads", () => {
    const app = src("App.tsx");
    expect(app).toContain('data-testid="loading-panel"');
    expect(app).toContain("t.common.loading");
    for (const f of ["i18n/en.ts", "i18n/fa.ts"]) {
      expect(src(f)).toContain("loading:");
    }
  });

  test("error boundary and reduced motion/reduced-motion hooks remain intact", () => {
    const main = src("main.tsx");
    expect(main).toContain("<ErrorBoundary>");
    const tokens = readFileSync(new URL("../src/styles/tokens.css", import.meta.url), "utf8");
    expect(tokens).toContain("prefers-reduced-motion");
    expect(tokens).toContain('[data-motion="reduced"]');
    const css = readFileSync(new URL("../src/styles/app.css", import.meta.url), "utf8");
    expect(css).toContain(':root[data-motion="reduced"] .confetti');
  });

  test("new v3 controls keep logical/RTL-safe layout properties", () => {
    const css = readFileSync(new URL("../src/styles/app.css", import.meta.url), "utf8");
    expect(css).toContain("margin-inline-start");
    expect(css).toContain("inset-inline-start");
    expect(css).toContain("inset-inline-end");
    expect(css).not.toContain(".more-tools-panel { position: absolute;\n  right:");
  });
});

import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";

const read = (rel: string) => readFileSync(new URL(rel, import.meta.url), "utf8");

describe("stage 61 — v6 design system v3 & spacious layout", () => {
  test("tokens v3 include spacing scale, clay shadows, motion tokens and RTL typography", () => {
    const css = read("../src/styles/tokens.css");
    const appCss = read("../src/styles/app.css");
    expect(appCss).toContain('details:not([open]) > .home-more-panel');
    expect(appCss).toContain('details:not([open]) > .more-tools-panel');
    for (const s of ["--s-1: 4px", "--s-2: 8px", "--s-3: 12px", "--s-4: 16px", "--s-5: 24px", "--s-6: 32px", "--s-7: 48px"]) {
      expect(css).toContain(s);
    }
    expect(css).toContain("--clay:");
    expect(css).toContain("--motion-micro: 80ms");
    expect(css).toContain("--motion-small: 120ms");
    expect(css).toContain("--motion-medium: 180ms");
    expect(css).toContain("--motion-large: 260ms");
    expect(css).toContain("--motion-ceremony: 1200ms");
    expect(css).toContain("--motion-exit: 80ms");
    expect(css).toContain("--motion-ease-out");
    expect(css).toContain("--motion-ease-in");
    expect(css).toContain('[dir="rtl"] body');
    expect(css).toMatch(/\[dir="rtl"\] body\s*\{[^}]*line-height:\s*1\.8/);
    expect(css).toContain('[data-density="compact"]');
    expect(css).toContain('[data-theme="dark"]');
    expect(css).toContain("prefers-reduced-motion");
  });

  test("every block family ink passes AA on its pastel fill (light and dark)", () => {
    const css = read("../src/styles/tokens.css");
    const hex = (name: string) => css.match(new RegExp(`${name}:\\s*(#[0-9a-fA-F]{6})`))?.[1];
    const lum = (h: string) => {
      const rgb = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
      return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
    };
    const contrast = (a: string, b: string) => {
      const [l1, l2] = [lum(a), lum(b)].sort((x, y) => y - x);
      return (l1 + 0.05) / (l2 + 0.05);
    };
    for (const fam of ["structure", "definitions", "flow", "data", "text", "io", "advanced", "raw"]) {
      const bg = hex(`--fam-${fam}`)!;
      const ink = hex(`--fam-${fam}-ink`)!;
      expect(contrast(bg, ink)).toBeGreaterThanOrEqual(4.5);
    }
    expect(contrast(hex("--ink")!, hex("--surface")!)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(hex("--ink-soft")!, hex("--surface")!)).toBeGreaterThanOrEqual(4.5);
  });

  test("density defaults to comfortable, is opt-in from advanced settings and persists", () => {
    const app = read("../src/App.tsx");
    const settings = read("../src/components/Settings.tsx");
    expect(app).toContain('localStorage.getItem(STORAGE_KEYS.density) === "compact" ? "compact" : "comfortable"');
    expect(app).toContain("dataset.density = density");
    expect(settings).toContain('data-testid="density-comfortable"');
    expect(settings).toContain('data-testid="density-compact"');
    const adv = settings.indexOf('data-testid="advanced-settings"');
    const density = settings.indexOf('data-testid="density-card"');
    expect(density).toBeGreaterThan(adv);
  });

  test("one primary action per view: template and gallery cards are secondary", () => {
    const templates = read("../src/components/TemplatesView.tsx");
    const gallery = read("../src/components/GalleryView.tsx");
    // Card lists use soft/ghost buttons; only modal confirm buttons remain primary.
    expect(templates).not.toContain('className="btn primary small" onClick={() => setWizardTpl(tpl)}');
    expect(templates).toContain('className="btn soft small" onClick={() => setWizardTpl(tpl)}');
    expect(gallery).not.toContain('className="btn primary small" onClick={() => remix(item)}');
    expect(gallery).toContain('className="btn soft small" onClick={() => remix(item)}');
    expect(gallery.match(/btn primary/g)?.length ?? 0).toBeLessThanOrEqual(2);
  });

  test("toolbar has at most seven items and tutorial moved into More tools", () => {
    const ws = read("../src/components/Workspace.tsx");
    const toolbarStart = ws.indexOf('data-testid="canvas-toolbar"');
    const toolbarEnd = ws.indexOf("</div>", ws.indexOf("canvas-share", toolbarStart));
    const toolbar = ws.slice(toolbarStart, toolbarEnd);
    const items = toolbar.match(/<(?:button|span)\b/g)?.length ?? 0;
    expect(items).toBeLessThanOrEqual(7);
    const moreIdx = ws.indexOf('data-testid="more-tools"');
    expect(ws.indexOf('data-testid="tutorial-open"')).toBeGreaterThan(moreIdx);
  });

  test("plain-language fixes for BUG-051 (no venv/dependency jargon in visible copy)", () => {
    const prereq = read("../../../packages/core/src/prerequisites.ts");
    const probe = read("../../../packages/core/src/prerequisite-probes.ts");
    const templates = read("../../../packages/core/src/templates.ts");
    expect(prereq).not.toContain("Project private folder (venv)");
    expect(prereq).toContain("Project library box");
    expect(probe).not.toContain("(venv) is missing");
    expect(templates).not.toContain('tags: ["telegram", "functions", "dependency", "secrets"]');
  });
});

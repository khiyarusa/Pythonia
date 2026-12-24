import { describe, expect, test } from "bun:test";
import { readFileSync, existsSync } from "node:fs";
const read = (rel: string) => readFileSync(new URL(rel, import.meta.url), "utf8");
describe("stage 67 — i18n, RTL, a11y, platform parity", () => {
  test("parity docs and a11y hooks exist", () => {
    const doc = read("../../../docs/114-v6-parity.md");
    expect(doc).toContain("1,036");
    expect(doc).toContain("44px");
    const a11y = read("../src/a11y.ts");
    expect(a11y).toContain("useModalA11y");
    const tokens = read("../src/styles/tokens.css");
    expect(tokens).toContain(":focus-visible");
    expect(tokens).toContain('[dir="rtl"] body');
    expect(tokens).toContain("prefers-reduced-motion");
    const app = read("../src/App.tsx");
    expect(app).toContain("document.documentElement.dir = dirFor(lang)");
    const css = read("../src/styles/app.css");
    expect(css).toContain("direction: ltr");
    for (const f of ["stage62-home-en.png","stage63-beginner-fa.png","stage64-canvas-phone-fa.png"]) {
      expect(existsSync(new URL("../../../docs/screenshots/" + f, import.meta.url))).toBe(true);
    }
  });
});

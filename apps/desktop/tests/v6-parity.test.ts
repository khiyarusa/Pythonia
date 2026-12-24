import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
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
    // Screenshot binaries are produced by the CI browser job and uploaded as
    // artifacts (not committed); scripts assert they exist at runtime.
    expect(read("../../../scripts/shots-stage62.ts")).toContain("stage62-home-");
    expect(read("../../../scripts/shots-stage63.ts")).toContain("stage63-beginner-");
    expect(read("../../../scripts/shots-stage64.ts")).toContain("stage64-canvas-phone-");
  });
});

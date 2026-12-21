import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";

const tokensCss = readFileSync(new URL("../src/styles/tokens.css", import.meta.url), "utf8");

describe("design tokens", () => {
  test("all pastel block families exist", () => {
    for (const fam of ["structure", "definitions", "flow", "data", "text", "io", "advanced", "raw"]) {
      expect(tokensCss).toContain(`--fam-${fam}:`);
      expect(tokensCss).toContain(`--fam-${fam}-ink:`);
    }
  });
  test("clay radii stay in the 16-28px system", () => {
    for (const r of ["--r-sm: 16px", "--r-md: 20px", "--r-lg: 24px", "--r-xl: 28px"]) {
      expect(tokensCss).toContain(r);
    }
  });
  test("dark mode and reduced motion are honored", () => {
    expect(tokensCss).toContain('[data-theme="dark"]');
    expect(tokensCss).toContain("prefers-reduced-motion");
    expect(tokensCss).toContain('[data-motion="reduced"]');
  });
  test("text colors meet WCAG AA intent (dark ink on light, light ink on dark)", () => {
    const hex = (name: string) => tokensCss.match(new RegExp(`${name}:\\s*(#[0-9a-fA-F]{6})`))?.[1];
    const lum = (h: string) => {
      const rgb = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
      return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
    };
    const contrast = (a: string, b: string) => {
      const [l1, l2] = [lum(a), lum(b)].sort((x, y) => y - x);
      return (l1 + 0.05) / (l2 + 0.05);
    };
    expect(contrast(hex("--ink")!, hex("--bg")!)).toBeGreaterThanOrEqual(7);
    expect(contrast(hex("--ink-soft")!, hex("--bg")!)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(hex("--brand-ink")!, hex("--brand")!)).toBeGreaterThanOrEqual(4.5);
  });
});

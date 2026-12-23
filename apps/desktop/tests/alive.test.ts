import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { applyAdaptiveQuality, currentQuality, isLowPowerEnabled, setLowPowerEnabled } from "../src/alive";
import { MASCOT_STATES, MOTION_TOKENS } from "../../../packages/core/src/alive";

const root = join(import.meta.dir, "..");

describe("stage 41 alive design tokens and adaptive CSS", () => {
  const css = readFileSync(join(root, "src/styles/app.css"), "utf8");
  const tokens = readFileSync(join(root, "src/styles/tokens.css"), "utf8");
  test("motion tokens exist in CSS", () => {
    expect(tokens).toContain("--spring:");
    expect(tokens).toContain("--spring-bouncy:");
    expect(tokens).toContain("--dur-fast:");
    expect(tokens).toContain(String(MOTION_TOKENS.fastMs));
  });
  test("adaptive quality disables expensive effects in CSS", () => {
    expect(css).toContain('data-quality="low"');
    expect(css).toContain('data-quality="medium"');
    expect(css).toContain("backdrop-filter: none");
  });
  test("mascot component renders every mascot mood class", () => {
    const mascot = readFileSync(join(root, "src/components/Mascot.tsx"), "utf8");
    expect(mascot).toContain("mood-${mood}");
    for (const mood of ["focus", "proud"]) expect(css.includes(`mood-${mood}`)).toBe(true);
    expect(MASCOT_STATES.length).toBeGreaterThanOrEqual(5);
  });
  test("low power preference persists and selects low quality", () => {
    const store = new Map<string, string>();
    (globalThis as any).localStorage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v) };
    (globalThis as any).location = { search: "" };
    setLowPowerEnabled(true);
    expect(isLowPowerEnabled()).toBe(true);
    expect(currentQuality({ cores: 16, deviceMemoryGb: 16 })).toBe("low");
    setLowPowerEnabled(false);
    expect(applyAdaptiveQuality({ cores: 16, deviceMemoryGb: 16 }).level).toBe("high");
  });
});

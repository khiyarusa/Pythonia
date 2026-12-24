import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { ALLOWED_PROPERTIES, CELEBRATION_MAX_MS, FEEDBACK_MAX_MS, resolveMotion, validateMotionSpec, type MotionSpec } from "../src/motion-budget";
import { INTERACTION_CATALOG } from "../../../apps/desktop/src/motionCatalog";

const ROOT = join(import.meta.dir, "..", "..", "..");
const read = (rel: string) => readFileSync(join(ROOT, rel), "utf8");

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe("stage 77 — motion budget contracts, evolved catalog, reduced-motion parity", () => {
  test("validateMotionSpec/resolveMotion contracts + 500 random specs", () => {
    const rng = mulberry32(0x77a11);
    const propsPool = ["transform", "opacity", "width", "height", "top", "left", "margin", "background-color", "filter"];
    const fallbackPool = ["off", "fade", "instant", "slide", undefined];
    for (let i = 0; i < 500; i++) {
      const celebration = rng() < 0.15;
      const spec: any = {
        id: rng() < 0.9 ? `anim-${i}` : "",
        durationMs: rng() < 0.1 ? NaN : rng() * (celebration ? 1600 : 500),
        properties: Array.from({ length: 1 + Math.floor(rng() * 3) }, () => propsPool[Math.floor(rng() * propsPool.length)]),
        reducedMotion: fallbackPool[Math.floor(rng() * fallbackPool.length)],
        lowPower: fallbackPool[Math.floor(rng() * fallbackPool.length)],
        celebration,
        interruptible: rng() < 0.95,
      };
      try {
        const issues = validateMotionSpec(spec as MotionSpec);
        expect(Array.isArray(issues)).toBe(true);
        const badProp = spec.properties.some((p: string) => !ALLOWED_PROPERTIES.includes(p as any));
        const badDuration = !Number.isFinite(spec.durationMs) || spec.durationMs < 0 || spec.durationMs > (celebration ? CELEBRATION_MAX_MS : FEEDBACK_MAX_MS);
        const badFallback = !["off", "fade", "instant"].includes(spec.reducedMotion) || !["off", "fade", "instant"].includes(spec.lowPower);
        if (badProp || badDuration || badFallback || !spec.id || spec.interruptible === false) expect(issues.length).toBeGreaterThan(0);
        else expect(issues).toEqual([]);
        for (const env of [{}, { reducedMotion: true }, { lowPower: true }, { reducedMotion: true, lowPower: true }]) {
          const d = resolveMotion(spec as MotionSpec, env);
          expect(d.id).toBe(spec.id);
          if (issues.length) {
            expect(d.allowed).toBe(false);
            expect(d.animation).toBe("none");
            expect(d.durationMs).toBe(0);
          } else {
            expect(d.allowed).toBe(true);
            expect(d.properties.every((p) => p === "transform" || p === "opacity")).toBe(true);
            if (env.reducedMotion) {
              expect(d.properties).not.toContain("transform");
              expect(d.durationMs).toBeLessThanOrEqual(80);
            }
            if (env.lowPower) {
              expect(d.properties).not.toContain("transform");
              expect(d.durationMs).toBeLessThanOrEqual(80);
            }
            if (!env.reducedMotion && !env.lowPower) expect(d.durationMs).toBeLessThanOrEqual(celebration ? CELEBRATION_MAX_MS : FEEDBACK_MAX_MS);
          }
        }
      } catch (err) {
        throw new Error(`seed=0x77a11 case=${i} spec=${JSON.stringify(spec)}: ${String(err)}`);
      }
    }
    // invalid inputs never throw
    expect(validateMotionSpec(null as any).length).toBeGreaterThan(0);
    expect(resolveMotion(null as any, { reducedMotion: true }).allowed).toBe(false);
  });

  test("evolved v7 interaction catalog >=24 entries with duration/properties/fallbacks and real markers", () => {
    expect(INTERACTION_CATALOG.length).toBeGreaterThanOrEqual(34);
    expect(new Set(INTERACTION_CATALOG.map((e) => e.id)).size).toBe(INTERACTION_CATALOG.length);
    const css = read("apps/desktop/src/styles/app.css");
    const tokens = read("apps/desktop/src/styles/tokens.css");
    const ws = read("apps/desktop/src/components/Workspace.tsx");
    const be = read("apps/desktop/src/components/BlockEditor.tsx");
    const allSources = `${css}\n${tokens}\n${ws}\n${be}\n${read("apps/desktop/src/components/Motion.tsx")}\n${read("apps/desktop/src/app/../motionEngine.ts")}`;
    for (const entry of INTERACTION_CATALOG) {
      const issues = validateMotionSpec(entry as any);
      expect(issues).toEqual([]);
      expect(entry.marker.length).toBeGreaterThan(2);
      expect(allSources.includes(entry.marker)).toBe(true);
      expect(entry.properties.length).toBeGreaterThan(0);
      for (const p of entry.properties) expect(["transform", "opacity"]).toContain(p);
      expect(["off", "fade", "instant"]).toContain(entry.reducedMotion);
      expect(["off", "fade", "instant"]).toContain(entry.lowPower);
      const calm = resolveMotion(entry as any, { reducedMotion: true });
      expect(calm.properties).not.toContain("transform");
      expect(calm.durationMs).toBeLessThanOrEqual(80);
      const low = resolveMotion(entry as any, { lowPower: true });
      expect(low.properties).not.toContain("transform");
    }
    // required v7-evolved interactions exist
    for (const id of ["rail-reaction", "rail-badge-pop", "panel-spring", "pin-bounce", "tip-slide", "saved-tick", "empty-invite", "canvas-ambience", "search-palette", "toolbox-pin-pop", "run-breathe", "export-ring"]) {
      expect(INTERACTION_CATALOG.some((e) => e.id === id)).toBe(true);
    }
  });

  test("CSS obeys reduced-motion / low-power / transform-opacity budgets and v6 remains", () => {
    const css = read("apps/desktop/src/styles/app.css");
    const tokens = read("apps/desktop/src/styles/tokens.css");
    // v7 animations are off/fade in reduced motion & low power
    expect(css).toMatch(/:root\[data-motion="reduced"\][^}]*\.v7-float-panel|:root\[data-motion="reduced"\][^{]*v7-/);
    expect(css).toContain("prefers-reduced-motion");
    expect(css).toContain(".v7-canvas-ambience::after");
    expect(css).toMatch(/data-quality="low"[^{]*(\.living-bg|v7-canvas-ambience)/);
    expect(wsContains("data-ambience") || beRead().includes("--amb-x")).toBe(true);
    // keyframes only animate transform/opacity for new v7 keyframes
    const stage77 = css.slice(Math.max(0, css.indexOf("Stage 77")));
    const keyframeBlocks = [...stage77.matchAll(/@keyframes\s+([\w-]+)\s*\{([\s\S]*?)\}\s*\}/g)];
    for (const [, , body] of keyframeBlocks) {
      expect(/\b(width|height|top|left|right|bottom|margin|padding)\s*:/.test(body)).toBe(false);
    }
    const perf = read("packages/core/src/performance.ts");
    expect(perf).toContain("autoLowPowerFps");
    expect(read("apps/desktop/src/alive.ts")).toContain("autoLowPowerFromFrameRate");
    expect(tokens).toContain("--motion-ceremony: 1200ms");
  });

  test("browser FPS profile JSON records normal + 4x throttle gates", () => {
    const p = JSON.parse(read("docs/perf/v7-shell-audit.json"));
    expect(p.fpsProfile.fpsMedian).toBeGreaterThanOrEqual(55);
    expect(p.fpsProfile.movedBlocks).toBeGreaterThan(0);
    expect(p.fpsProfileThrottled).toBeTruthy();
    expect(p.fpsProfileThrottled.fpsMedian).toBeGreaterThanOrEqual(30);
    expect(p.fpsProfileThrottled.movedBlocks).toBeGreaterThan(0);
    expect(p.fpsProfile.fpsAvg).toBeGreaterThanOrEqual(55);
    expect(p.fpsProfileThrottled.fpsAvg).toBeGreaterThanOrEqual(30);
    const script = read("scripts/v7-audit.ts");
    expect(read("scripts/screenshot.ts")).toContain("Emulation.setCPUThrottlingRate");
    expect(script).toContain("fpsProfileThrottled");
  });
});

function wsContains(s: string): boolean { return read("apps/desktop/src/components/Workspace.tsx").includes(s); }
function beRead(): string { return read("apps/desktop/src/components/BlockEditor.tsx"); }

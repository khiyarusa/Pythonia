import { afterEach, describe, expect, test } from "bun:test";
import {
  DEFAULT_SPRING,
  animateSpring,
  isReducedMotion,
  motionStats,
  resetMotionStats,
  springAdvance,
  springAtRest,
} from "../src/motion";
import {
  clearSoundLog,
  isSoundEnabled,
  playSound,
  setSoundEnabled,
  soundLog,
} from "../src/sound";

describe("spring physics", () => {
  test("clamps large frame deltas for stability", () => {
    const start = { value: 0, velocity: 0 };
    const huge = springAdvance(start, 1, 5000);
    const clamped = springAdvance(start, 1, 50);
    expect(huge).toEqual(clamped);
    expect(Number.isFinite(huge.value)).toBe(true);
    expect(Number.isFinite(huge.velocity)).toBe(true);
    expect(springAdvance(start, 1, 0)).toEqual(start);
    expect(springAdvance(start, 1, -20)).toEqual(start);
  });

  test("underdamped spring overshoots then settles at the target", () => {
    let state = { value: 0, velocity: 0 };
    let sawOvershoot = false;
    for (let i = 0; i < 120; i++) {
      state = springAdvance(state, 1, 16.67, DEFAULT_SPRING);
      if (state.value > 1.01) sawOvershoot = true;
      if (springAtRest(state, 1, DEFAULT_SPRING)) break;
    }
    expect(sawOvershoot).toBe(true);
    expect(springAtRest(state, 1, DEFAULT_SPRING)).toBe(true);
    expect(Math.abs(state.value - 1)).toBeLessThan(0.01);
  });

  test("fallback settles immediately when rAF is unavailable (test/node path)", () => {
    resetMotionStats();
    const updates: number[] = [];
    let completed = false;
    const cancel = animateSpring({
      from: 0.8,
      to: 1,
      onUpdate: (v) => updates.push(v),
      onComplete: () => { completed = true; },
    });
    cancel();
    expect(updates).toEqual([1]);
    expect(completed).toBe(true);
    expect(motionStats().reducedSettles).toBe(1);
  });

  test("reduced-motion detection is safe outside the browser", () => {
    expect(typeof isReducedMotion()).toBe("boolean");
  });
});

describe("sound design preferences", () => {
  const store = new Map<string, string>();
  (globalThis as any).localStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => store.set(k, v),
    removeItem: (k: string) => store.delete(k),
  };

  afterEach(() => {
    setSoundEnabled(true);
    clearSoundLog();
  });

  test("muting persists and stops sound events", () => {
    clearSoundLog();
    setSoundEnabled(false);
    expect(isSoundEnabled()).toBe(false);
    expect(store.get("pythonia.sound")).toBe("off");
    expect(playSound("add")).toBe(false);
    expect(playSound("success")).toBe(false);
    expect(soundLog()).toEqual([]);

    setSoundEnabled(true);
    expect(isSoundEnabled()).toBe(true);
    expect(store.get("pythonia.sound")).toBe("on");
    expect(playSound("snap")).toBe(true);
    expect(playSound("error")).toBe(true);
    expect(soundLog().map((e) => e.kind)).toEqual(["snap", "error"]);
  });
});

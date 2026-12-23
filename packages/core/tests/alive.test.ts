import { describe, expect, test } from "bun:test";
import {
  BLOCK_PHYSICS,
  MASCOT_STATES,
  MICRO_INTERACTIONS,
  MOTION_TOKENS,
  SPRINGS,
  backgroundOrbCount,
  chooseQuality,
  qualityDataAttributes,
  qualityProfile,
  withinFrameBudget,
} from "../src/alive";

describe("stage 41 alive design system", () => {
  test("motion tokens are ordered and spring-like", () => {
    expect(MOTION_TOKENS.instantMs).toBeLessThan(MOTION_TOKENS.fastMs);
    expect(MOTION_TOKENS.fastMs).toBeLessThan(MOTION_TOKENS.medMs);
    expect(MOTION_TOKENS.medMs).toBeLessThan(MOTION_TOKENS.slowMs);
    expect(MOTION_TOKENS.spring).toContain("cubic-bezier");
    for (const s of Object.values(SPRINGS)) {
      expect(s.stiffness).toBeGreaterThan(0);
      expect(s.damping).toBeGreaterThan(0);
    }
  });
  test("block physics are magnetic but bounded", () => {
    expect(BLOCK_PHYSICS.snapRadiusPx).toBeGreaterThanOrEqual(40);
    expect(BLOCK_PHYSICS.maxRipplesPerSecond).toBeLessThanOrEqual(20);
    expect(BLOCK_PHYSICS.hoverScale).toBeGreaterThan(1);
  });
  test("mascot covers idle, working, success and rest states", () => {
    for (const s of ["happy", "think", "celebrate", "sleep", "focus", "proud"]) expect(MASCOT_STATES).toContain(s as any);
    expect(MICRO_INTERACTIONS.length).toBeGreaterThanOrEqual(6);
  });
  test("adaptive quality downgrades particles then blur then shadows then motion", () => {
    expect(chooseQuality({ cores: 8, deviceMemoryGb: 8 })).toBe("high");
    expect(chooseQuality({ cores: 2, deviceMemoryGb: 8 })).toBe("medium");
    expect(chooseQuality({ lowPower: true, cores: 16, deviceMemoryGb: 16 })).toBe("low");
    expect(chooseQuality({ reducedMotion: true })).toBe("low");
    expect(chooseQuality({ saveData: true })).toBe("low");
    expect(chooseQuality({ frameMs: 30 })).toBe("low");
    const high = qualityProfile("high");
    const medium = qualityProfile("medium");
    const low = qualityProfile("low");
    expect(high.particles && high.blur && high.shadows && high.fullMotion).toBe(true);
    expect(medium.particles).toBe(false);
    expect(medium.blur).toBe(false);
    expect(medium.shadows).toBe(true);
    expect(low.shadows).toBe(false);
    expect(low.fullMotion).toBe(false);
    expect(backgroundOrbCount("high")).toBe(4);
    expect(backgroundOrbCount("medium")).toBe(3);
    expect(backgroundOrbCount("low")).toBe(0);
  });
  test("perf budget checks per quality level", () => {
    expect(withinFrameBudget(16.0, "high")).toBe(true);
    expect(withinFrameBudget(19.0, "high")).toBe(false);
    expect(withinFrameBudget(19.0, "medium")).toBe(true);
    expect(withinFrameBudget(30, "low")).toBe(true);
    expect(withinFrameBudget(Number.NaN, "low")).toBe(false);
    expect(qualityDataAttributes("low", true)).toEqual({ quality: "low", motion: "reduced" });
  });
});

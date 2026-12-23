// Stage 41: living design system — motion tokens, mascot states, block
// physics, cheap living background and adaptive quality for weak devices.
export type QualityLevel = "high" | "medium" | "low";

export interface MotionTokens {
  instantMs: number;
  fastMs: number;
  medMs: number;
  slowMs: number;
  spring: string;
  springSnappy: string;
  springBouncy: string;
  ease: string;
}

export const MOTION_TOKENS: MotionTokens = {
  instantMs: 80,
  fastMs: 120,
  medMs: 240,
  slowMs: 420,
  spring: "cubic-bezier(0.34, 1.56, 0.64, 1)",
  springSnappy: "cubic-bezier(0.2, 1.35, 0.3, 1)",
  springBouncy: "cubic-bezier(0.18, 1.75, 0.32, 1)",
  ease: "cubic-bezier(0.22, 0.8, 0.26, 1)",
};

export const SPRINGS = {
  snap: { stiffness: 420, damping: 15, mass: 1 },
  hover: { stiffness: 500, damping: 26, mass: 0.8 },
  drag: { stiffness: 360, damping: 24, mass: 1 },
  drawer: { stiffness: 300, damping: 24, mass: 1 },
  celebrate: { stiffness: 220, damping: 12, mass: 1 },
} as const;

export const BLOCK_PHYSICS = {
  snapRadiusPx: 42,
  hoverScale: 1.03,
  dragLiftPx: 6,
  rippleMs: 540,
  maxRipplesPerSecond: 16,
} as const;

export const MASCOT_STATES = ["happy", "wave", "think", "celebrate", "sleep", "focus", "proud"] as const;
export type MascotState = (typeof MASCOT_STATES)[number];

export const MICRO_INTERACTIONS = [
  "button-press",
  "card-hover-lift",
  "chip-pop",
  "toast-slide",
  "toggle-spring",
  "block-snap-ripple",
  "save-check",
  "drawer-slide",
] as const;

export interface QualitySignals {
  reducedMotion?: boolean;
  lowPower?: boolean;
  cores?: number;
  deviceMemoryGb?: number;
  saveData?: boolean;
  frameMs?: number;
}

export interface QualityProfile {
  level: QualityLevel;
  particles: boolean;
  blur: boolean;
  shadows: boolean;
  fullMotion: boolean;
  maxOrbs: number;
  frameBudgetMs: number;
}

/** Degrade in order: particles -> blur -> shadows -> motion. */
export function chooseQuality(signals: QualitySignals): QualityLevel {
  if (signals.reducedMotion || signals.lowPower) return "low";
  if (signals.saveData) return "low";
  const cores = signals.cores ?? 8;
  const mem = signals.deviceMemoryGb ?? 8;
  if ((signals.frameMs ?? 0) > 24) return "low";
  if (cores <= 2 || mem <= 2 || (signals.frameMs ?? 0) > 18) return "medium";
  return "high";
}

export function qualityProfile(level: QualityLevel): QualityProfile {
  if (level === "low") return { level, particles: false, blur: false, shadows: false, fullMotion: false, maxOrbs: 0, frameBudgetMs: 33.4 };
  if (level === "medium") return { level, particles: false, blur: false, shadows: true, fullMotion: true, maxOrbs: 3, frameBudgetMs: 20 };
  return { level, particles: true, blur: true, shadows: true, fullMotion: true, maxOrbs: 4, frameBudgetMs: 16.7 };
}

export function backgroundOrbCount(level: QualityLevel): number {
  return qualityProfile(level).maxOrbs;
}

export function withinFrameBudget(frameMs: number, level: QualityLevel): boolean {
  return Number.isFinite(frameMs) && frameMs >= 0 && frameMs <= qualityProfile(level).frameBudgetMs;
}

/** CSS data attributes the desktop shell writes to <html>. */
export function qualityDataAttributes(level: QualityLevel, reducedMotion: boolean): Record<string, string> {
  return { quality: level, motion: reducedMotion ? "reduced" : "full" };
}

// Stage 62 — unified motion engine. Every animation uses these durations,
// curves and direction rules; components read the same plan so Calm/reduced
// motion and RTL mirroring stay consistent everywhere.

export const MOTION_TOKEN_MS = {
  micro: 80,
  small: 120,
  medium: 180,
  large: 260,
  xl: 400,
  ceremony: 1200,
  exit: 80,
} as const;

export type MotionToken = keyof typeof MOTION_TOKEN_MS;

export interface MotionEnv {
  calm?: boolean;
  reduced?: boolean;
  rtl?: boolean;
}

export interface MotionPlan {
  token: MotionToken;
  durationMs: number;
  exitMs: number;
  easing: string;
  /** Horizontal slide distance in px; mirrored automatically for RTL. */
  slideX: number;
  /** True when only a short fade (<=80ms) or instant switch is allowed. */
  calm: boolean;
}

const EASING = {
  spring: "cubic-bezier(0.34, 1.56, 0.64, 1)",
  easeOut: "cubic-bezier(0.22, 1, 0.36, 1)",
  easeIn: "cubic-bezier(0.4, 0, 1, 1)",
};

export function motionDurationMs(token: MotionToken, env: MotionEnv = {}): number {
  const base = MOTION_TOKEN_MS[token];
  if (env.calm || env.reduced) return Math.min(base, env.calm || env.reduced ? MOTION_TOKEN_MS.micro : base);
  return base;
}

/** Calm wins: big motion collapses to a <=80ms fade or an instant change. */
export function motionPlan(token: MotionToken, env: MotionEnv = {}): MotionPlan {
  const calm = !!(env.calm || env.reduced);
  const base = MOTION_TOKEN_MS[token];
  const slideBase = token === "large" || token === "xl" ? 14 : token === "medium" ? 8 : 4;
  const sign = env.rtl ? -1 : 1;
  return {
    token,
    durationMs: calm ? Math.min(base, MOTION_TOKEN_MS.exit) : base,
    exitMs: Math.min(MOTION_TOKEN_MS.exit, calm ? MOTION_TOKEN_MS.exit : Math.max(MOTION_TOKEN_MS.micro, Math.round(base * 0.6))),
    easing: calm ? EASING.easeOut : token === "micro" || token === "small" ? EASING.easeOut : token === "large" || token === "xl" ? EASING.spring : EASING.easeOut,
    slideX: calm ? 0 : slideBase * sign,
    calm,
  };
}

/** Direction-aware tab indicator offset (in % of the bar width). */
export function tabIndicatorOffset(index: number, rtl: boolean): number {
  const safe = Number.isFinite(index) && index > 0 ? index : 0;
  return (rtl ? -1 : 1) * safe * 100;
}

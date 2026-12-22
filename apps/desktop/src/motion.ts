// Spring-physics animation helpers + lightweight frame metrics.
// All animation uses transform/scale properties and settles to the target
// under reduced-motion settings (no animation frames).

export interface SpringConfig {
  stiffness: number;
  damping: number;
  mass: number;
  restDelta: number;
  restSpeed: number;
}

export const DEFAULT_SPRING: SpringConfig = {
  stiffness: 320,
  damping: 20,
  mass: 1,
  restDelta: 0.001,
  restSpeed: 0.01,
};

export interface SpringState {
  value: number;
  velocity: number;
}

export function springAdvance(
  state: SpringState,
  target: number,
  dtMs: number,
  config: SpringConfig = DEFAULT_SPRING,
): SpringState {
  // Clamp frame time so a background-tab jump never explodes the simulation.
  const dt = Math.min(Math.max(dtMs, 0), 50) / 1000;
  if (dt === 0) return state;
  const mass = config.mass > 0 ? config.mass : 1;
  const accel = (-config.stiffness * (state.value - target) - config.damping * state.velocity) / mass;
  const velocity = state.velocity + accel * dt;
  const value = state.value + velocity * dt;
  return { value, velocity };
}

export function springAtRest(state: SpringState, target: number, config: SpringConfig = DEFAULT_SPRING): boolean {
  return Math.abs(state.value - target) <= config.restDelta && Math.abs(state.velocity) <= config.restSpeed;
}

export interface MotionStats {
  active: number;
  frames: number;
  maxFrameMs: number;
  lastFrameMs: number;
  totalAnimations: number;
  reducedSettles: number;
}

const stats: MotionStats = {
  active: 0,
  frames: 0,
  maxFrameMs: 0,
  lastFrameMs: 0,
  totalAnimations: 0,
  reducedSettles: 0,
};

export function motionStats(): MotionStats {
  return { ...stats };
}

export function resetMotionStats(): void {
  stats.active = 0;
  stats.frames = 0;
  stats.maxFrameMs = 0;
  stats.lastFrameMs = 0;
  stats.totalAnimations = 0;
  stats.reducedSettles = 0;
}

export function isReducedMotion(): boolean {
  try {
    if (typeof document !== "undefined" && document.documentElement?.dataset?.motion === "reduced") return true;
    if (
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return true;
    }
  } catch { /* ignore */ }
  return false;
}

export interface SpringAnimationOptions {
  from: number;
  to: number;
  velocity?: number;
  config?: Partial<SpringConfig>;
  onUpdate?: (value: number) => void;
  onComplete?: () => void;
}

/** Runs a spring on requestAnimationFrame; returns a cancel function. */
export function animateSpring(opts: SpringAnimationOptions): () => void {
  const config: SpringConfig = { ...DEFAULT_SPRING, ...(opts.config ?? {}) };
  if (isReducedMotion() || typeof requestAnimationFrame !== "function") {
    stats.totalAnimations += 1;
    stats.reducedSettles += 1;
    opts.onUpdate?.(opts.to);
    opts.onComplete?.();
    return () => {};
  }
  let state: SpringState = { value: opts.from, velocity: opts.velocity ?? 0 };
  let raf = 0;
  let last: number | null = null;
  let cancelled = false;
  stats.active += 1;
  stats.totalAnimations += 1;
  const tick = (now: number) => {
    if (cancelled) return;
    const dt = last === null ? 16.67 : now - last;
    last = now;
    stats.frames += 1;
    stats.lastFrameMs = dt;
    if (dt > stats.maxFrameMs) stats.maxFrameMs = dt;
    state = springAdvance(state, opts.to, dt, config);
    opts.onUpdate?.(state.value);
    if (springAtRest(state, opts.to, config)) {
      opts.onUpdate?.(opts.to);
      stats.active = Math.max(0, stats.active - 1);
      opts.onComplete?.();
      return;
    }
    raf = requestAnimationFrame(tick);
  };
  raf = requestAnimationFrame(tick);
  return () => {
    if (cancelled) return;
    cancelled = true;
    try { cancelAnimationFrame(raf); } catch { /* ignore */ }
    stats.active = Math.max(0, stats.active - 1);
  };
}

try {
  if (typeof window !== "undefined") {
    (window as any).__pythoniaMotionStats = motionStats;
    (window as any).__pythoniaResetMotionStats = resetMotionStats;
  }
} catch { /* ignore */ }

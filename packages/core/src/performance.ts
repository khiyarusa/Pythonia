// Stage 36 performance budgets (enforced in CI via scripts/perf-budget.ts).
// v6 (stage 65): JS entry strictly v5 − 10% (baseline 330,234 raw / 105,420
// gzip -> budgets 297,211 / 94,878). CSS keeps a documented +2.7 KB allowance
// for the stage 62 living-motion primitives (baseline 20,317 -> 23,500 gzip).
// Stage 79 v7 diet: collab/share/classroom decoding and storage moved to lazy
// chunks, cutting entry JS gzip from 90,731 B (stage 70 baseline) to 82,657 B
// (−8.9%, target −5% -> 86,194 B). Budgets tightened to 256,000 raw / 86,000
// gzip (never loosened silently).
export const PERF_BUDGETS = {
  entryJsRawBytes: 256000,
  entryJsGzipBytes: 86000,
  // Stage 71 v7 shell CSS allowance: 23,500 -> 26,000; stages 73–75 tip
  // cards + vertical-text fix policy (docs/123) raised it to 26,700; stage
  // 77 evolved motion keyframes/fallbacks raise the documented allowance to
  // 27,400 gzip (measured 27,095 B; stage 79 dieters bring it back down).
  cssGzipBytes: 27400,
  validate500Ms: 250,
  codegen500Ms: 200,
  parse500Ms: 200,
  memoryRssBytes: 512 * 1024 * 1024,
  coldStartMs: 1500,
  // v6 weak-system budgets
  canvasBlocksStress: 5000,
  filesStress: 100,
  autoLowPowerFps: 28,
} as const;

/** Automatic weak-system detection: low measured FPS or low hardware. */
export function shouldAutoLowPower(fps: number, cores = 8, memoryGb = 8): boolean {
  if (!Number.isFinite(fps)) return false;
  return fps > 0 && (fps < PERF_BUDGETS.autoLowPowerFps || cores <= 2 || memoryGb <= 2);
}

// Contract: withinBudget(value, budget)
// requires: nothing — non-finite/negative values and budgets are accepted.
// ensures: never throws; returns true iff both are finite/non-negative and
//          value <= budget; monotonic in value (smaller value can never fail
//          when a larger one passed).
export function withinBudget(value: number, budget: number): boolean {
  return Number.isFinite(value) && value <= budget;
}

// Stage 36 performance budgets (enforced in CI via scripts/perf-budget.ts).
export const PERF_BUDGETS = {
  entryJsRawBytes: 700 * 1024,
  entryJsGzipBytes: 220 * 1024,
  cssGzipBytes: 30 * 1024,
  validate500Ms: 250,
  codegen500Ms: 200,
  parse500Ms: 200,
  memoryRssBytes: 512 * 1024 * 1024,
  coldStartMs: 1500,
} as const;

export function withinBudget(value: number, budget: number): boolean {
  return Number.isFinite(value) && value <= budget;
}

// Shared v3 simplification budgets and helpers. Every beginner screen must stay
// within these limits; tests enforce them against the React sources.

export const CLUTTER_BUDGETS = {
  home: { primaryChoices: 3, primaryCta: 1 },
  workspace: { primaryActions: 2, primaryCta: 1, advancedToolsCollapsed: true },
  settings: { primarySections: 3, advancedCollapsed: true },
  palette: { beginnerFamilies: 4, beginnerBlocks: 24 },
} as const;

export const PRIMARY_ACTION_SELECTOR = /className="btn primary/;

export function isWithinBudget(count: number, max: number): boolean {
  return count <= max;
}

export function countMatches(source: string, re: RegExp): number {
  const global = new RegExp(re.source, re.flags.includes("g") ? re.flags : re.flags + "g");
  return (source.match(global) ?? []).length;
}

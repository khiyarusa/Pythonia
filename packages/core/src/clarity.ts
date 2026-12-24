// Stage 78 (v7): beginner clarity contracts (docs/120 §6, docs/121).
// Pure helpers used by the browser clarity audit and unit/property tests.

export type ControlKind = "primary" | "secondary" | "rail" | "topbar" | "other";

export interface ClutterControl {
  id?: string;
  kind: ControlKind;
  visible: boolean;
  hasAccessibleName: boolean;
  primary?: boolean;
  choice?: boolean;
}

export interface ClutterSummary {
  visibleInteractive: number;
  primaryActions: number;
  choiceCards: number;
  unlabeled: number;
  hasObviousPrimary: boolean;
  issues: string[];
}

export const GOLDEN_PATH_MAX_CLICKS = 8;

// Contract: summarizeClutter(controls, limits)
// requires: controls is an array (non-array input is rejected with issues,
//           never thrown); limits.maxPrimary/maxChoices finite integers >= 0
//           when supplied (invalid limits fall back to defaults 1 and 3).
// ensures: visibleInteractive = count of visible controls;
//          primaryActions = visible controls with primary=true;
//          choiceCards = visible controls with choice=true;
//          unlabeled = visible controls without accessible name;
//          hasObviousPrimary is true iff exactly one primary action is visible;
//          issues lists every violated limit (primary > maxPrimary, choices >
//          maxChoices, unlabeled > 0); never throws.
export function summarizeClutter(
  controls: ClutterControl[],
  limits: { maxPrimary?: number; maxChoices?: number } = {},
): ClutterSummary {
  const maxPrimary = Number.isFinite(limits.maxPrimary) && (limits.maxPrimary as number) >= 0 ? Math.floor(limits.maxPrimary as number) : 1;
  const maxChoices = Number.isFinite(limits.maxChoices) && (limits.maxChoices as number) >= 0 ? Math.floor(limits.maxChoices as number) : 3;
  if (!Array.isArray(controls)) {
    return { visibleInteractive: 0, primaryActions: 0, choiceCards: 0, unlabeled: 0, hasObviousPrimary: false, issues: ["controls must be an array"] };
  }
  let visible = 0;
  let primary = 0;
  let choices = 0;
  let unlabeled = 0;
  for (const c of controls) {
    if (!c || typeof c !== "object" || !c.visible) continue;
    visible += 1;
    if (c.primary) primary += 1;
    if (c.choice) choices += 1;
    if (!c.hasAccessibleName) unlabeled += 1;
  }
  const issues: string[] = [];
  if (primary > maxPrimary) issues.push(`primary actions ${primary} > ${maxPrimary}`);
  if (choices > maxChoices) issues.push(`choice cards ${choices} > ${maxChoices}`);
  if (unlabeled > 0) issues.push(`${unlabeled} visible controls without accessible name`);
  return {
    visibleInteractive: visible,
    primaryActions: primary,
    choiceCards: choices,
    unlabeled,
    hasObviousPrimary: primary === 1,
    issues,
  };
}

// Contract: withinClickBudget(clicks, max)
// requires: nothing — clicks may be any value from instrumentation.
// ensures: returns false for non-finite/negative clicks or invalid max;
//          returns true iff 0 <= clicks <= max; never throws; monotonic in
//          clicks (an extra click can never turn false into true).
export function withinClickBudget(clicks: number, max = GOLDEN_PATH_MAX_CLICKS): boolean {
  const cap = Number.isFinite(max) && max >= 0 ? max : GOLDEN_PATH_MAX_CLICKS;
  return Number.isFinite(clicks) && clicks >= 0 && clicks <= cap;
}

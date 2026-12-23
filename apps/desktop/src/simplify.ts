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

export type UiMode = "beginner" | "advanced";
export const MODE_STORAGE_KEY = "pythonia.mode";

export function normalizeMode(value: unknown): UiMode {
  return value === "advanced" ? "advanced" : "beginner";
}

export function loadMode(search?: string): UiMode {
  try {
    const qp = new URLSearchParams(search ?? (typeof location !== "undefined" ? location.search : "")).get("mode");
    if (qp === "advanced" || qp === "beginner") return qp;
  } catch { /* ignore */ }
  try {
    return normalizeMode(localStorage.getItem(MODE_STORAGE_KEY));
  } catch {
    return "beginner";
  }
}

export function saveMode(mode: UiMode): void {
  try { localStorage.setItem(MODE_STORAGE_KEY, mode); } catch { /* storage unavailable */ }
}

// Curated beginner block set: Print/Ask, Variables, Text/Numbers/Logic, Repeats.
export const BEGINNER_BLOCK_TYPES: readonly string[] = [
  "py_print", "py_input",
  "py_assign", "py_var", "py_list", "py_augassign",
  "py_text", "py_number", "py_bool", "py_math", "py_compare", "py_fstring",
  "py_join", "py_len", "py_to_str", "py_to_num", "py_not", "py_boolop",
  "py_if", "py_ifelse", "py_for", "py_while", "py_break", "py_continue",
];

export function splitBeginnerBlocks(allTypes: string[]): { beginner: string[]; more: string[] } {
  const set = new Set(BEGINNER_BLOCK_TYPES);
  return {
    beginner: allTypes.filter((t) => set.has(t)),
    more: allTypes.filter((t) => !set.has(t)),
  };
}

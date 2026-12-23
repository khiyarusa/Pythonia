// Stage 33: resumable guided first-project state + pure IR helpers.
import type { Expr, Stmt } from "../../../packages/core/src/ir";

export type GuidedStatus = "idle" | "active" | "done" | "skipped";
export interface GuidedState {
  status: GuidedStatus;
  step: number;
  startedAt: number;
  completedAt?: number;
  projectId?: string;
}
export const GUIDED_STORAGE_KEY = "pythonia.guided.v1";
export const GUIDED_STEPS = 4;

const EMPTY: GuidedState = { status: "idle", step: 0, startedAt: 0 };

export function normalizeGuided(raw: unknown): GuidedState {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return { ...EMPTY };
  const v = raw as any;
  const status: GuidedStatus = ["idle", "active", "done", "skipped"].includes(v.status) ? v.status : "idle";
  const step = Number.isInteger(v.step) ? Math.max(0, Math.min(GUIDED_STEPS - 1, v.step)) : 0;
  const startedAt = typeof v.startedAt === "number" && Number.isFinite(v.startedAt) && v.startedAt > 0 ? v.startedAt : 0;
  const out: GuidedState = { status, step, startedAt };
  if (typeof v.completedAt === "number" && Number.isFinite(v.completedAt)) out.completedAt = v.completedAt;
  if (typeof v.projectId === "string") out.projectId = v.projectId;
  return out;
}

export function loadGuided(): GuidedState {
  try {
    const raw = localStorage.getItem(GUIDED_STORAGE_KEY);
    if (!raw) return { ...EMPTY };
    return normalizeGuided(JSON.parse(raw));
  } catch {
    return { ...EMPTY };
  }
}

export function saveGuided(state: GuidedState): void {
  try { localStorage.setItem(GUIDED_STORAGE_KEY, JSON.stringify(state)); } catch { /* storage unavailable */ }
}

export function startGuided(projectId: string, now = Date.now()): GuidedState {
  const prev = loadGuided();
  if (prev.status === "done") return prev;
  const next: GuidedState = { status: "active", step: 0, startedAt: now, projectId };
  saveGuided(next);
  return next;
}

export function advanceGuided(state: GuidedState, step: number): GuidedState {
  const next: GuidedState = { ...state, status: "active", step: Math.max(0, Math.min(GUIDED_STEPS - 1, step)) };
  saveGuided(next);
  return next;
}

export function skipGuided(state: GuidedState): GuidedState {
  const next: GuidedState = { ...state, status: "skipped" };
  saveGuided(next);
  return next;
}

export function finishGuided(state: GuidedState, now = Date.now()): GuidedState {
  const next: GuidedState = { ...state, status: "done", step: GUIDED_STEPS - 1, completedAt: now };
  saveGuided(next);
  return next;
}

export function guidedSeconds(state: GuidedState): number {
  if (!state.startedAt || !state.completedAt) return 0;
  return Math.max(1, Math.round((state.completedAt - state.startedAt) / 1000));
}

let seq = 0;
export function makePrintStatement(message: string): Stmt {
  seq += 1;
  const id = `guided_${Date.now().toString(36)}_${seq}`;
  return {
    id,
    kind: "expr",
    value: {
      id: id + "_call",
      kind: "call",
      func: { id: id + "_f", kind: "name", name: "print" },
      args: [{ id: id + "_a", kind: "const", value: message, ctype: "str" }],
    },
  };
}

export function hasPrintStatement(stmts: Stmt[]): boolean {
  for (const s of stmts) {
    if (s.kind === "expr" && s.value.kind === "call" && s.value.func.kind === "name" && s.value.func.name === "print") return true;
    if (s.kind === "if" || s.kind === "for" || s.kind === "while" || s.kind === "functiondef" || s.kind === "classdef" || s.kind === "with") {
      if (hasPrintStatement(s.body)) return true;
    }
  }
  return false;
}

function replacePrintMessage(expr: Expr, message: string): { expr: Expr; changed: boolean } {
  if (expr.kind !== "call" || expr.func.kind !== "name" || expr.func.name !== "print") return { expr, changed: false };
  const args = expr.args.length > 0 ? [...expr.args] : [];
  if (args.length === 0 || args[0].kind !== "const") {
    args.unshift({ id: expr.id + "_msg", kind: "const", value: message, ctype: "str" });
  } else {
    args[0] = { ...args[0], kind: "const", value: message, ctype: "str" };
  }
  return { expr: { ...expr, args }, changed: true };
}

/** Updates the first top-level print message; appends a print block if none exists. */
export function changeFirstPrintMessage(stmts: Stmt[], message: string): Stmt[] {
  const out = stmts.map((s) => {
    if (s.kind !== "expr") return s;
    const r = replacePrintMessage(s.value, message);
    return r.changed ? { ...s, value: r.expr } : s;
  });
  return hasPrintStatement(out) ? out : [...out, makePrintStatement(message)];
}

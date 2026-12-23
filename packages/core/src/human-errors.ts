// Helpers for human-friendly debugging: "what changed" hints and safe undo.
import { validateProject, applyFix, type Diagnostic } from "./validator";
import type { ProjectIR, Stmt } from "./ir";

export type ChangeKind = "same" | "added" | "removed" | "changed";

function collectIds(stmts: Stmt[], out: Set<string> = new Set()): Set<string> {
  for (const s of stmts) {
    out.add(s.id);
    if (s.kind === "if" || s.kind === "for" || s.kind === "while" || s.kind === "functiondef" || s.kind === "classdef" || s.kind === "with") {
      collectIds(s.body, out);
      if ("orelse" in s && Array.isArray(s.orelse)) collectIds(s.orelse, out);
    } else if (s.kind === "try") {
      collectIds(s.body, out);
      for (const h of s.handlers) collectIds(h.body, out);
      if (s.orelse) collectIds(s.orelse, out);
      if (s.finalbody) collectIds(s.finalbody, out);
    } else if (s.kind === "match") {
      for (const c of s.cases) collectIds(c.body, out);
    }
  }
  return out;
}

/** Describes what changed between two statement lists for a "what changed" hint. */
export function diffChangeKind(prev: Stmt[], next: Stmt[]): ChangeKind {
  if (JSON.stringify(prev) === JSON.stringify(next)) return "same";
  const a = collectIds(prev);
  const b = collectIds(next);
  let added = 0;
  let removed = 0;
  for (const id of b) if (!a.has(id)) added += 1;
  for (const id of a) if (!b.has(id)) removed += 1;
  if (added > 0 && removed === 0) return "added";
  if (removed > 0 && added === 0) return "removed";
  return "changed";
}

export interface SafeFixResult {
  ok: boolean;
  project: ProjectIR;
  undo?: ProjectIR;
  diagnostic?: Diagnostic;
}

/** Applies the first available one-click diagnostic fix and returns the undo snapshot. */
export function applySafeFix(project: ProjectIR): SafeFixResult {
  const diagnostics = validateProject(project);
  const fixable = diagnostics.find((d) => !!d.fix);
  if (!fixable) return { ok: false, project };
  const res = applyFix(project, fixable);
  if (!res.ok) return { ok: false, project, diagnostic: fixable };
  return { ok: true, project: res.project, undo: project, diagnostic: fixable };
}

export function undoChange(undo: ProjectIR | null): ProjectIR | null {
  return undo ? structuredClone(undo) : null;
}

export interface FixAllResult {
  ok: boolean;
  project: ProjectIR;
  fixed: number;
  remaining: number;
}

/** Applies every one-click diagnostic fix in a repeat-safe loop. */
export function applyAllFixes(project: ProjectIR, maxPasses = 12): FixAllResult {
  let current = project;
  let fixed = 0;
  for (let pass = 0; pass < maxPasses; pass++) {
    const res = applySafeFix(current);
    if (!res.ok) break;
    current = res.project;
    fixed += 1;
  }
  const remaining = validateProject(current).filter((d) => !!d.fix).length;
  return { ok: fixed > 0, project: current, fixed, remaining };
}

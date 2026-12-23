import {
  createProjectIR,
  parseProject,
  serializeProject,
  type ProjectIR,
} from "../../../packages/core/src/ir";
import type { ProjectSummary } from "./types";
import { recordJournal, recoverProject } from "../../../packages/core/src/autosave";

export function journalKey(projectId: string): string {
  return `pythonia.ir.journal.${projectId}`;
}
export function recoveryNoticeKey(projectId: string): string {
  return `pythonia.ir.recovered.${projectId}`;
}
export function recoveryNotice(projectId: string): boolean {
  try { return localStorage.getItem(recoveryNoticeKey(projectId)) === "1"; } catch { return false; }
}
export function clearRecoveryNotice(projectId: string): void {
  try { localStorage.removeItem(recoveryNoticeKey(projectId)); } catch { /* ignore */ }
}

export function irKey(projectId: string): string {
  return `pythonia.ir.${projectId}`;
}

export function loadProjectIR(summary: ProjectSummary): ProjectIR {
  try {
    const raw = localStorage.getItem(irKey(summary.id));
    const journal = localStorage.getItem(journalKey(summary.id));
    if (raw || journal) {
      const parsed = recoverProject(raw, journal);
      if (parsed.project) {
        const project = { ...parsed.project, name: summary.name };
        if (parsed.recovered) {
          // Best-effort persistence of the recovery; never lose the recovered
          // project in memory just because storage is temporarily full.
          try { localStorage.setItem(recoveryNoticeKey(summary.id), "1"); } catch { /* ignore */ }
          try { localStorage.setItem(irKey(summary.id), serializeProject(project)); } catch { /* ignore */ }
        }
        return project;
      }
    }
  } catch { /* corrupt or unavailable -> rebuild from starter */ }
  const fresh = createProjectIR(summary.id, summary.name, summary.starter, summary.createdAt);
  saveProjectIR(fresh);
  return fresh;
}

export function saveProjectIR(project: ProjectIR): boolean {
  // The main save must succeed for the autosave badge to say "Saved". The
  // journal is a recovery backup: a journal quota failure must not pretend the
  // main save failed, and a main failure must always be reported (BUG-021).
  try {
    localStorage.setItem(irKey(project.id), serializeProject(project));
  } catch {
    return false;
  }
  try {
    const jKey = journalKey(project.id);
    const journal = recordJournal(localStorage.getItem(jKey), project);
    localStorage.setItem(jKey, journal);
  } catch {
    /* journal is best-effort; main save already succeeded */
  }
  return true;
}

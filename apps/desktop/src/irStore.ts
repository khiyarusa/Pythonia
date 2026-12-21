import {
  createProjectIR,
  parseProject,
  serializeProject,
  type ProjectIR,
} from "../../../packages/core/src/ir";
import type { ProjectSummary } from "./types";

export function irKey(projectId: string): string {
  return `pythonia.ir.${projectId}`;
}

export function loadProjectIR(summary: ProjectSummary): ProjectIR {
  try {
    const raw = localStorage.getItem(irKey(summary.id));
    if (raw) {
      const parsed = parseProject(raw);
      if (parsed.ok) {
        // Keep display metadata in sync with the project card.
        return { ...parsed.project, name: summary.name };
      }
    }
  } catch { /* corrupt or unavailable -> rebuild from starter */ }
  const fresh = createProjectIR(summary.id, summary.name, summary.starter, summary.createdAt);
  saveProjectIR(fresh);
  return fresh;
}

export function saveProjectIR(project: ProjectIR): boolean {
  try {
    localStorage.setItem(irKey(project.id), serializeProject(project));
    return true;
  } catch {
    return false;
  }
}

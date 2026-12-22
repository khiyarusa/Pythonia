// Stage 24 live-studio helpers: pure functions shared by UI and tests.
import { generateFileCode } from "./codegen";
import type { FileNode, ProjectIR, TreeNode } from "./ir";

/** Stable fingerprint of the active file's generated Python for hot reload. */
export function codeFingerprint(project: ProjectIR, activeFileId?: string | null): string {
  const find = (nodes: TreeNode[]): FileNode | null => {
    for (const n of nodes) {
      if (n.kind === "file" && (!activeFileId || n.id === activeFileId)) return n;
      if (n.kind !== "file") {
        const found = find(n.children);
        if (found) return found;
      }
    }
    return null;
  };
  const file = find(project.tree);
  if (!file) return "";
  try {
    return generateFileCode(file);
  } catch {
    return JSON.stringify(file.body ?? []);
  }
}

export interface TraceLikeStep {
  nodeId?: string;
  stdoutLength: number;
}

export interface TraceLikeResult {
  steps: TraceLikeStep[];
  stdout: string;
}

/**
 * Map stdout produced by each trace step back to the IR/block node that ran it.
 * A step records stdoutLength *before* its line runs, so output produced by
 * step i is the slice between step i and step i+1 (or the end of stdout).
 * Consecutive steps of the same block are merged in order.
 */
export function inlineOutputMap(result: TraceLikeResult): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  const steps = result.steps ?? [];
  const stdout = result.stdout ?? "";
  for (let i = 0; i < steps.length; i++) {
    const step = steps[i];
    if (!step.nodeId) continue;
    const start = Math.max(0, Math.min(stdout.length, Number(step.stdoutLength) || 0));
    const nextStart = i + 1 < steps.length ? Number(steps[i + 1].stdoutLength) : stdout.length;
    const end = Math.max(start, Math.min(stdout.length, Number.isFinite(nextStart) ? nextStart : stdout.length));
    if (end <= start) continue;
    const produced = stdout.slice(start, end);
    const lines = produced.replace(/\r/g, "").split("\n").filter((l) => l.length > 0);
    if (!lines.length) continue;
    const list = out[step.nodeId] ?? [];
    list.push(...lines);
    out[step.nodeId] = list;
  }
  return out;
}

export interface LocalValue {
  value: string;
  type: string;
}

/** Names of locals that were added or changed between two steps. */
export function changedLocals(
  previous: Record<string, LocalValue> | null | undefined,
  current: Record<string, LocalValue> | null | undefined,
): string[] {
  const prev = previous ?? {};
  const cur = current ?? {};
  const changed: string[] = [];
  for (const [key, val] of Object.entries(cur)) {
    if (key.startsWith("__")) continue;
    const old = prev[key];
    if (!old || old.value !== val.value || old.type !== val.type) changed.push(key);
  }
  return changed.sort();
}

/** Tiny helper for the UI to announce inline output counts consistently. */
export function countInlineOutputLines(map: Record<string, string[]>): number {
  return Object.values(map).reduce((sum, lines) => sum + lines.length, 0);
}

// Stage 42: autosave journal + integrity check so user work is never lost.
import { parseProject, serializeProject, type ProjectIR } from "./ir";

export const JOURNAL_LIMIT = 6;
export const JOURNAL_VERSION = 1;

export interface JournalEntry {
  version: number;
  savedAt: string;
  fingerprint: string;
  kind: string;
  raw: string;
}

export function fingerprint(raw: string): string {
  let h = 2166136261;
  for (let i = 0; i < raw.length; i++) {
    h ^= raw.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16);
}

// Contract: parseJournal(text)
// requires: text any string/null/undefined (corrupt JSON is expected input).
// ensures: never throws; returns ONLY entries with version === JOURNAL_VERSION
//          and string raw/fingerprint; non-array/garbage -> [].
export function parseJournal(text: string | null | undefined): JournalEntry[] {
  if (!text) return [];
  try {
    const arr = JSON.parse(text);
    if (!Array.isArray(arr)) return [];
    return arr.filter((e) => e && e.version === JOURNAL_VERSION && typeof e.raw === "string" && typeof e.fingerprint === "string");
  } catch {
    return [];
  }
}

// Contract: recordJournal(text, project, now, limit)
// requires: project a valid ProjectIR; text any journal string/null; limit any
//           number (coerced to >=1).
// ensures: returns a JSON array journal string; first entry's raw serializes
//          project with matching fingerprint; duplicate fingerprints removed;
//          length <= max(1, floor(limit)); previous malformed text ignored,
//          never thrown.
export function recordJournal<T>(
  text: string | null | undefined,
  project: ProjectIR,
  now: string = new Date().toISOString(),
  limit: number = JOURNAL_LIMIT,
): string {
  const raw = serializeProject(project);
  const entry: JournalEntry = { version: JOURNAL_VERSION, savedAt: now, fingerprint: fingerprint(raw), kind: "ir", raw };
  const prev = parseJournal(text).filter((e) => e.fingerprint !== entry.fingerprint);
  const next = [entry, ...prev].slice(0, Math.max(1, limit));
  return JSON.stringify(next);
}

// Contract: latestRecovery(journalRaw)
// requires: any string/null (corrupt/tampered entries tolerated).
// ensures: never throws; scans newest -> oldest; skips entries whose
//          fingerprint does not match raw or whose raw is not a valid project;
//          returns the newest valid ProjectIR or null.
export function latestRecovery(text: string | null | undefined): ProjectIR | null {
  const entries = parseJournal(text);
  for (const e of entries) {
    if (fingerprint(e.raw) !== e.fingerprint) continue;
    const parsed = parseProject(e.raw);
    if (parsed.ok) return parsed.project;
  }
  return null;
}

// Contract: recoverProject(mainRaw, journalRaw)
// requires: any strings/null (corrupt JSON, truncation, wrong types tolerated).
// ensures: never throws; never mutates inputs; if main parses as a valid
//          project returns it with recovered=false; otherwise returns the
//          newest fingerprint-valid journal project with recovered=true; if
//          neither is valid returns { project: null, recovered: false }.
export function recoverProject(mainRaw: string | null | undefined, journalRaw: string | null | undefined): { project: ProjectIR | null; recovered: boolean } {
  if (mainRaw) {
    const parsed = parseProject(mainRaw);
    if (parsed.ok) return { project: parsed.project, recovered: false };
  }
  const fromJournal = latestRecovery(journalRaw);
  return { project: fromJournal, recovered: !!fromJournal };
}

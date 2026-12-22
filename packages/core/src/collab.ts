// Stage 25 collaboration primitives (pure, browser-safe, no server required):
// share-link bundles, block comments, version snapshots with visual line diffs,
// multi-cursor presence/operation reducer, and offline classroom kits.

import { generateProjectFiles } from "./codegen";
import {
  isValidProjectIR,
  type ProjectIR,
  type Stmt,
  type TreeNode,
} from "./ir";

// ---------- base64url (Unicode-safe, no atob/btoa dependency) ----------

const B64_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
const B64_LOOKUP: Record<string, number> = {};
for (let i = 0; i < B64_ALPHABET.length; i++) B64_LOOKUP[B64_ALPHABET[i]] = i;

export function base64UrlEncode(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let out = "";
  for (let i = 0; i < bytes.length; i += 3) {
    const a = bytes[i];
    const b = i + 1 < bytes.length ? bytes[i + 1] : 0;
    const c = i + 2 < bytes.length ? bytes[i + 2] : 0;
    out += B64_ALPHABET[a >> 2];
    out += B64_ALPHABET[((a & 3) << 4) | (b >> 4)];
    if (i + 1 < bytes.length) out += B64_ALPHABET[((b & 15) << 2) | (c >> 6)];
    if (i + 2 < bytes.length) out += B64_ALPHABET[c & 63];
  }
  return out;
}

export function base64UrlDecode(encoded: string): string | null {
  try {
    const clean = encoded.replace(/=+$/, "");
    if (!/^[A-Za-z0-9_-]*$/.test(clean)) return null;
    const bytes: number[] = [];
    for (let i = 0; i < clean.length; i += 4) {
      const c0 = B64_LOOKUP[clean[i] ?? ""];
      const c1 = B64_LOOKUP[clean[i + 1] ?? ""];
      if (c0 === undefined || c1 === undefined) return null;
      const c2 = clean[i + 2] !== undefined ? B64_LOOKUP[clean[i + 2]] : undefined;
      const c3 = clean[i + 3] !== undefined ? B64_LOOKUP[clean[i + 3]] : undefined;
      bytes.push((c0 << 2) | (c1 >> 4));
      if (c2 !== undefined) bytes.push(((c1 & 15) << 4) | (c2 >> 2));
      if (c2 !== undefined && c3 !== undefined) bytes.push(((c2 & 3) << 6) | c3);
    }
    return new TextDecoder().decode(new Uint8Array(bytes));
  } catch {
    return null;
  }
}

// ---------- share bundles & links ----------

export const SHARE_PREFIX = "PYIA1.";
export const CLASSROOM_PREFIX = "PYIA-CLASS1.";
export const MAX_BUNDLE_CHARS = 1_200_000;

function cleanText(value: unknown, max: number): string {
  return String(value ?? "")
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "")
    .trim()
    .slice(0, max);
}

export interface ShareBundle {
  v: 1;
  kind: "share";
  author: string;
  title: string;
  note: string;
  createdAt: string;
  project: ProjectIR;
}

export function encodeShareBundle(input: {
  project: ProjectIR;
  author?: string;
  title?: string;
  note?: string;
  createdAt?: string;
}): { ok: true; token: string } | { ok: false; error: string } {
  if (!input || !isValidProjectIR(input.project)) return { ok: false, error: "invalid_project" };
  const bundle: ShareBundle = {
    v: 1,
    kind: "share",
    author: cleanText(input.author, 60) || "A Pythonia maker",
    title: cleanText(input.title, 80) || input.project.name,
    note: cleanText(input.note, 400),
    createdAt: input.createdAt ?? new Date().toISOString(),
    project: input.project,
  };
  const token = SHARE_PREFIX + base64UrlEncode(JSON.stringify(bundle));
  if (token.length > MAX_BUNDLE_CHARS) return { ok: false, error: "too_large" };
  return { ok: true, token };
}

export function decodeShareBundle(token: string): { ok: true; bundle: ShareBundle } | { ok: false; error: string } {
  const raw = String(token ?? "").trim();
  if (!raw) return { ok: false, error: "invalid_format" };
  if (raw.length > MAX_BUNDLE_CHARS) return { ok: false, error: "too_large" };
  if (!raw.startsWith(SHARE_PREFIX)) return { ok: false, error: "invalid_format" };
  const json = base64UrlDecode(raw.slice(SHARE_PREFIX.length));
  if (!json) return { ok: false, error: "invalid_format" };
  let parsed: any;
  try { parsed = JSON.parse(json); } catch { return { ok: false, error: "invalid_data" }; }
  if (!parsed || typeof parsed !== "object" || parsed.v !== 1 || parsed.kind !== "share") return { ok: false, error: "invalid_data" };
  if (!isValidProjectIR(parsed.project)) return { ok: false, error: "invalid_project" };
  return {
    ok: true,
    bundle: {
      v: 1,
      kind: "share",
      author: cleanText(parsed.author, 60) || "A Pythonia maker",
      title: cleanText(parsed.title, 80) || parsed.project.name,
      note: cleanText(parsed.note, 400),
      createdAt: cleanText(parsed.createdAt, 40),
      project: parsed.project,
    },
  };
}

function setQueryParam(baseUrl: string, key: string, value: string): string {
  try {
    const url = new URL(baseUrl);
    url.searchParams.delete("share");
    url.searchParams.delete("classroom");
    url.searchParams.set(key, value);
    return url.toString();
  } catch {
    const [base] = String(baseUrl).split("?");
    return `${base}?${key}=${encodeURIComponent(value)}`;
  }
}

export function buildShareLink(baseUrl: string, token: string): string {
  return setQueryParam(baseUrl, "share", token);
}

export function buildClassroomLink(baseUrl: string, token: string): string {
  return setQueryParam(baseUrl, "classroom", token);
}

export function extractShareToken(input: string): string | null {
  const raw = String(input ?? "").trim();
  if (!raw) return null;
  if (raw.startsWith(SHARE_PREFIX)) return raw;
  try {
    const url = new URL(raw);
    const fromQuery = url.searchParams.get("share");
    if (fromQuery && fromQuery.startsWith(SHARE_PREFIX)) return fromQuery;
    const hash = url.hash.startsWith("#") ? url.hash.slice(1) : url.hash;
    if (hash) {
      const hp = new URLSearchParams(hash);
      const fromHash = hp.get("share");
      if (fromHash && fromHash.startsWith(SHARE_PREFIX)) return fromHash;
    }
  } catch { /* not a full URL */ }
  const m = raw.match(/[?#&]share=([^&#\s]+)/);
  if (m) {
    try {
      const decoded = decodeURIComponent(m[1]);
      if (decoded.startsWith(SHARE_PREFIX)) return decoded;
    } catch { /* ignore */ }
  }
  return null;
}

// ---------- block comments ----------

export interface BlockComment {
  id: string;
  projectId: string;
  blockId: string;
  author: string;
  text: string;
  createdAt: string;
  updatedAt?: string;
  resolved: boolean;
}

export const MAX_COMMENTS = 400;

export function parseBlockComments(raw: string | unknown | null): BlockComment[] {
  let value: unknown = raw;
  if (typeof raw === "string") {
    if (!raw.trim()) return [];
    try { value = JSON.parse(raw); } catch { return []; }
  }
  if (!Array.isArray(value)) return [];
  const out: BlockComment[] = [];
  const seen = new Set<string>();
  for (const item of value) {
    if (!item || typeof item !== "object") continue;
    const c = item as any;
    if (typeof c.id !== "string" || !c.id || seen.has(c.id)) continue;
    if (typeof c.blockId !== "string" || !c.blockId) continue;
    const text = cleanText(c.text, 1000);
    if (!text) continue;
    seen.add(c.id);
    out.push({
      id: c.id.slice(0, 80),
      projectId: typeof c.projectId === "string" ? c.projectId.slice(0, 100) : "",
      blockId: c.blockId.slice(0, 120),
      author: cleanText(c.author, 60) || "Maker",
      text,
      createdAt: cleanText(c.createdAt, 40) || new Date(0).toISOString(),
      ...(typeof c.updatedAt === "string" ? { updatedAt: cleanText(c.updatedAt, 40) } : {}),
      resolved: c.resolved === true,
    });
    if (out.length >= MAX_COMMENTS) break;
  }
  return out;
}

export function serializeBlockComments(comments: BlockComment[]): string {
  return JSON.stringify(parseBlockComments(comments));
}

export function addBlockComment(
  comments: BlockComment[],
  input: { projectId: string; blockId: string; author?: string; text: string },
  now = new Date().toISOString(),
): { ok: true; comment: BlockComment; comments: BlockComment[] } | { ok: false; error: string } {
  const text = cleanText(input.text, 1000);
  if (!text) return { ok: false, error: "empty_text" };
  const blockId = cleanText(input.blockId, 120);
  if (!blockId) return { ok: false, error: "missing_block" };
  if (comments.length >= MAX_COMMENTS) return { ok: false, error: "too_many" };
  const comment: BlockComment = {
    id: `cmt_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`,
    projectId: cleanText(input.projectId, 100),
    blockId,
    author: cleanText(input.author, 60) || "Maker",
    text,
    createdAt: now,
    resolved: false,
  };
  return { ok: true, comment, comments: [...comments, comment] };
}

export function updateBlockComment(
  comments: BlockComment[],
  id: string,
  text: string,
  now = new Date().toISOString(),
): BlockComment[] {
  const clean = cleanText(text, 1000);
  if (!clean) return comments;
  return comments.map((c) => (c.id === id ? { ...c, text: clean, updatedAt: now } : c));
}

export function toggleBlockCommentResolved(
  comments: BlockComment[],
  id: string,
  now = new Date().toISOString(),
): BlockComment[] {
  return comments.map((c) => (c.id === id ? { ...c, resolved: !c.resolved, updatedAt: now } : c));
}

export function deleteBlockComment(comments: BlockComment[], id: string): BlockComment[] {
  return comments.filter((c) => c.id !== id);
}

export function commentsForProject(comments: BlockComment[], projectId: string): BlockComment[] {
  return comments
    .filter((c) => c.projectId === projectId)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function commentCountsByBlock(comments: BlockComment[], projectId: string): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const c of comments) {
    if (c.projectId !== projectId || c.resolved) continue;
    counts[c.blockId] = (counts[c.blockId] ?? 0) + 1;
  }
  return counts;
}

// ---------- version history & visual diff ----------

export interface ProjectSnapshot {
  id: string;
  projectId: string;
  label: string;
  createdAt: string;
  project: ProjectIR;
}

export const MAX_SNAPSHOTS_PER_PROJECT = 25;

export function parseSnapshots(raw: string | unknown | null): ProjectSnapshot[] {
  let value: unknown = raw;
  if (typeof raw === "string") {
    if (!raw.trim()) return [];
    try { value = JSON.parse(raw); } catch { return []; }
  }
  if (!Array.isArray(value)) return [];
  const out: ProjectSnapshot[] = [];
  const seen = new Set<string>();
  for (const item of value) {
    if (!item || typeof item !== "object") continue;
    const s = item as any;
    if (typeof s.id !== "string" || !s.id || seen.has(s.id)) continue;
    if (!isValidProjectIR(s.project)) continue;
    seen.add(s.id);
    out.push({
      id: s.id.slice(0, 80),
      projectId: typeof s.projectId === "string" ? s.projectId.slice(0, 100) : s.project.id,
      label: cleanText(s.label, 80),
      createdAt: cleanText(s.createdAt, 40) || new Date(0).toISOString(),
      project: s.project,
    });
  }
  return out;
}

export function serializeSnapshots(snapshots: ProjectSnapshot[]): string {
  return JSON.stringify(parseSnapshots(snapshots));
}

export function createSnapshot(project: ProjectIR, label = "", now = new Date().toISOString()): ProjectSnapshot {
  return {
    id: `ver_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`,
    projectId: project.id,
    label: cleanText(label, 80),
    createdAt: now,
    project: JSON.parse(JSON.stringify(project)) as ProjectIR,
  };
}

export function addSnapshot(snapshots: ProjectSnapshot[], snapshot: ProjectSnapshot, maxPerProject = MAX_SNAPSHOTS_PER_PROJECT): ProjectSnapshot[] {
  const others = snapshots.filter((s) => s.projectId !== snapshot.projectId);
  const same = [snapshot, ...snapshots.filter((s) => s.projectId === snapshot.projectId)]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, Math.max(1, maxPerProject));
  return [...same, ...others].slice(0, 400);
}

export function snapshotsForProject(snapshots: ProjectSnapshot[], projectId: string): ProjectSnapshot[] {
  return snapshots
    .filter((s) => s.projectId === projectId)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function deleteSnapshot(snapshots: ProjectSnapshot[], id: string): ProjectSnapshot[] {
  return snapshots.filter((s) => s.id !== id);
}

export interface DiffLine {
  kind: "same" | "add" | "del";
  text: string;
  oldLine?: number;
  newLine?: number;
}

/** Line-level LCS diff. Inputs are bounded to keep the UI light. */
export function diffLines(oldText: string, newText: string): DiffLine[] {
  const a = oldText.replace(/\r/g, "").split("\n").slice(0, 2500);
  const b = newText.replace(/\r/g, "").split("\n").slice(0, 2500);
  if (a.length && a[a.length - 1] === "") a.pop();
  if (b.length && b[b.length - 1] === "") b.pop();
  const n = a.length, m = b.length;
  if (n * m > 2_500_000) {
    // Huge files: fall back to whole-block replace diff to stay responsive.
    return [
      ...a.map((text, i) => ({ kind: "del" as const, text, oldLine: i + 1 })),
      ...b.map((text, i) => ({ kind: "add" as const, text, newLine: i + 1 })),
    ];
  }
  const dp: Uint32Array[] = Array.from({ length: n + 1 }, () => new Uint32Array(m + 1));
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }
  const out: DiffLine[] = [];
  let i = 0, j = 0;
  while (i < n && j < m) {
    if (a[i] === b[j]) {
      out.push({ kind: "same", text: a[i], oldLine: i + 1, newLine: j + 1 });
      i++; j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      out.push({ kind: "del", text: a[i], oldLine: i + 1 });
      i++;
    } else {
      out.push({ kind: "add", text: b[j], newLine: j + 1 });
      j++;
    }
  }
  while (i < n) out.push({ kind: "del", text: a[i], oldLine: ++i });
  while (j < m) out.push({ kind: "add", text: b[j], newLine: ++j });
  return out;
}

export interface FileDiff {
  path: string;
  status: "added" | "removed" | "changed" | "same";
  lines: DiffLine[];
  addedLines: number;
  removedLines: number;
}

export interface ProjectDiff {
  files: FileDiff[];
  changedFiles: number;
  addedLines: number;
  removedLines: number;
  blocksBefore: number;
  blocksAfter: number;
}

function countStatements(stmt: Stmt): number {
  if (!stmt || typeof stmt !== "object") return 0;
  let total = 1;
  const s = stmt as any;
  if (Array.isArray(s.body)) for (const x of s.body) total += countStatements(x);
  if (Array.isArray(s.orelse)) for (const x of s.orelse) total += countStatements(x);
  if (Array.isArray(s.finalbody)) for (const x of s.finalbody) total += countStatements(x);
  if (Array.isArray(s.handlers)) for (const h of s.handlers) if (Array.isArray(h.body)) for (const x of h.body) total += countStatements(x);
  if (Array.isArray(s.cases)) for (const c of s.cases) if (Array.isArray(c.body)) for (const x of c.body) total += countStatements(x);
  return total;
}

export function countProjectBlocks(project: ProjectIR): number {
  let total = 0;
  const walk = (nodes: TreeNode[]) => {
    for (const n of nodes) {
      total += 1;
      if (n.kind === "file") {
        for (const s of n.body ?? []) total += countStatements(s);
      } else {
        walk(n.children);
      }
    }
  };
  walk(project.tree);
  return total;
}

export function projectFilesMap(project: ProjectIR): Map<string, string> {
  const map = new Map<string, string>();
  try {
    for (const f of generateProjectFiles(project)) map.set(f.path, f.content);
  } catch { /* invalid project -> empty map */ }
  return map;
}

export function diffProjects(before: ProjectIR, after: ProjectIR): ProjectDiff {
  const a = projectFilesMap(before);
  const b = projectFilesMap(after);
  const paths = [...new Set([...a.keys(), ...b.keys()])].sort();
  const files: FileDiff[] = [];
  let changedFiles = 0, addedLines = 0, removedLines = 0;
  for (const path of paths) {
    const oldText = a.get(path);
    const newText = b.get(path);
    const status: FileDiff["status"] = oldText === undefined ? "added" : newText === undefined ? "removed" : oldText === newText ? "same" : "changed";
    if (status === "same") continue;
    const lines = diffLines(oldText ?? "", newText ?? "");
    const added = lines.filter((l) => l.kind === "add").length;
    const removed = lines.filter((l) => l.kind === "del").length;
    changedFiles++;
    addedLines += added;
    removedLines += removed;
    files.push({ path, status, lines, addedLines: added, removedLines: removed });
  }
  return {
    files,
    changedFiles,
    addedLines,
    removedLines,
    blocksBefore: countProjectBlocks(before),
    blocksAfter: countProjectBlocks(after),
  };
}

// ---------- multi-cursor-ready local-first collaboration reducer ----------

export interface CollabPresence {
  peerId: string;
  name: string;
  color: string;
  fileId?: string;
  blockId?: string;
  line?: number;
  seq: number;
  updatedAt: string;
}

export type CollabOp =
  | { eventId: string; peerId: string; seq: number; at: string; kind: "presence"; name: string; color: string; fileId?: string; blockId?: string; line?: number }
  | { eventId: string; peerId: string; seq: number; at: string; kind: "comment-add"; comment: BlockComment }
  | { eventId: string; peerId: string; seq: number; at: string; kind: "comment-resolve"; commentId: string; resolved: boolean }
  | { eventId: string; peerId: string; seq: number; at: string; kind: "comment-delete"; commentId: string };

export interface CollabState {
  presence: Record<string, CollabPresence>;
  comments: BlockComment[];
  applied: Record<string, true>;
  versions: Record<string, { seq: number; peerId: string }>;
}

export function createCollabState(): CollabState {
  return { presence: {}, comments: [], applied: {}, versions: {} };
}

function winsSeq(incoming: { seq: number; peerId: string }, existing: { seq: number; peerId: string } | undefined): boolean {
  if (!existing) return true;
  if (incoming.seq !== existing.seq) return incoming.seq > existing.seq;
  return incoming.peerId > existing.peerId;
}

/**
 * Deterministic, idempotent reducer: applying the same or out-of-order ops
 * (from any transport, including none) converges to the same local state.
 */
export function reduceCollabEvent(state: CollabState, op: CollabOp): CollabState {
  if (!op || typeof op.eventId !== "string" || !op.eventId) return state;
  if (state.applied[op.eventId]) return state;
  const next: CollabState = {
    presence: { ...state.presence },
    comments: state.comments,
    applied: { ...state.applied, [op.eventId]: true },
    versions: { ...state.versions },
  };
  if (op.kind === "presence") {
    const existing = state.presence[op.peerId];
    if (winsSeq({ seq: op.seq, peerId: op.peerId }, existing ? { seq: existing.seq, peerId: existing.peerId } : undefined)) {
      next.presence[op.peerId] = {
        peerId: op.peerId,
        name: cleanText(op.name, 60) || "Maker",
        color: cleanText(op.color, 24) || "#7c5cff",
        ...(op.fileId ? { fileId: op.fileId.slice(0, 120) } : {}),
        ...(op.blockId ? { blockId: op.blockId.slice(0, 120) } : {}),
        ...(typeof op.line === "number" && Number.isFinite(op.line) ? { line: Math.max(1, Math.floor(op.line)) } : {}),
        seq: op.seq,
        updatedAt: op.at,
      };
    }
    return next;
  }
  if (op.kind === "comment-add") {
    const c = parseBlockComments([op.comment])[0];
    if (!c) return next;
    if (!state.comments.some((x) => x.id === c.id)) {
      next.comments = [...state.comments, c];
      next.versions[c.id] = { seq: op.seq, peerId: op.peerId };
    }
    return next;
  }
  if (op.kind === "comment-resolve") {
    const version = state.versions[op.commentId];
    const mark = { seq: op.seq, peerId: op.peerId };
    if (!winsSeq(mark, version) && version) return next;
    next.comments = state.comments.map((c) => (c.id === op.commentId ? { ...c, resolved: !!op.resolved, updatedAt: op.at } : c));
    next.versions[op.commentId] = mark;
    return next;
  }
  if (op.kind === "comment-delete") {
    next.comments = state.comments.filter((c) => c.id !== op.commentId);
    return next;
  }
  return next;
}

export function applyCollabOps(state: CollabState, ops: CollabOp[]): CollabState {
  let out = state;
  for (const op of ops) out = reduceCollabEvent(out, op);
  return out;
}

export function prunePresence(
  presence: Record<string, CollabPresence>,
  ttlMs = 60_000,
  nowMs = Date.now(),
): Record<string, CollabPresence> {
  const out: Record<string, CollabPresence> = {};
  for (const [id, p] of Object.entries(presence)) {
    const t = Date.parse(p.updatedAt);
    if (!Number.isFinite(t) || nowMs - t <= ttlMs) out[id] = p;
  }
  return out;
}

// ---------- offline classroom kits ----------

export interface ClassroomKit {
  v: 1;
  kind: "classroom";
  id: string;
  className: string;
  teacher: string;
  instructions: string;
  tasks: string[];
  createdAt: string;
  project: ProjectIR;
}

export function parseTaskList(text: string): string[] {
  const out: string[] = [];
  for (const raw of String(text ?? "").split(/\r?\n/)) {
    const item = cleanText(raw.replace(/^[-*•\d.)\s]+/, ""), 160);
    if (!item || out.includes(item)) continue;
    out.push(item);
    if (out.length >= 20) break;
  }
  return out;
}

export function createClassroomKit(
  project: ProjectIR,
  input: { className: string; teacher: string; instructions?: string; tasks: string[] | string },
  now = new Date().toISOString(),
): { ok: true; kit: ClassroomKit } | { ok: false; error: string } {
  if (!isValidProjectIR(project)) return { ok: false, error: "invalid_project" };
  const className = cleanText(input.className, 60);
  if (!className) return { ok: false, error: "missing_class" };
  const teacher = cleanText(input.teacher, 60) || "Teacher";
  const instructions = cleanText(input.instructions, 2000);
  const tasks = Array.isArray(input.tasks) ? input.tasks.map((t) => cleanText(t, 160)).filter(Boolean).slice(0, 20) : parseTaskList(input.tasks);
  const kit: ClassroomKit = {
    v: 1,
    kind: "classroom",
    id: `class_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`,
    className,
    teacher,
    instructions,
    tasks: [...new Set(tasks)],
    createdAt: now,
    project: JSON.parse(JSON.stringify(project)) as ProjectIR,
  };
  return { ok: true, kit };
}

export function encodeClassroomKit(kit: ClassroomKit): { ok: true; token: string } | { ok: false; error: string } {
  if (!kit || kit.v !== 1 || kit.kind !== "classroom" || !isValidProjectIR(kit.project)) return { ok: false, error: "invalid_kit" };
  const token = CLASSROOM_PREFIX + base64UrlEncode(JSON.stringify(kit));
  if (token.length > MAX_BUNDLE_CHARS) return { ok: false, error: "too_large" };
  return { ok: true, token };
}

export function decodeClassroomKit(token: string): { ok: true; kit: ClassroomKit } | { ok: false; error: string } {
  const raw = String(token ?? "").trim();
  if (!raw || raw.length > MAX_BUNDLE_CHARS) return { ok: false, error: raw.length > MAX_BUNDLE_CHARS ? "too_large" : "invalid_format" };
  if (!raw.startsWith(CLASSROOM_PREFIX)) return { ok: false, error: "invalid_format" };
  const json = base64UrlDecode(raw.slice(CLASSROOM_PREFIX.length));
  if (!json) return { ok: false, error: "invalid_format" };
  let parsed: any;
  try { parsed = JSON.parse(json); } catch { return { ok: false, error: "invalid_data" }; }
  if (!parsed || typeof parsed !== "object" || parsed.v !== 1 || parsed.kind !== "classroom") return { ok: false, error: "invalid_data" };
  if (!isValidProjectIR(parsed.project)) return { ok: false, error: "invalid_project" };
  const className = cleanText(parsed.className, 60);
  if (!className) return { ok: false, error: "missing_class" };
  return {
    ok: true,
    kit: {
      v: 1,
      kind: "classroom",
      id: cleanText(parsed.id, 80) || `class_${Date.now().toString(36)}`,
      className,
      teacher: cleanText(parsed.teacher, 60) || "Teacher",
      instructions: cleanText(parsed.instructions, 2000),
      tasks: Array.isArray(parsed.tasks)
        ? [...new Set<string>(parsed.tasks.map((t: unknown) => cleanText(t, 160)).filter((t: string) => t.length > 0))].slice(0, 20)
        : [],
      createdAt: cleanText(parsed.createdAt, 40),
      project: parsed.project,
    },
  };
}

export interface ClassroomState {
  kit: ClassroomKit;
  link: string;
  active: boolean;
  doneTasks: string[];
}

export function serializeClassroomState(state: ClassroomState): string {
  return JSON.stringify({
    kit: state.kit,
    link: cleanText(state.link, 4096),
    active: !!state.active,
    doneTasks: Array.isArray(state.doneTasks) ? [...new Set(state.doneTasks.map((t) => cleanText(t, 160)).filter(Boolean))] : [],
  });
}

export function parseClassroomState(raw: string | unknown | null): ClassroomState | null {
  let value: unknown = raw;
  if (typeof raw === "string") {
    if (!raw.trim()) return null;
    try { value = JSON.parse(raw); } catch { return null; }
  }
  if (!value || typeof value !== "object") return null;
  const obj = value as any;
  if (!obj.kit || typeof obj.kit !== "object") return null;
  const enc = encodeClassroomKit(obj.kit);
  if (!enc.ok) return null;
  const dec = decodeClassroomKit(enc.token);
  if (!dec.ok) return null;
  const done = new Set<string>(Array.isArray(obj.doneTasks) ? obj.doneTasks.filter((t: unknown): t is string => typeof t === "string") : []);
  return {
    kit: dec.kit,
    link: typeof obj.link === "string" ? obj.link.slice(0, 4096) : "",
    active: obj.active === true,
    doneTasks: dec.kit.tasks.filter((t) => done.has(t)),
  };
}

export function extractClassroomToken(input: string): string | null {
  const raw = String(input ?? "").trim();
  if (!raw) return null;
  if (raw.startsWith(CLASSROOM_PREFIX)) return raw;
  try {
    const url = new URL(raw);
    const fromQuery = url.searchParams.get("classroom");
    if (fromQuery && fromQuery.startsWith(CLASSROOM_PREFIX)) return fromQuery;
    const hash = url.hash.startsWith("#") ? url.hash.slice(1) : url.hash;
    if (hash) {
      const hp = new URLSearchParams(hash);
      const fromHash = hp.get("classroom");
      if (fromHash && fromHash.startsWith(CLASSROOM_PREFIX)) return fromHash;
    }
  } catch { /* not a full URL */ }
  const m = raw.match(/[?#&]classroom=([^&#\s]+)/);
  if (m) {
    try {
      const decoded = decodeURIComponent(m[1]);
      if (decoded.startsWith(CLASSROOM_PREFIX)) return decoded;
    } catch { /* ignore */ }
  }
  return null;
}

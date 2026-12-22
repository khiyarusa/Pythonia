import {
  parseBlockComments,
  parseClassroomState,
  parseSnapshots,
  serializeBlockComments,
  serializeClassroomState,
  serializeSnapshots,
  type BlockComment,
  type ClassroomState,
  type ProjectSnapshot,
} from "../../../packages/core/src/collab";

const COMMENTS_KEY = "pythonia.comments.v1";
const HISTORY_KEY = "pythonia.history.v1";
const CLASSROOM_KEY = "pythonia.classroom.v1";
const AUTHOR_KEY = "pythonia.author.v1";

export function loadComments(): BlockComment[] {
  try {
    return parseBlockComments(localStorage.getItem(COMMENTS_KEY));
  } catch {
    return [];
  }
}

export function saveComments(comments: BlockComment[]): void {
  try {
    localStorage.setItem(COMMENTS_KEY, serializeBlockComments(comments));
  } catch { /* storage unavailable */ }
}

export function loadSnapshots(): ProjectSnapshot[] {
  try {
    return parseSnapshots(localStorage.getItem(HISTORY_KEY));
  } catch {
    return [];
  }
}

export function saveSnapshots(snapshots: ProjectSnapshot[]): void {
  try {
    localStorage.setItem(HISTORY_KEY, serializeSnapshots(snapshots));
  } catch { /* storage unavailable */ }
}

export function loadClassroom(): ClassroomState | null {
  try {
    return parseClassroomState(localStorage.getItem(CLASSROOM_KEY));
  } catch {
    return null;
  }
}

export function saveClassroom(state: ClassroomState): void {
  try {
    localStorage.setItem(CLASSROOM_KEY, serializeClassroomState(state));
  } catch { /* storage unavailable */ }
}

export function clearClassroom(): void {
  try { localStorage.removeItem(CLASSROOM_KEY); } catch { /* ignore */ }
}

export function loadAuthor(): string {
  try {
    return (localStorage.getItem(AUTHOR_KEY) ?? "").trim().slice(0, 60);
  } catch {
    return "";
  }
}

export function saveAuthor(name: string): void {
  try { localStorage.setItem(AUTHOR_KEY, name.trim().slice(0, 60)); } catch { /* ignore */ }
}

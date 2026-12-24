import type { Language } from "./i18n";
export type { Language };

export type MascotMood = "happy" | "wave" | "think" | "celebrate" | "sleep" | "focus" | "proud" | "sad";

export type StarterId = "blank" | "hello" | "greeter" | "data";

export interface StarterInfo {
  id: StarterId;
  emoji: string;
  color: string;
}

export const STARTERS: StarterInfo[] = [
  { id: "blank", emoji: "🥚", color: "var(--fam-structure)" },
  { id: "hello", emoji: "👋", color: "var(--fam-data)" },
  { id: "greeter", emoji: "🗣️", color: "var(--fam-definitions)" },
  { id: "data", emoji: "📊", color: "var(--fam-text)" },
];

export interface ProjectSummary {
  id: string;
  name: string;
  starter: StarterId;
  createdAt: string;
  updatedAt: string;
  remixOfId?: string;
  remixOfTitle?: string;
  rootId?: string;
}

export type View = "home" | "project" | "templates" | "learn" | "gallery" | "settings";

export const STORAGE_KEYS = {
  projects: "pythonia.projects",
  onboarded: "pythonia.onboarded",
  lang: "pythonia.lang",
  theme: "pythonia.theme",
  calm: "pythonia.calm",
  density: "pythonia.density",
} as const;

function normalizeProjectSummary(value: unknown): ProjectSummary | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const v = value as any;
  const id = typeof v.id === "string" ? v.id.trim() : "";
  const name = typeof v.name === "string" ? v.name.trim() : "";
  if (!id || !name) return null;
  const starterList: StarterId[] = ["blank", "hello", "greeter", "data"];
  const starter: StarterId = starterList.includes(v.starter) ? v.starter : "blank";
  const createdAt = typeof v.createdAt === "string" && v.createdAt ? v.createdAt : "1970-01-01T00:00:00.000Z";
  const updatedAt = typeof v.updatedAt === "string" && v.updatedAt ? v.updatedAt : createdAt;
  const out: ProjectSummary = { id, name, starter, createdAt, updatedAt };
  if (typeof v.remixOfId === "string") out.remixOfId = v.remixOfId;
  if (typeof v.remixOfTitle === "string") out.remixOfTitle = v.remixOfTitle;
  if (typeof v.rootId === "string") out.rootId = v.rootId;
  return out;
}

export function loadProjects(): ProjectSummary[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.projects);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const out: ProjectSummary[] = [];
    const seen = new Set<string>();
    for (const entry of parsed) {
      const summary = normalizeProjectSummary(entry);
      if (!summary || seen.has(summary.id)) continue;
      seen.add(summary.id);
      out.push(summary);
    }
    return out;
  } catch {
    return [];
  }
}

export function saveProjects(projects: ProjectSummary[]) {
  try {
    localStorage.setItem(STORAGE_KEYS.projects, JSON.stringify(projects));
  } catch { /* storage unavailable */ }
}

export function newId(): string {
  try {
    return crypto.randomUUID();
  } catch {
    return "p-" + Math.random().toString(36).slice(2) + Date.now().toString(36);
  }
}

export function createProjectSummary(name: string, starter: StarterId): ProjectSummary {
  const now = new Date().toISOString();
  return { id: newId(), name: name.trim(), starter, createdAt: now, updatedAt: now };
}

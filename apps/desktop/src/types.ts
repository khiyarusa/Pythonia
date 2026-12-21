import type { Language } from "./i18n";
export type { Language };

export type MascotMood = "happy" | "wave" | "think" | "celebrate" | "sleep";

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
} as const;

export function loadProjects(): ProjectSummary[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.projects);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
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

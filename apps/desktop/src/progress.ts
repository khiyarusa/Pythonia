import { useEffect, useState } from "react";

export interface LearningProgress {
  events: Record<string, string>;
  lessons: Record<string, string>;
  paths?: Record<string, string>;
}

const KEY = "pythonia.progress.v1";

function safeRecord(value: unknown): Record<string, string> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(value)) {
    if (!k || k === "__proto__" || k === "constructor" || k === "prototype") continue;
    if (typeof v === "string") out[k] = v;
  }
  return out;
}

export function loadProgress(): LearningProgress {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { events: {}, lessons: {} };
    const parsed = JSON.parse(raw);
    const base: LearningProgress = {
      events: parsed && typeof parsed === "object" ? safeRecord(parsed.events) : {},
      lessons: parsed && typeof parsed === "object" ? safeRecord(parsed.lessons) : {},
    };
    if (parsed && typeof parsed === "object" && parsed.paths && typeof parsed.paths === "object") {
      base.paths = safeRecord(parsed.paths);
    }
    return base;
  } catch {
    return { events: {}, lessons: {} };
  }
}

function saveProgress(p: LearningProgress): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(p));
  } catch { /* ignore */ }
  try {
    window.dispatchEvent(new CustomEvent("pythonia-progress"));
  } catch { /* ignore */ }
}

export function recordQuestEvent(event: string): void {
  if (!event) return;
  const p = loadProgress();
  if (p.events[event]) return;
  p.events[event] = new Date().toISOString();
  saveProgress(p);
}

export function recordLessonDone(lessonId: string): void {
  const p = loadProgress();
  p.lessons = p.lessons ?? {};
  if (p.lessons[lessonId]) return;
  p.lessons[lessonId] = new Date().toISOString();
  saveProgress(p);
}

export function recordPathDone(pathId: string): void {
  const p = loadProgress();
  p.paths = p.paths ?? {};
  if (p.paths[pathId]) return;
  p.paths[pathId] = new Date().toISOString();
  saveProgress(p);
}

const LAST_LESSON_KEY = "pythonia.lastLesson.v1";

export function saveLastLesson(lessonId: string, slide: number): void {
  try {
    localStorage.setItem(LAST_LESSON_KEY, JSON.stringify({ lessonId, slide: Math.max(0, slide) }));
  } catch { /* storage unavailable */ }
}

export function loadLastLesson(): { lessonId: string; slide: number } | null {
  try {
    const raw = localStorage.getItem(LAST_LESSON_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed.lessonId !== "string") return null;
    const slide = Number.isInteger(parsed.slide) && parsed.slide >= 0 ? parsed.slide : 0;
    return { lessonId: parsed.lessonId, slide };
  } catch {
    return null;
  }
}

export function resetProgress(): void {
  saveProgress({ events: {}, lessons: {}, paths: {} });
}

export function useLearningProgress(): LearningProgress {
  const [progress, setProgress] = useState<LearningProgress>(() => loadProgress());
  useEffect(() => {
    const refresh = () => setProgress(loadProgress());
    window.addEventListener("pythonia-progress", refresh);
    window.addEventListener("storage", refresh);
    return () => {
      window.removeEventListener("pythonia-progress", refresh);
      window.removeEventListener("storage", refresh);
    };
  }, []);
  return progress;
}

export interface BeginnerBadge {
  id: "first-run" | "first-lesson" | "first-template" | "first-path";
  icon: string;
  earned: boolean;
}

/** Small badges for first run / lesson / template / path — no leaderboard. */
export function earnedBeginnerBadges(p: LearningProgress): BeginnerBadge[] {
  const lastTemplate = (() => {
    try { return !!localStorage.getItem("pythonia.lastTemplate"); } catch { return false; }
  })();
  return [
    { id: "first-run", icon: "▶️", earned: !!p.events?.["run-program"] },
    { id: "first-lesson", icon: "🎓", earned: Object.keys(p.lessons ?? {}).length > 0 },
    { id: "first-template", icon: "🧩", earned: !!p.events?.["use-template"] || lastTemplate },
    { id: "first-path", icon: "🏁", earned: Object.keys(p.paths ?? {}).length > 0 },
  ];
}

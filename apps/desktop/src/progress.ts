import { useEffect, useState } from "react";

export interface LearningProgress {
  events: Record<string, string>;
  lessons: Record<string, string>;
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
    return {
      events: parsed && typeof parsed === "object" ? safeRecord(parsed.events) : {},
      lessons: parsed && typeof parsed === "object" ? safeRecord(parsed.lessons) : {},
    };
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
  if (p.lessons[lessonId]) return;
  p.lessons[lessonId] = new Date().toISOString();
  saveProgress(p);
}

export function resetProgress(): void {
  saveProgress({ events: {}, lessons: {} });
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

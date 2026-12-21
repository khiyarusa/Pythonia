import { useEffect, useState } from "react";

export interface LearningProgress {
  events: Record<string, string>;
  lessons: Record<string, string>;
}

const KEY = "pythonia.progress.v1";

export function loadProgress(): LearningProgress {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { events: {}, lessons: {} };
    const parsed = JSON.parse(raw);
    return {
      events: parsed && typeof parsed.events === "object" && parsed.events ? parsed.events : {},
      lessons: parsed && typeof parsed.lessons === "object" && parsed.lessons ? parsed.lessons : {},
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

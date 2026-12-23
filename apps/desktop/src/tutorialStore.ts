import {
  emptyProgress,
  parseTutorialProgress,
  recordTutorialProgress,
  type TutorialProgress,
  type TutorialRun,
} from "../../../packages/core/src/tutorials";

export const TUTORIAL_PROGRESS_KEY = "pythonia.tutorial.v4";

export function loadTutorialProgress(): TutorialProgress {
  try { return parseTutorialProgress(localStorage.getItem(TUTORIAL_PROGRESS_KEY)); } catch { return emptyProgress(); }
}

export function saveTutorialProgress(progress: TutorialProgress): void {
  try { localStorage.setItem(TUTORIAL_PROGRESS_KEY, JSON.stringify(progress)); } catch { /* ignore */ }
}

export function persistRun(run: TutorialRun): TutorialProgress {
  const next = recordTutorialProgress(loadTutorialProgress(), run);
  saveTutorialProgress(next);
  return next;
}

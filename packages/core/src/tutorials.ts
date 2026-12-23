// Stage 43: living tutorials engine — offline authorable step format, run
// state machine with pause/replay/skip and saved progress. Text is EN/FA.
export type TutorialAction = "click" | "drag" | "type" | "run" | "explain";

export interface Bilingual { en: string; fa: string; }

export interface TutorialStep {
  id: string;
  title: Bilingual;
  body: Bilingual;
  tip?: Bilingual;
  target: string; // CSS selector of the real UI element to spotlight
  action: TutorialAction;
  durationMs?: number;
  ghostFrom?: string; // optional starting selector for drag demos
}

export interface Tutorial {
  id: string;
  title: Bilingual;
  desc: Bilingual;
  level: "beginner" | "intermediate";
  minutes: number;
  steps: TutorialStep[];
}

export const TUTORIAL_ACTIONS: readonly TutorialAction[] = ["click", "drag", "type", "run", "explain"];
export const MAX_STEP_MS = 20000;

export const TUTORIALS: readonly Tutorial[] = [
  {
    id: "first-program",
    level: "beginner",
    minutes: 3,
    title: { en: "Your first program, click by click", fa: "اولین برنامه‌ات، قدم به قدم" },
    desc: { en: "Watch exactly where to click and drag to build, run and share a real Python program.", fa: "ببین دقیقاً کجا کلیک و drag کنی تا یک برنامه واقعی پایتون بسازی، اجرا کنی و هم‌رسانی کنی." },
    steps: [
      { id: "welcome", action: "explain", target: "[data-testid=blockly-container]", durationMs: 4000,
        title: { en: "This big canvas is your workshop", fa: "این بوم بزرگ کارگاه تو است" },
        body: { en: "Blocks live here. Other panels open on top only when you ask for them.", fa: "بلوک‌ها اینجا هستند. پنل‌های دیگر فقط وقتی بخواهی روی بوم باز می‌شوند." } },
      { id: "search", action: "click", target: "[data-testid=block-search]", durationMs: 6000,
        title: { en: "Find a block", fa: "یک بلوک پیدا کن" },
        body: { en: "Click the search box and type what you want, like print.", fa: "روی کادر جستجو کلیک کن و چیزی که می‌خواهی را بنویس، مثلاً print." },
        tip: { en: "The ghost cursor shows the exact spot to click.", fa: "نشانگر شبح دقیقاً جای کلیک را نشان می‌دهد." } },
      { id: "drag", action: "drag", target: "[data-testid=blockly-container]", ghostFrom: "[data-testid=block-search]", durationMs: 7000,
        title: { en: "Snap it into the canvas", fa: "آن را روی بوم بچسبان" },
        body: { en: "Drag the block from the list into the canvas. It clicks into place with a springy snap.", fa: "بلوک را از فهرست به داخل بوم بکش. با یک فنر کوچک سر جایش می‌نشیند." } },
      { id: "run", action: "run", target: "[data-testid=flow-step-run]", durationMs: 6000,
        title: { en: "Run your program", fa: "برنامه‌ات را اجرا کن" },
        body: { en: "Click Run to open the console drawer and watch your program speak.", fa: "روی اجرا کلیک کن تا پنل اجرا باز شود و برنامه‌ات را ببینی." } },
      { id: "share", action: "click", target: "[data-testid=export-open]", durationMs: 6000,
        title: { en: "Share or export", fa: "هم‌رسانی یا خروجی" },
        body: { en: "Export gives you the exact folders and Python files you built.", fa: "خروجی دقیقاً همان پوشه‌ها و فایل‌های پایتونی را می‌دهد که ساخته‌ای." } },
    ],
  },
  {
    id: "fix-a-problem",
    level: "beginner",
    minutes: 2,
    title: { en: "Fix a problem with one click", fa: "رفع مشکل با یک کلیک" },
    desc: { en: "Learn the friendly problem panel and its one-click fix buttons.", fa: "پنل دوستانه مشکل‌ها و دکمه‌های رفع یک‌کلیکی‌اش را یاد بگیر." },
    steps: [
      { id: "panel", action: "explain", target: "[data-testid=workspace-grid]", durationMs: 5000,
        title: { en: "Pythonia checks your project for you", fa: "پایتونیا پروژه‌ات را برایت بررسی می‌کند" },
        body: { en: "If something is wrong, a plain-language card appears with a fix button.", fa: "اگر چیزی درست نباشد، یک کارت با زبان ساده و دکمه رفع ظاهر می‌شود." } },
      { id: "fix", action: "click", target: "[data-testid=fix-all]", durationMs: 6000,
        title: { en: "Click the fix button", fa: "روی دکمه رفع کلیک کن" },
        body: { en: "One click repairs the problem. You can undo right after if you change your mind.", fa: "یک کلیک مشکل را درست می‌کند. اگر نظرت عوض شد می‌توانی فوراً برگردانی." } },
    ],
  },
  {
    id: "floating-panels",
    level: "beginner",
    minutes: 2,
    title: { en: "Move around the big canvas", fa: "در بوم بزرگ جابه‌جا شو" },
    desc: { en: "Open files, code and run panels without losing your canvas.", fa: "پنل‌های فایل‌ها، کد و اجرا را باز کن بدون این‌که بومت را از دست بدهی." },
    steps: [
      { id: "files", action: "click", target: "[data-testid=drawer-files]", durationMs: 5000,
        title: { en: "Open the Files drawer", fa: "پنل فایل‌ها را باز کن" },
        body: { en: "Your folders and files float over the canvas. Close it and the canvas is whole again.", fa: "پوشه‌ها و فایل‌هایت روی بوم شناورند. ببندش تا بوم دوباره کامل شود." } },
      { id: "code", action: "click", target: "[data-testid=drawer-code]", durationMs: 5000,
        title: { en: "Peek at the Python", fa: "نگاهی به پایتون بینداز" },
        body: { en: "The code drawer mirrors your blocks line for line.", fa: "پنل کد بلوک‌هایت را خط به خط نشان می‌دهد." } },
      { id: "esc", action: "explain", target: "[data-testid=workspace-grid]", durationMs: 4000,
        title: { en: "Press Esc to close", fa: "برای بستن Esc را بزن" },
        body: { en: "Escape closes the panel and puts you back on the canvas.", fa: "کلید Esc پنل را می‌بندد و تو را به بوم برمی‌گرداند." } },
    ],
  },
];

export function tutorialById(id: string): Tutorial | null {
  return TUTORIALS.find((t) => t.id === id) ?? null;
}

export interface TutorialValidation {
  ok: boolean;
  errors: string[];
}

/** Authoring format check for a JSON tutorial file. */
export function validateTutorial(input: unknown): TutorialValidation {
  const errors: string[] = [];
  const t = input as Partial<Tutorial> | null;
  if (!t || typeof t !== "object") return { ok: false, errors: ["tutorial must be an object"] };
  if (!t.id || typeof t.id !== "string" || !/^[a-z0-9-]+$/.test(t.id)) errors.push("id must be lowercase-with-dashes");
  if (!t.title?.en?.trim() || !t.title?.fa?.trim()) errors.push("title.en and title.fa are required");
  if (!t.desc?.en?.trim() || !t.desc?.fa?.trim()) errors.push("desc.en and desc.fa are required");
  if (t.level !== "beginner" && t.level !== "intermediate") errors.push("level must be beginner or intermediate");
  if (typeof t.minutes !== "number" || t.minutes <= 0 || t.minutes > 60) errors.push("minutes must be 1..60");
  if (!Array.isArray(t.steps) || t.steps.length === 0) errors.push("at least one step is required");
  else {
    const ids = new Set<string>();
    t.steps.forEach((s, i) => {
      if (!s?.id || ids.has(s.id)) errors.push(`step ${i}: id missing or duplicate`);
      else ids.add(s.id);
      if (!TUTORIAL_ACTIONS.includes(s?.action as TutorialAction)) errors.push(`step ${i}: invalid action`);
      if (!s?.target || typeof s.target !== "string") errors.push(`step ${i}: target selector required`);
      if (!s?.title?.en?.trim() || !s?.title?.fa?.trim()) errors.push(`step ${i}: bilingual title required`);
      if (!s?.body?.en?.trim() || !s?.body?.fa?.trim()) errors.push(`step ${i}: bilingual body required`);
      if (s?.durationMs !== undefined && (s.durationMs < 500 || s.durationMs > MAX_STEP_MS)) errors.push(`step ${i}: duration out of range`);
    });
  }
  return { ok: errors.length === 0, errors };
}

export interface TutorialRun {
  tutorialId: string;
  index: number;
  paused: boolean;
  replays: number;
  startedAt: string;
  completed: boolean;
}

export function createTutorialRun(tutorialId: string, now: string = new Date().toISOString()): TutorialRun {
  return { tutorialId, index: 0, paused: false, replays: 0, startedAt: now, completed: false };
}

export function tutorialRunTotal(tutorialId: string): number {
  return tutorialById(tutorialId)?.steps.length ?? 0;
}

export function advanceTutorial(run: TutorialRun): TutorialRun {
  const total = tutorialRunTotal(run.tutorialId);
  if (total <= 0) return { ...run, completed: true };
  if (run.index >= total - 1) return { ...run, index: total - 1, completed: true };
  return { ...run, index: run.index + 1, completed: false };
}

export function backTutorial(run: TutorialRun): TutorialRun {
  return { ...run, index: Math.max(0, run.index - 1), completed: false };
}

export function pauseTutorial(run: TutorialRun, paused = !run.paused): TutorialRun {
  return { ...run, paused };
}

export function replayTutorialStep(run: TutorialRun): TutorialRun {
  return { ...run, replays: run.replays + 1, paused: false };
}

export interface TutorialProgress {
  version: 1;
  completed: string[];
  current: Record<string, { index: number; replays: number; updatedAt: string }>;
}

export function emptyProgress(): TutorialProgress {
  return { version: 1, completed: [], current: {} };
}

export function parseTutorialProgress(raw: string | null | undefined): TutorialProgress {
  if (!raw) return emptyProgress();
  try {
    const p = JSON.parse(raw);
    if (!p || p.version !== 1 || !Array.isArray(p.completed) || typeof p.current !== "object") return emptyProgress();
    return { version: 1, completed: p.completed.filter((x: unknown) => typeof x === "string"), current: p.current };
  } catch { return emptyProgress(); }
}

export function recordTutorialProgress(progress: TutorialProgress, run: TutorialRun, now: string = new Date().toISOString()): TutorialProgress {
  const completed = run.completed && !progress.completed.includes(run.tutorialId)
    ? [...progress.completed, run.tutorialId]
    : progress.completed;
  return {
    version: 1,
    completed,
    current: { ...progress.current, [run.tutorialId]: { index: run.index, replays: run.replays, updatedAt: now } },
  };
}

/** Ghost cursor path between two points, sampled for smooth CSS animation. */
export function ghostPath(from: { x: number; y: number }, to: { x: number; y: number }, points = 5): Array<{ x: number; y: number }> {
  const n = Math.max(2, points);
  const out: Array<{ x: number; y: number }> = [];
  const cx = (from.x + to.x) / 2;
  const cy = Math.min(from.y, to.y) - 60;
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    const mt = 1 - t;
    out.push({
      x: mt * mt * from.x + 2 * mt * t * cx + t * t * to.x,
      y: mt * mt * from.y + 2 * mt * t * cy + t * t * to.y,
    });
  }
  return out;
}

export function spotlightRect(target: { left: number; top: number; width: number; height: number }, pad = 8): { left: number; top: number; width: number; height: number } {
  return { left: target.left - pad, top: target.top - pad, width: target.width + pad * 2, height: target.height + pad * 2 };
}

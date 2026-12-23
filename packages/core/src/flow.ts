// Stage 42: one obvious 4-step flow from blank idea to shared program.
export type FlowStepId = "create" | "build" | "run" | "share";

export interface FlowStep {
  id: FlowStepId;
  en: string;
  fa: string;
  hintEn: string;
  hintFa: string;
}

export const FLOW_STEPS: readonly FlowStep[] = [
  { id: "create", en: "Create", fa: "بساز", hintEn: "Name your project and pick a starter.", hintFa: "اسم پروژه‌ات را بگذار و یک شروع‌کننده انتخاب کن." },
  { id: "build", en: "Build", fa: "بچین", hintEn: "Snap blocks together and watch the Python appear.", hintFa: "بلوک‌ها را بچسبان و کد پایتون را ببین." },
  { id: "run", en: "Run", fa: "اجرا", hintEn: "Press Run and see your program work.", hintFa: "دکمه اجرا را بزن و برنامه‌ات را ببین." },
  { id: "share", en: "Share", fa: "هم‌رسانی", hintEn: "Export the exact project or send a link.", hintFa: "پروژه را خروجی بگیر یا لینکش را بفرست." },
] as const;

export interface FlowSignals {
  hasProject: boolean;
  hasBlocks: boolean;
  hasRun: boolean;
  hasExported: boolean;
}

export interface FlowState {
  step: FlowStepId;
  index: number;
  done: Record<FlowStepId, boolean>;
}

export function computeFlow(signals: FlowSignals): FlowState {
  const done: Record<FlowStepId, boolean> = {
    create: !!signals.hasProject,
    build: !!signals.hasProject && !!signals.hasBlocks,
    run: !!signals.hasProject && !!signals.hasBlocks && !!signals.hasRun,
    share: !!signals.hasProject && !!signals.hasExported,
  };
  const order: FlowStepId[] = ["create", "build", "run", "share"];
  const next = order.find((id) => !done[id]) ?? "share";
  const index = order.indexOf(next);
  return { step: next, index, done };
}

/** Beginner-friendly "what do I do next?" sentence (EN/FA). */
export function nextFlowHint(state: FlowState, lang: "en" | "fa"): string {
  const step = FLOW_STEPS.find((s) => s.id === state.step) ?? FLOW_STEPS[0];
  return lang === "fa" ? step.hintFa : step.hintEn;
}

export const MAX_UNDO_DEPTH = 50;

export function pushUndo<T>(past: readonly T[], current: T, max = MAX_UNDO_DEPTH): T[] {
  const next = [...past, current];
  return next.length > max ? next.slice(next.length - max) : next;
}

// Stage 77 (v7): motion budget contracts (docs/121 §9).
// Every registered animation must declare duration, animated properties,
// reduced-motion fallback and low-power fallback. Pure, no DOM/time reads.

export type MotionProperty = "transform" | "opacity";
export type MotionFallback = "off" | "fade" | "instant";

export interface MotionSpec {
  id: string;
  durationMs: number;
  properties: MotionProperty[] | string[];
  reducedMotion: MotionFallback;
  lowPower: MotionFallback;
  celebration?: boolean;
  interruptible?: boolean;
}

export interface MotionEnv {
  reducedMotion?: boolean;
  lowPower?: boolean;
}

export interface MotionDecision {
  id: string;
  allowed: boolean;
  durationMs: number;
  properties: MotionProperty[];
  animation: "none" | "fade" | "transform";
  issues: string[];
}

export const FEEDBACK_MAX_MS = 300;
export const CELEBRATION_MAX_MS = 1200;
export const CALM_FADE_MAX_MS = 80;
export const ALLOWED_PROPERTIES: MotionProperty[] = ["transform", "opacity"];

// Contract: validateMotionSpec(spec)
// requires: any object (missing/wrong-typed fields are reported, never thrown).
// ensures:  issues is empty iff id non-empty, properties subset of
//           transform/opacity and non-empty, durationMs finite in
//           [0, budget] (300 feedback, 1200 celebration), reducedMotion and
//           lowPower are one of off/fade/instant, interruptible !== false;
//           never throws.
export function validateMotionSpec(spec: MotionSpec): string[] {
  const issues: string[] = [];
  if (!spec || typeof spec !== "object") return ["spec must be an object"];
  if (typeof spec.id !== "string" || !spec.id.trim()) issues.push("id must be a non-empty string");
  const max = spec.celebration ? CELEBRATION_MAX_MS : FEEDBACK_MAX_MS;
  if (typeof spec.durationMs !== "number" || !Number.isFinite(spec.durationMs) || spec.durationMs < 0 || spec.durationMs > max) {
    issues.push(`durationMs must be finite in [0, ${max}] (got ${String(spec.durationMs)})`);
  }
  const props = Array.isArray(spec.properties) ? spec.properties : [];
  if (props.length === 0) issues.push("properties must not be empty");
  for (const p of props) {
    if (p !== "transform" && p !== "opacity") issues.push(`property '${String(p)}' is not transform/opacity (layout-thrashing properties are banned)`);
  }
  for (const field of ["reducedMotion", "lowPower"] as const) {
    if (!["off", "fade", "instant"].includes(String((spec as any)[field]))) issues.push(`${field} must declare off|fade|instant fallback`);
  }
  if (spec.interruptible === false) issues.push("animations must be interruptible (never delay input)");
  return issues;
}

// Contract: resolveMotion(spec, env)
// requires: spec any object, env any object.
// ensures:  never throws; invalid spec -> allowed=false, animation="none",
//           durationMs=0, properties=[];
//           reducedMotion=true -> no spatial movement (properties <=
//           ["opacity"], duration <= 80ms, fallback honored);
//           lowPower=true -> lowPower fallback honored (no ambience/blur);
//           normal -> duration <= budget, properties subset transform/opacity.
export function resolveMotion(spec: MotionSpec, env: MotionEnv = {}): MotionDecision {
  const id = spec && typeof spec.id === "string" ? spec.id : "";
  const issues = validateMotionSpec(spec);
  if (issues.length) {
    return { id, allowed: false, durationMs: 0, properties: [], animation: "none", issues };
  }
  const props = (spec.properties as string[]).filter((p): p is MotionProperty => p === "transform" || p === "opacity");
  const hasTransform = props.includes("transform");
  const hasOpacity = props.includes("opacity");
  if (env?.reducedMotion) {
    const fallback = spec.reducedMotion;
    if (fallback === "off") return { id, allowed: true, durationMs: 0, properties: [], animation: "none", issues: [] };
    const durationMs = Math.min(spec.durationMs, CALM_FADE_MAX_MS);
    return {
      id,
      allowed: true,
      durationMs: fallback === "instant" ? 0 : durationMs,
      properties: hasOpacity ? ["opacity"] : [],
      animation: fallback === "instant" ? "none" : hasOpacity ? "fade" : "none",
      issues: [],
    };
  }
  if (env?.lowPower) {
    const fallback = spec.lowPower;
    if (fallback === "off" || !hasOpacity) return { id, allowed: true, durationMs: 0, properties: [], animation: "none", issues: [] };
    return {
      id,
      allowed: true,
      durationMs: fallback === "instant" ? 0 : Math.min(spec.durationMs, CALM_FADE_MAX_MS),
      properties: ["opacity"],
      animation: fallback === "instant" ? "none" : "fade",
      issues: [],
    };
  }
  return {
    id,
    allowed: true,
    durationMs: Math.round(spec.durationMs),
    properties: props,
    animation: hasTransform ? "transform" : hasOpacity ? "fade" : "none",
    issues: [],
  };
}

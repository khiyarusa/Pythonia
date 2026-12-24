import { describe, expect, test } from "bun:test";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { INTERACTION_CATALOG } from "../src/motionCatalog";
import { MOTION_TOKEN_MS, motionDurationMs, motionPlan, tabIndicatorOffset } from "../src/motionEngine";
import { clearToasts, dismissToast, showToast, subscribeToasts, toastItems } from "../src/toast";

const root = join(import.meta.dir, "..");
function walk(dir: string): string[] {
  const out: string[] = [];
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) out.push(...walk(p));
    else if (/\.(css|tsx|ts)$/.test(name)) out.push(p);
  }
  return out;
}
const sources = walk(join(root, "src")).map((p) => readFileSync(p, "utf8")).join("\n");
const css = readFileSync(join(root, "src/styles/app.css"), "utf8");
const tokens = readFileSync(join(root, "src/styles/tokens.css"), "utf8");

describe("stage 62 — unified motion engine & 100% interaction coverage", () => {
  test("motion tokens cover 80/120/180/260/400ms + ceremony/exit", () => {
    expect(MOTION_TOKEN_MS).toEqual({ micro: 80, small: 120, medium: 180, large: 260, xl: 400, ceremony: 1200, exit: 80 });
    for (const t of ["--motion-micro: 80ms", "--motion-small: 120ms", "--motion-medium: 180ms", "--motion-large: 260ms", "--motion-xl: 400ms", "--motion-ceremony: 1200ms", "--motion-exit: 80ms"]) {
      expect(tokens).toContain(t);
    }
  });

  test("calm/reduced motion collapses every plan to <=80ms fade and zero slide; RTL mirrors slide", () => {
    expect(motionDurationMs("large")).toBe(260);
    expect(motionDurationMs("large", { calm: true })).toBe(80);
    expect(motionDurationMs("micro", { reduced: true })).toBe(80);
    const full = motionPlan("large", { rtl: false });
    expect(full.durationMs).toBe(260);
    expect(full.slideX).toBe(14);
    expect(motionPlan("large", { rtl: true }).slideX).toBe(-14);
    const calm = motionPlan("large", { calm: true, rtl: true });
    expect(calm.durationMs).toBeLessThanOrEqual(80);
    expect(calm.exitMs).toBeLessThanOrEqual(80);
    expect(calm.slideX).toBe(0);
    expect(calm.calm).toBe(true);
    expect(motionPlan("small", { rtl: false }).exitMs).toBeLessThan(motionPlan("small", { rtl: false }).durationMs);
  });

  test("tab indicator mirrors offset in RTL", () => {
    expect(tabIndicatorOffset(2, false)).toBe(200);
    expect(tabIndicatorOffset(2, true)).toBe(-200);
    expect(tabIndicatorOffset(-4, false)).toBe(0);
    const motion = readFileSync(join(root, "src/components/Motion.tsx"), "utf8");
    expect(motion).toContain("tabIndicatorOffset(index, rtl)");
    expect(motion).toContain("data-testid=\"toast-viewport\"");
    expect(css).toContain("skeleton-shimmer");
  });

  test("animation coverage catalog has all 30 base interactions + v7 additions with real source markers", () => {
    expect(INTERACTION_CATALOG.length).toBeGreaterThanOrEqual(30);
    expect(new Set(INTERACTION_CATALOG.map((e) => e.id)).size).toBe(INTERACTION_CATALOG.length);
    const baseIds = ["button-primary", "button-secondary", "fab", "panel-block", "panel-code", "panel-run", "menu-more", "tabs", "chip", "switch", "slider", "pickup", "drag", "snap", "reject", "delete", "duplicate", "collapse", "zoom", "pan", "toast", "modal", "sheet", "celebration", "field-error", "loading", "page-switch", "mascot", "living-bg", "cards"];
    expect(INTERACTION_CATALOG.filter((e) => baseIds.includes(e.id)).map((e) => e.id).sort()).toEqual([...baseIds].sort());
    const required = [
      "button-primary", "button-secondary", "fab", "panel-block", "panel-code", "panel-run",
      "menu-more", "tabs", "chip", "switch", "slider", "pickup", "drag", "snap", "reject",
      "delete", "duplicate", "collapse", "zoom", "pan", "toast", "modal", "sheet", "celebration",
      "field-error", "loading", "page-switch", "mascot", "living-bg", "cards",
    ];
    for (const id of required) expect(INTERACTION_CATALOG.some((e) => e.id === id)).toBe(true);
    for (const entry of INTERACTION_CATALOG) {
      expect(entry.marker.length).toBeGreaterThan(2);
      expect(sources.includes(entry.marker) || css.includes(entry.marker)).toBe(true);
    }
    // 100% entries document a Calm behavior.
    for (const entry of INTERACTION_CATALOG) expect(["fade", "off", "instant"]).toContain(entry.calm);
  });

  test("celebration is short (<=1.2s), dismissible and off in Calm; confetti CSS obeys reduced motion", () => {
    const ws = readFileSync(join(root, "src/components/Workspace.tsx"), "utf8");
    expect(ws).toContain("1250");
    expect(ws).toContain("data-testid=\"studio-confetti\"");
    expect(ws).toContain("onClick={() => setConfettiKey(0)}");
    expect(ws).not.toContain("1900");
    expect(css).toContain(":root[data-motion=\"reduced\"] .confetti");
    expect(css).toContain("@keyframes card-stagger-in");
    expect(css).toContain("@keyframes view-in-rtl");
  });

  test("calm rules explicitly kill living background, skeleton, sad mascot and view/card animations", () => {
    for (const m of [
      ':root[data-motion="reduced"] .living-bg .orb',
      ':root[data-motion="reduced"] .skeleton-line::after',
      ':root[data-motion="reduced"] .mascot.mood-sad',
      ':root[data-motion="reduced"] .view-area > .home',
      "prefers-reduced-motion",
    ]) {
      expect(css.includes(m) || tokens.includes(m)).toBe(true);
    }
    // New motion primitives must not animate layout dimensions except progress fills.
    const motionSection = css.slice(css.indexOf("Stage 62: living motion everywhere"));
    const widthTransitions = [...motionSection.matchAll(/transition:[^;]*\b(width|height|top|left)\b[^;]*;/g)]
      .filter((m) => !/prereq-bar-fill|xp-fill/.test(motionSection.slice(Math.max(0, (m.index ?? 0) - 160), m.index ?? 0)));
    expect(widthTransitions.length).toBe(0);
  });

  test("toast queue supports Undo action, dismiss with exit presence and max 3 visible", () => {
    clearToasts();
    let acted = false;
    const id = showToast({ message: "Removed", actionLabel: "Undo", onAction: () => { acted = true; }, durationMs: 1500 });
    expect(toastItems().length).toBe(1);
    expect(toastItems()[0].message).toBe("Removed");
    // simulate action
    toastItems()[0].onAction?.();
    expect(acted).toBe(true);
    dismissToast(id, true);
    expect(toastItems().length).toBe(0);
    for (let i = 0; i < 5; i++) showToast({ message: "m" + i, durationMs: 1500 });
    expect(toastItems().filter((x) => !x.closing).length).toBeLessThanOrEqual(3);
    clearToasts();
    const snapshots: number[] = [];
    const unsub = subscribeToasts((items) => snapshots.push(items.length));
    expect(snapshots.length).toBe(1);
    unsub();
  });

  test("block reject feedback is wired to connection rejection and FAB focuses search", () => {
    const editor = readFileSync(join(root, "src/components/BlockEditor.tsx"), "utf8");
    expect(editor).toContain("doTypeChecks");
    expect(editor).toContain("data-testid=\"reject-hint\"");
    expect(editor).toContain("data-testid=\"block-search-fab\"");
    expect(editor).toContain("incompatibleHint");
    expect(css).toContain(".snap-ripple.reject");
    expect(css).toContain(".reject-shake");
    expect(css).toContain(".fab");
  });
});

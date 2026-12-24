import { describe, expect, test } from "bun:test";
import {
  DEFAULT_PANEL_WIDTHS_72,
  FLOAT_PANEL_IDS,
  PANEL_MIN_WIDTH,
  clampPanelWidth,
  initialPanelState,
  isPanelOpen,
  openPanelIds,
  panelMaxWidth,
  panelReducer,
  type PanelEvent,
  type PanelId,
  type PanelState,
} from "../src/panels";
import { solveShell, DEFAULT_V7_PREFS } from "../src/layout";

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Tiny independent reference model (sets of open ids + pinned id) to cross-check
// the real reducer, not a duplicate implementation.
interface Model {
  pinned: PanelId | null;
  unpinned: PanelId | null;
  widths: Record<PanelId, number>;
  fullscreen: boolean;
}

function refStep(m: Model, ev: PanelEvent, vw: number): Model {
  const max = Math.max(PANEL_MIN_WIDTH, vw <= 760 ? vw : Math.floor(vw * 0.45));
  const clamp = (w: number) => Math.round(Math.max(PANEL_MIN_WIDTH, Math.min(max, Number.isFinite(w) ? w : PANEL_MIN_WIDTH)));
  const next: Model = { ...m, widths: { ...m.widths } };
  if (ev.type === "toggle") {
    if (next.pinned === ev.panel) next.pinned = null;
    else if (next.unpinned === ev.panel) next.unpinned = null;
    else next.unpinned = ev.panel;
  } else if (ev.type === "open") {
    if (next.pinned !== ev.panel) next.unpinned = ev.panel;
  } else if (ev.type === "close") {
    if (next.unpinned) next.unpinned = null;
    else if (next.pinned) next.pinned = null;
  } else if (ev.type === "canvasClick") {
    if (next.unpinned) next.unpinned = null;
  } else if (ev.type === "escape") {
    if (next.unpinned) next.unpinned = null;
    else if (next.pinned) next.pinned = null;
    else next.fullscreen = false;
  } else if (ev.type === "pin") {
    const t = ev.panel ?? next.unpinned;
    if (t) {
      if (next.pinned && next.pinned !== t) next.pinned = t;
      else next.pinned = t;
      if (next.unpinned === t) next.unpinned = null;
    }
  } else if (ev.type === "unpin") {
    const t = ev.panel ?? next.pinned;
    if (t && next.pinned === t) {
      next.pinned = null;
      if (!next.unpinned) next.unpinned = t;
    }
  } else if (ev.type === "resize") {
    if (Number.isFinite(ev.width)) next.widths[ev.panel] = clamp(ev.width);
  } else if (ev.type === "viewportResize") {
    for (const id of FLOAT_PANEL_IDS) next.widths[id] = clamp(next.widths[id]);
  } else if (ev.type === "setFullscreen") {
    next.fullscreen = ev.fullscreen;
  }
  return next;
}

function assertInvariants(s: PanelState, viewportWidth: number) {
  const ids = openPanelIds(s);
  expect(ids.length).toBeLessThanOrEqual(2);
  expect(new Set(ids).size).toBe(ids.length);
  expect(s.pinned === null || FLOAT_PANEL_IDS.includes(s.pinned)).toBe(true);
  expect(s.unpinned === null || FLOAT_PANEL_IDS.includes(s.unpinned)).toBe(true);
  if (s.pinned && s.unpinned) expect(s.pinned).not.toBe(s.unpinned);
  // focus is never lost/empty
  expect(["panel", "rail", "canvas"]).toContain(s.focus.kind);
  if (s.focus.kind === "panel" || s.focus.kind === "rail") expect(s.focus.panel).toBeTruthy();
  if (s.unpinned) expect(s.focus).toEqual({ kind: "panel", panel: s.unpinned });
  if (s.focus.kind === "rail") expect(FLOAT_PANEL_IDS).toContain(s.focus.panel as PanelId);
  for (const id of FLOAT_PANEL_IDS) {
    expect(Number.isFinite(s.widths[id])).toBe(true);
    expect(s.widths[id]).toBeGreaterThanOrEqual(PANEL_MIN_WIDTH);
    expect(s.widths[id]).toBeLessThanOrEqual(5120);
  }
}

describe("stage 72 — floating panel state machine contracts + model-based properties", () => {
  test("specific transitions match docs/121 §2 contracts", () => {
    let s = initialPanelState();
    expect(openPanelIds(s)).toEqual([]);
    // escape with nothing open is a no-op
    expect(panelReducer(s, { type: "escape" })).toEqual(s);
    // toggle opens unpinned then closes
    s = panelReducer(s, { type: "toggle", panel: "files" });
    expect(s.unpinned).toBe("files");
    expect(s.focus).toEqual({ kind: "panel", panel: "files" });
    expect(s.pinned).toBeNull();
    // opening another unpinned replaces it (max one unpinned)
    s = panelReducer(s, { type: "open", panel: "code" });
    expect(s.unpinned).toBe("code");
    expect(openPanelIds(s)).toEqual(["code"]);
    // pin moves to pinned; then opening tips gives pinned+unpinned pair
    s = panelReducer(s, { type: "pin" });
    expect(s.pinned).toBe("code");
    expect(s.unpinned).toBeNull();
    s = panelReducer(s, { type: "open", panel: "tips" });
    expect(s.pinned).toBe("code");
    expect(s.unpinned).toBe("tips");
    expect(openPanelIds(s).sort()).toEqual(["code", "tips"]);
    // canvasClick closes unpinned, pinned survives
    s = panelReducer(s, { type: "canvasClick" });
    expect(s.unpinned).toBeNull();
    expect(s.pinned).toBe("code");
    expect(s.focus).toEqual({ kind: "rail", panel: "tips" });
    // escape closes pinned
    s = panelReducer(s, { type: "escape" });
    expect(s.pinned).toBeNull();
    expect(s.focus).toEqual({ kind: "rail", panel: "code" });
    // fullscreen escape order: third escape exits fullscreen
    s = panelReducer(s, { type: "setFullscreen", fullscreen: true });
    expect(panelReducer(s, { type: "escape" }).fullscreen).toBe(false);
    // toggle on open panel closes it
    let t = panelReducer(initialPanelState(), { type: "open", panel: "files" });
    t = panelReducer(t, { type: "toggle", panel: "files" });
    expect(openPanelIds(t)).toEqual([]);
    // resize clamps + remembers per panel; NaN ignored
    t = panelReducer(initialPanelState(), { type: "resize", panel: "files", width: 1e9, viewportWidth: 1366 });
    expect(t.widths.files).toBe(Math.floor(1366 * 0.45));
    t = panelReducer(t, { type: "resize", panel: "files", width: 50, viewportWidth: 1366 });
    expect(t.widths.files).toBe(240);
    t = panelReducer(t, { type: "resize", panel: "code", width: 400, viewportWidth: 1366 });
    expect(t.widths.code).toBe(400);
    expect(t.widths.files).toBe(240);
    const before = t;
    expect(panelReducer(t, { type: "resize", panel: "code", width: NaN, viewportWidth: 1366 })).toEqual(before);
    // phone resize max is viewport width
    const ph = panelReducer(t, { type: "resize", panel: "tips", width: 390, viewportWidth: 390, phone: true });
    expect(ph.widths.tips).toBe(390);
    // viewportResize re-clamps remembered widths (masking stored extremes)
    const clamped = panelReducer({ ...t, widths: { ...t.widths, tips: 700 } }, { type: "viewportResize", viewportWidth: 390, phone: true });
    expect(clamped.widths.tips).toBe(390);
    expect(clampPanelWidth(Infinity, 1366)).toBe(240);
  });

  test("1,000 random event sequences (up to 200 events) keep invariants and agree with reference model", () => {
    const seed = 0x72a11;
    const rng = mulberry32(seed);
    let seqFailures = 0;
    for (let run = 0; run < 1000; run++) {
      const vwBase = 300 + Math.floor(rng() * 3000);
      let state = initialPanelState();
      let model: Model = {
        pinned: null,
        unpinned: null,
        widths: { ...DEFAULT_PANEL_WIDTHS_72 },
        fullscreen: false,
      };
      const len = Math.floor(rng() * 200);
      for (let i = 0; i < len; i++) {
        const vw = rng() < 0.9 ? vwBase : 280 + Math.floor(rng() * 4800);
        const pickPanel = () => FLOAT_PANEL_IDS[Math.floor(rng() * FLOAT_PANEL_IDS.length)];
        const kind = Math.floor(rng() * 10);
        let ev: PanelEvent;
        if (kind === 0) ev = { type: "toggle", panel: pickPanel() };
        else if (kind === 1) ev = { type: "open", panel: pickPanel() };
        else if (kind === 2) ev = { type: "close" };
        else if (kind === 3) ev = { type: "pin", panel: rng() < 0.5 ? pickPanel() : undefined };
        else if (kind === 4) ev = { type: "unpin", panel: rng() < 0.5 ? pickPanel() : undefined };
        else if (kind === 5) ev = { type: "canvasClick" };
        else if (kind === 6) ev = { type: "escape" };
        else if (kind === 7) ev = { type: "resize", panel: pickPanel(), width: (rng() - 0.1) * 2000, viewportWidth: vw, phone: vw <= 760 };
        else if (kind === 8) ev = { type: "viewportResize", viewportWidth: vw, phone: vw <= 760 };
        else ev = { type: "setFullscreen", fullscreen: rng() < 0.7 };
        const prev = state;
        state = panelReducer(prev, ev);
        model = refStep(model, ev, vw);
        try {
          assertInvariants(state, vw);
          if (ev.type === "resize") {
            const phone = !!ev.phone;
            const max = Math.max(PANEL_MIN_WIDTH, panelMaxWidth(ev.viewportWidth, phone));
            const expected = Math.round(Math.max(PANEL_MIN_WIDTH, Math.min(max, Number.isFinite(ev.width) ? ev.width : PANEL_MIN_WIDTH)));
            expect(state.widths[ev.panel]).toBe(expected);
          }
          // canvas invariance is structural: solveShell does not accept panels
          const shellA = solveShell({ width: 1366, height: 768 }, DEFAULT_V7_PREFS);
          const shellB = solveShell({ width: 1366, height: 768 }, { ...DEFAULT_V7_PREFS, fullscreen: state.fullscreen });
          if (!state.fullscreen) {
            expect(shellA.canvasRect).toEqual(shellB.canvasRect);
            expect(shellA.canvasRect).toEqual(solveShell({ width: 1366, height: 768 }, DEFAULT_V7_PREFS).canvasRect);
          }
          expect(state.pinned).toBe(model.pinned);
          expect(state.unpinned).toBe(model.unpinned);
          expect(state.fullscreen).toBe(model.fullscreen);
          for (const id of FLOAT_PANEL_IDS) expect(state.widths[id]).toBeGreaterThanOrEqual(240);
          // openPanelIds always matches pinned/unpinned
          expect(openPanelIds(state).includes("tips")).toBe(isPanelOpen(state, "tips"));
        } catch (err) {
          seqFailures++;
          throw new Error(`seed=${seed} run=${run} step=${i} vw=${vw} ev=${JSON.stringify(ev)} state=${JSON.stringify(state)}: ${String(err)}`);
        }
      }
    }
    expect(seqFailures).toBe(0);
  });
});

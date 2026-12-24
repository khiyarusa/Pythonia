// Stage 72 (v7): floating panel state machine (docs/121 §2).
// Pure reducer: no DOM/Date/random reads. The canvas rect is never part of
// panel state, so panels can only overlay — they can never resize the canvas.

export type PanelId = "tips" | "files" | "code" | "console" | "problems" | "learn";
export const FLOAT_PANEL_IDS: PanelId[] = ["tips", "files", "code", "console", "problems", "learn"];
export const DEFAULT_PANEL_WIDTHS_72: Record<PanelId, number> = {
  tips: 340,
  files: 360,
  code: 380,
  console: 380,
  problems: 340,
  learn: 340,
};
export const PANEL_MIN_WIDTH = 240;

export interface PanelFocus {
  kind: "panel" | "rail" | "canvas";
  panel?: PanelId;
}

export interface PanelState {
  pinned: PanelId | null;
  unpinned: PanelId | null;
  widths: Record<PanelId, number>;
  fullscreen: boolean;
  focus: PanelFocus;
  lastClosed: PanelId | null;
}

export type PanelEvent =
  | { type: "toggle"; panel: PanelId }
  | { type: "open"; panel: PanelId }
  | { type: "close" }
  | { type: "pin"; panel?: PanelId }
  | { type: "unpin"; panel?: PanelId }
  | { type: "canvasClick" }
  | { type: "escape" }
  | { type: "resize"; panel: PanelId; width: number; viewportWidth: number; phone?: boolean }
  | { type: "viewportResize"; viewportWidth: number; phone?: boolean }
  | { type: "setFullscreen"; fullscreen: boolean };

// Contract: panelMaxWidth(viewportWidth, phone)
// requires: viewportWidth finite (non-finite -> 0 behaviour is rejected by clamp)
// ensures:  phone -> viewportWidth; desktop -> floor(45% of viewportWidth).
export function panelMaxWidth(viewportWidth: number, phone = false): number {
  const vw = typeof viewportWidth === "number" && Number.isFinite(viewportWidth) ? Math.max(0, viewportWidth) : 0;
  if (phone) return vw;
  return Math.floor(vw * 0.45);
}

// Contract: clampPanelWidth(width, viewportWidth, phone)
// requires: nothing — NaN/negative/absurd width degrades to the minimum.
// ensures:  result in [PANEL_MIN_WIDTH, max(PANEL_MIN_WIDTH, panelMaxWidth)];
//           finite viewport width yields finite clamped result.
export function clampPanelWidth(width: number, viewportWidth: number, phone = false): number {
  const max = Math.max(PANEL_MIN_WIDTH, panelMaxWidth(viewportWidth, phone));
  const w = typeof width === "number" && Number.isFinite(width) ? width : PANEL_MIN_WIDTH;
  return Math.round(Math.max(PANEL_MIN_WIDTH, Math.min(max, w)));
}

export function initialPanelState(prefs?: { panelWidths?: Partial<Record<PanelId, number>>; fullscreen?: boolean }): PanelState {
  const widths = { ...DEFAULT_PANEL_WIDTHS_72 };
  if (prefs?.panelWidths) {
    for (const id of FLOAT_PANEL_IDS) {
      const w = prefs.panelWidths[id];
      if (typeof w === "number" && Number.isFinite(w)) widths[id] = Math.round(Math.max(PANEL_MIN_WIDTH, Math.min(720, w)));
    }
  }
  return {
    pinned: null,
    unpinned: null,
    widths,
    fullscreen: !!prefs?.fullscreen,
    focus: { kind: "canvas" },
    lastClosed: null,
  };
}

function railFocus(panel: PanelId | null): PanelFocus {
  return panel ? { kind: "rail", panel } : { kind: "canvas" };
}

function closePanelById(state: PanelState, panel: PanelId): PanelState {
  let { pinned, unpinned } = state;
  if (unpinned === panel) unpinned = null;
  if (pinned === panel) pinned = null;
  // If an unpinned panel stays open, focus must remain inside it; otherwise
  // return focus to the closed panel's rail icon (never body).
  const focus: PanelFocus = unpinned ? { kind: "panel", panel: unpinned } : railFocus(panel);
  return { ...state, pinned, unpinned, lastClosed: panel, focus };
}

function openAsUnpinned(state: PanelState, panel: PanelId): PanelState {
  if (state.pinned === panel) {
    // Opening an already pinned panel focuses it; never duplicates the panel.
    return { ...state, focus: { kind: "panel", panel } };
  }
  return { ...state, unpinned: panel, focus: { kind: "panel", panel } };
}

// Contract: panelReducer(state, event)
// invariant: at most one pinned and at most one unpinned panel open;
//            pinned !== unpinned (a panel is never open twice);
//            canvas rect cannot change (not in state);
//            focus is inside the open unpinned panel, or on a rail icon, or
//            canvas — never an empty/invalid target; no event yields body focus.
// toggle(p)   ensures: if p was open -> p closed; else p opens as unpinned
//             (replacing any other unpinned; a pinned panel may stay paired).
// escape      ensures: closes unpinned first; second escape closes pinned;
//             third exits fullscreen; with nothing open/fullscreen no-op.
// canvasClick ensures: closes unpinned; pinned survives; focus goes to rail.
// resize      requires: finite width; ensures: clamped to
//             [240, max(240, panelMaxW)] and remembered per panel.
export function panelReducer(state: PanelState, event: PanelEvent): PanelState {
  switch (event.type) {
    case "open": {
      if (!FLOAT_PANEL_IDS.includes(event.panel)) return state;
      if (state.pinned === event.panel) {
        const focus: PanelFocus = state.unpinned ? { kind: "panel", panel: state.unpinned } : { kind: "panel", panel: event.panel };
        return { ...state, focus };
      }
      if (state.unpinned === event.panel) return { ...state, focus: { kind: "panel", panel: event.panel } };
      return openAsUnpinned(state, event.panel);
    }
    case "toggle": {
      if (!FLOAT_PANEL_IDS.includes(event.panel)) return state;
      if (state.unpinned === event.panel) return closePanelById(state, event.panel);
      if (state.pinned === event.panel) {
        // Toggling a pinned panel closes it; an existing unpinned panel stays.
        return closePanelById(state, event.panel);
      }
      return openAsUnpinned(state, event.panel);
    }
    case "close": {
      if (state.unpinned) return closePanelById(state, state.unpinned);
      if (state.pinned) return closePanelById(state, state.pinned);
      return state;
    }
    case "canvasClick": {
      if (state.unpinned) {
        const closed = state.unpinned;
        return { ...state, unpinned: null, lastClosed: closed, focus: railFocus(closed) };
      }
      return state;
    }
    case "escape": {
      if (state.unpinned) return closePanelById(state, state.unpinned);
      if (state.pinned) return closePanelById(state, state.pinned);
      if (state.fullscreen) return { ...state, fullscreen: false, focus: railFocus(state.lastClosed) };
      return state;
    }
    case "pin": {
      const target = event.panel ?? state.unpinned;
      if (!target || !FLOAT_PANEL_IDS.includes(target)) return state;
      if (state.unpinned === target) {
        return { ...state, pinned: target, unpinned: null, focus: { kind: "panel", panel: target } };
      }
      if (state.pinned === target) {
        const focus: PanelFocus = state.unpinned ? { kind: "panel", panel: state.unpinned } : { kind: "panel", panel: target };
        return { ...state, focus };
      }
      // Pinning a panel that is not open opens it pinned (replacing old pinned).
      const unpinned = state.unpinned === target ? null : state.unpinned;
      const focus: PanelFocus = unpinned ? { kind: "panel", panel: unpinned } : { kind: "panel", panel: target };
      return { ...state, pinned: target, unpinned, focus };
    }
    case "unpin": {
      const target = event.panel ?? state.pinned;
      if (!target || state.pinned !== target) return state;
      if (!state.unpinned) {
        return { ...state, pinned: null, unpinned: target, focus: { kind: "panel", panel: target } };
      }
      if (state.unpinned === target) {
        return { ...state, pinned: null, focus: { kind: "panel", panel: target } };
      }
      // An unpinned panel is already open; dropping pin leaves that one open.
      return { ...state, pinned: null, lastClosed: target, focus: { kind: "panel", panel: state.unpinned } };
    }
    case "resize": {
      if (!FLOAT_PANEL_IDS.includes(event.panel)) return state;
      if (typeof event.width !== "number" || !Number.isFinite(event.width)) return state;
      const w = clampPanelWidth(event.width, event.viewportWidth, !!event.phone);
      return { ...state, widths: { ...state.widths, [event.panel]: w } };
    }
    case "viewportResize": {
      const widths = { ...state.widths };
      for (const id of FLOAT_PANEL_IDS) widths[id] = clampPanelWidth(widths[id], event.viewportWidth, !!event.phone);
      return { ...state, widths };
    }
    case "setFullscreen":
      return { ...state, fullscreen: !!event.fullscreen };
    default:
      return state;
  }
}

export function openPanelIds(state: PanelState): PanelId[] {
  const ids: PanelId[] = [];
  if (state.pinned) ids.push(state.pinned);
  if (state.unpinned && state.unpinned !== state.pinned) ids.push(state.unpinned);
  return ids;
}

export function isPanelOpen(state: PanelState, id: PanelId): boolean {
  return state.pinned === id || state.unpinned === id;
}

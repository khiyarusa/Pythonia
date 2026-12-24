// Stage 40: canvas-first layout math shared by the shell and tests.
// Stage 70 (v7): honest canvas metrics — measured on the Blockly surface and
// clipped to the viewport, with occluder union math (docs/120 §4, docs/121 §1).
export const CANVAS_MIN_SHARE = 0.75;
export const CANVAS_ABSOLUTE_MIN_SHARE = 0.60;
/** v7 hard gate from docs/120 §4 (Blockly surface, panels closed). */
export const V7_CANVAS_MIN_SHARE = 0.85;

export interface Rect { width: number; height: number; }
export interface PositionedRect { x: number; y: number; width: number; height: number; }
export interface RectInput { x?: number; y?: number; width: number; height: number; }

// Contract: rectUnionArea(rects)
// requires: every rect has finite x/y/width/height; width/height >= 0
//           (negative or NaN inputs are clamped to 0, never propagated).
// ensures:  result >= max single area; result <= sum of areas;
//           result = sum when rects are pairwise disjoint;
//           adding a rect never decreases the result;
//           result is invariant under rect order and under splitting a rect
//           into two halves along either axis (within float epsilon).
function finiteOr(v: unknown, fallback = 0): number {
  return typeof v === "number" && Number.isFinite(v) ? v : fallback;
}

function normalizeBox(r: RectInput): PositionedRect {
  const width = Math.max(0, finiteOr(r?.width));
  const height = Math.max(0, finiteOr(r?.height));
  return { x: finiteOr(r?.x), y: finiteOr(r?.y), width, height };
}

/** Area of the union of axis-aligned rects via sweep over x edges. */
export function rectUnionArea(rects: RectInput[]): number {
  if (!Array.isArray(rects) || rects.length === 0) return 0;
  const boxes = rects.map(normalizeBox).filter((r) => r.width > 0 && r.height > 0);
  if (boxes.length === 0) return 0;
  const xs = [...new Set(boxes.flatMap((r) => [r.x, r.x + r.width]))].sort((a, b) => a - b);
  let area = 0;
  for (let i = 0; i + 1 < xs.length; i++) {
    const x0 = xs[i];
    const x1 = xs[i + 1];
    const dx = x1 - x0;
    if (!(dx > 0)) continue;
    const intervals: Array<[number, number]> = [];
    for (const r of boxes) {
      if (r.x <= x0 && r.x + r.width >= x1) {
        const y0 = r.y;
        const y1 = r.y + r.height;
        if (y1 > y0) intervals.push([y0, y1]);
      }
    }
    if (!intervals.length) continue;
    intervals.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    let covered = 0;
    let [cy0, cy1] = intervals[0];
    for (let j = 1; j < intervals.length; j++) {
      const [ny0, ny1] = intervals[j];
      if (ny0 <= cy1) cy1 = Math.max(cy1, ny1);
      else {
        covered += cy1 - cy0;
        cy0 = ny0;
        cy1 = ny1;
      }
    }
    covered += cy1 - cy0;
    area += dx * covered;
  }
  return area;
}

function viewportArea(viewport: RectInput): number {
  const w = finiteOr(viewport?.width);
  const h = finiteOr(viewport?.height);
  return w > 0 && h > 0 ? w * h : 0;
}

/** Intersection of a rect (optionally positioned, origin default 0,0) with viewport. */
function clippedBox(r: RectInput, viewport: RectInput): PositionedRect {
  const b = normalizeBox(r);
  const vw = Math.max(0, finiteOr(viewport?.width));
  const vh = Math.max(0, finiteOr(viewport?.height));
  const x0 = Math.max(0, b.x);
  const y0 = Math.max(0, b.y);
  const x1 = Math.min(vw, b.x + b.width);
  const y1 = Math.min(vh, b.y + b.height);
  return { x: x0, y: y0, width: Math.max(0, x1 - x0), height: Math.max(0, y1 - y0) };
}

// Contract: canvasShare(canvas, viewport)
// requires: viewport area > 0 (else return 0, documented).
// ensures:  0 <= result <= 1; measured as area(canvasRect ∩ viewport) / viewport.
export function canvasShare(canvas: RectInput, viewport: RectInput): number {
  const vpArea = viewportArea(viewport);
  if (vpArea <= 0) return 0;
  const clipped = clippedBox(canvas, viewport);
  const share = (clipped.width * clipped.height) / vpArea;
  return Math.min(1, Math.max(0, share));
}

// Contract: usableShare(canvas, occluders, viewport)
// requires: viewport area > 0 (else return 0).
// ensures:  0 <= result <= canvasShare;
//           result = canvasShare when occluders is empty or disjoint;
//           shrinking an occluder never decreases usableShare;
//           occluder coverage uses union area (overlaps never double-count).
export function usableShare(canvas: RectInput, occluders: RectInput[], viewport: RectInput): number {
  const vpArea = viewportArea(viewport);
  if (vpArea <= 0) return 0;
  const clipped = clippedBox(canvas, viewport);
  const canvasArea = clipped.width * clipped.height;
  if (canvasArea <= 0) return 0;
  const clippedOccluders = (Array.isArray(occluders) ? occluders : [])
    .map((o) => {
      const b = normalizeBox(o);
      const x0 = Math.max(clipped.x, b.x);
      const y0 = Math.max(clipped.y, b.y);
      const x1 = Math.min(clipped.x + clipped.width, b.x + b.width);
      const y1 = Math.min(clipped.y + clipped.height, b.y + b.height);
      return { x: x0, y: y0, width: Math.max(0, x1 - x0), height: Math.max(0, y1 - y0) };
    })
    .filter((o) => o.width > 0 && o.height > 0);
  const covered = Math.min(canvasArea, rectUnionArea(clippedOccluders));
  const usable = canvasArea - covered;
  const share = usable / vpArea;
  const cap = canvasShare(canvas, viewport);
  return Math.min(cap, Math.max(0, share));
}

/**
 * Legacy v4–v6 metric: area of a container rect divided by viewport.
 * Kept only as a labelled audit number; never a v7 gate (docs/120 §2).
 */
export function legacyContainerShare(container: { width: number; height: number }, viewport: { width: number; height: number }): number {
  const vpArea = viewportArea(viewport);
  if (vpArea <= 0) return 0;
  const w = Math.max(0, finiteOr(container?.width));
  const h = Math.max(0, finiteOr(container?.height));
  return Math.min(1, (w * h) / vpArea);
}

/** Drawer max width so the canvas always keeps at least 60% of viewport width. */
export function maxDrawerWidth(viewportWidth: number, preferred = 420): number {
  const limit = Math.floor(viewportWidth * (1 - CANVAS_ABSOLUTE_MIN_SHARE));
  return Math.max(220, Math.min(preferred, Math.max(0, limit)));
}

export function clampDrawerWidth(saved: unknown, viewportWidth: number): number {
  const n = typeof saved === "number" && Number.isFinite(saved) ? saved : 420;
  return Math.round(Math.max(240, maxDrawerWidth(viewportWidth, n)));
}

export interface ShellPrefs {
  drawerWidth: number;
  drawer: "files" | "code" | "console" | null;
  fullscreen: boolean;
}

export const DEFAULT_SHELL_PREFS: ShellPrefs = { drawerWidth: 420, drawer: null, fullscreen: false };

export function parseShellPrefs(raw: string | null | undefined): ShellPrefs {
  if (!raw) return { ...DEFAULT_SHELL_PREFS };
  try {
    const obj = JSON.parse(raw);
    const drawer = obj?.drawer === "files" || obj?.drawer === "code" || obj?.drawer === "console" ? obj.drawer : null;
    const drawerWidth = typeof obj?.drawerWidth === "number" && Number.isFinite(obj.drawerWidth) ? Math.max(240, Math.min(720, obj.drawerWidth)) : 420;
    return { drawerWidth, drawer, fullscreen: !!obj?.fullscreen };
  } catch {
    return { ...DEFAULT_SHELL_PREFS };
  }
}

export function serializeShellPrefs(prefs: ShellPrefs): string {
  return JSON.stringify({ drawerWidth: Math.round(prefs.drawerWidth), drawer: prefs.drawer, fullscreen: !!prefs.fullscreen });
}

/** Side of the screen a floating drawer docks to; RTL mirrors left/right. */
export function drawerDock(side: "start" | "end", dir: "ltr" | "rtl"): "left" | "right" {
  if (side === "start") return dir === "rtl" ? "right" : "left";
  return dir === "rtl" ? "left" : "right";
}

/* ===================== Stage 71 (v7): shell solver + prefs ===================== */

export type RailPanelId = "tips" | "files" | "code" | "console" | "problems" | "learn" | "settings";
export const RAIL_PANEL_IDS: RailPanelId[] = ["tips", "files", "code", "console", "problems", "learn", "settings"];
export const V7_TOPBAR_H = 44;
export const V7_RAIL_W = 52;
export const V7_PHONE_BOTTOM_H = 56;
export const V7_PHONE_BREAKPOINT = 760;

export interface V7Preferences {
  version: 7;
  panelWidths: Record<RailPanelId, number>;
  openPanel: RailPanelId | null;
  fullscreen: boolean;
  language?: "en" | "fa" | "es";
  theme?: "light" | "dark";
  motion?: "full" | "reduced";
}

export const DEFAULT_PANEL_WIDTHS: Record<RailPanelId, number> = {
  tips: 340,
  files: 360,
  code: 380,
  console: 380,
  problems: 340,
  learn: 340,
  settings: 340,
};

export const DEFAULT_V7_PREFS: V7Preferences = {
  version: 7,
  panelWidths: { ...DEFAULT_PANEL_WIDTHS },
  openPanel: null,
  fullscreen: false,
};

// Contract: migratePrefs(raw)
// requires: nothing — raw may be null, corrupt JSON, wrong types, future
//           version numbers, absurd sizes (1e9, negative, NaN), nested junk.
// ensures:  always returns a valid v7 prefs object; never throws;
//           valid v6 values are preserved where they still mean something
//           (drawerWidth -> panelWidths clamped [240, 720], fullscreen kept,
//           language/theme/motion untouched when valid);
//           unknown fields are dropped, not carried;
//           migratePrefs(migratePrefs(x)) deep-equals migratePrefs(x);
//           future-version objects degrade unknown parts to defaults.
export function migratePrefs(raw: unknown): V7Preferences {
  let obj: any = raw;
  if (typeof raw === "string") {
    if (!raw.trim()) obj = null;
    else {
      try {
        obj = JSON.parse(raw);
      } catch {
        obj = null;
      }
    }
  }
  const src = obj && typeof obj === "object" && !Array.isArray(obj) ? obj : null;
  const clampPanel = (v: unknown, fallback: number): number => {
    if (typeof v !== "number" || !Number.isFinite(v)) return fallback;
    return Math.round(Math.max(240, Math.min(720, v)));
  };
  const panelWidths = { ...DEFAULT_PANEL_WIDTHS };
  const isV7 = src?.version === 7;
  if (src) {
    if (isV7 && src.panelWidths && typeof src.panelWidths === "object" && !Array.isArray(src.panelWidths)) {
      for (const id of RAIL_PANEL_IDS) panelWidths[id] = clampPanel(src.panelWidths[id], DEFAULT_PANEL_WIDTHS[id]);
    } else if (typeof src.drawerWidth === "number" && Number.isFinite(src.drawerWidth)) {
      const w = clampPanel(src.drawerWidth, 360);
      panelWidths.files = w;
      panelWidths.code = w;
      panelWidths.console = w;
    }
  }
  const validPanel = (v: unknown): RailPanelId | null =>
    typeof v === "string" && (RAIL_PANEL_IDS as string[]).includes(v) ? (v as RailPanelId) : null;
  let openPanel: RailPanelId | null = null;
  if (src) {
    if (isV7) openPanel = validPanel(src.openPanel);
    else if (src.drawer === "files" || src.drawer === "code" || src.drawer === "console") openPanel = src.drawer;
  }
  const out: V7Preferences = {
    version: 7,
    panelWidths,
    openPanel,
    fullscreen: src?.fullscreen === true,
  };
  if (src?.language === "en" || src?.language === "fa" || src?.language === "es") out.language = src.language;
  if (src?.theme === "light" || src?.theme === "dark") out.theme = src.theme;
  if (src?.motion === "full" || src?.motion === "reduced") out.motion = src.motion;
  return out;
}

export function serializeV7Prefs(prefs: V7Preferences): string {
  const clean = migratePrefs(prefs);
  return JSON.stringify(clean);
}

export interface ShellSolution {
  topBarH: number;
  railW: number;
  bottomNavH: number;
  canvasRect: PositionedRect;
  panelMaxW: number;
  phone: boolean;
  fullscreen: boolean;
  gate: { required: number; actual: number; met: boolean; reason?: string };
}

function canvasGateRequirement(viewportWidth: number, viewportHeight: number, phone: boolean, fullscreen: boolean): number {
  if (fullscreen) return 0.97;
  if (phone) return 0.82;
  if (viewportWidth >= 1800 && viewportHeight >= 1000) return 0.87;
  if (viewportWidth <= 1100 || viewportHeight <= 680) return 0.82;
  return 0.85;
}

// Contract: solveShell(viewport, prefs)
// requires: viewport width/height finite and > 0; prefs migrated (raw is
//           tolerated via migratePrefs but callers should pass V7Preferences).
// ensures:  topBarH <= 48 desktop and <= 48 + safe-area on phone;
//           railW <= 56 desktop (52), 0 on phone (bottom bar instead);
//           canvasRect inside viewport;
//           panelMaxW <= 45% of viewport width on desktop, <= 100% on phone;
//           same inputs -> same outputs (pure, no Date/random/DOM reads);
//           gate reports required/actual and a reason instead of lying when
//           a tiny window cannot meet the docs/120 §4 canvas gate.
export function solveShell(viewport: { width: number; height: number }, prefs: V7Preferences | unknown): ShellSolution {
  const vw = Math.max(0, finiteOr(viewport?.width));
  const vh = Math.max(0, finiteOr(viewport?.height));
  const p = migratePrefs(prefs);
  const phone = vw > 0 && vw <= V7_PHONE_BREAKPOINT;
  const fullscreen = p.fullscreen === true;
  const topBarH = fullscreen ? 0 : Math.min(V7_TOPBAR_H, 48);
  const railW = fullscreen || phone ? 0 : Math.min(V7_RAIL_W, 56);
  const bottomNavH = fullscreen || !phone ? 0 : V7_PHONE_BOTTOM_H;
  const x = 0;
  const y = Math.min(vh, topBarH);
  const width = Math.max(0, vw - railW);
  const height = Math.max(0, vh - Math.min(vh, topBarH + bottomNavH));
  const canvasRect: PositionedRect = { x, y, width, height };
  const panelMaxW = phone ? vw : Math.floor(vw * 0.45);
  const actual = canvasShare(canvasRect, { width: vw, height: vh });
  const required = canvasGateRequirement(vw, vh, phone, fullscreen);
  const met = actual + 1e-9 >= required;
  const gate: ShellSolution["gate"] = { required, actual, met };
  if (!met) {
    if (vw <= 0 || vh <= 0) gate.reason = "viewport has no area";
    else if (vh < 260) gate.reason = `viewport height ${vh}px cannot fit top bar (${topBarH}) + bottom nav (${bottomNavH}) + canvas`;
    else gate.reason = `canvasShare ${actual.toFixed(3)} < required ${required} for ${Math.round(vw)}x${Math.round(vh)}`;
  }
  return { topBarH, railW, bottomNavH, canvasRect, panelMaxW, phone, fullscreen, gate };
}

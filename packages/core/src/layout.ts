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

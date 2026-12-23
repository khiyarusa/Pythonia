// Stage 40: canvas-first layout math shared by the shell and tests.
export const CANVAS_MIN_SHARE = 0.75;
export const CANVAS_ABSOLUTE_MIN_SHARE = 0.60;

export interface Rect { width: number; height: number; }

export function canvasShare(canvas: Rect, viewport: Rect): number {
  if (viewport.width <= 0 || viewport.height <= 0) return 0;
  const area = Math.max(0, canvas.width) * Math.max(0, canvas.height);
  return area / (viewport.width * viewport.height);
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

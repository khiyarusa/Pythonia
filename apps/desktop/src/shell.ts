import {
  clampDrawerWidth,
  parseShellPrefs,
  serializeShellPrefs,
  type ShellPrefs,
} from "../../../packages/core/src/layout";

export const SHELL_PREFS_KEY = "pythonia.shell.v4";

export function loadShellPrefs(viewportWidth = 1440): ShellPrefs {
  let raw: string | null = null;
  try { raw = localStorage.getItem(SHELL_PREFS_KEY); } catch { /* ignore */ }
  const prefs = parseShellPrefs(raw);
  return { ...prefs, drawerWidth: clampDrawerWidth(prefs.drawerWidth, viewportWidth) };
}

export function saveShellPrefs(prefs: ShellPrefs): void {
  try { localStorage.setItem(SHELL_PREFS_KEY, serializeShellPrefs(prefs)); } catch { /* ignore */ }
}

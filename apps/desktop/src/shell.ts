import {
  clampDrawerWidth,
  migratePrefs,
  serializeV7Prefs,
  type ShellPrefs,
} from "../../../packages/core/src/layout";

export const SHELL_PREFS_KEY = "pythonia.shell.v4";

// Stage 71: v6->v7 prefs migration lives in layout.ts (migratePrefs); this
// adapter keeps the shell's existing drawer shape while storing v7 JSON.
export function loadShellPrefs(viewportWidth = 1440): ShellPrefs {
  let raw: string | null = null;
  try { raw = localStorage.getItem(SHELL_PREFS_KEY); } catch { /* ignore */ }
  const v7 = migratePrefs(raw);
  const drawer = v7.openPanel === "files" || v7.openPanel === "code" || v7.openPanel === "console" ? v7.openPanel : null;
  return { drawerWidth: clampDrawerWidth(v7.panelWidths.files, viewportWidth), drawer, fullscreen: v7.fullscreen };
}

export function saveShellPrefs(prefs: ShellPrefs): void {
  try {
    let existingRaw: string | null = null;
    try { existingRaw = localStorage.getItem(SHELL_PREFS_KEY); } catch { /* ignore */ }
    const existing = migratePrefs(existingRaw);
    const width = Math.round(prefs.drawerWidth);
    const next = migratePrefs({
      ...existing,
      version: 7,
      panelWidths: { ...existing.panelWidths, files: width, code: width, console: width },
      openPanel: prefs.drawer,
      fullscreen: !!prefs.fullscreen,
    });
    localStorage.setItem(SHELL_PREFS_KEY, serializeV7Prefs(next));
  } catch { /* ignore */ }
}

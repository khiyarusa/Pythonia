// Small runtime environment helpers shared by the UI. Kept dependency-free so
// they work in the browser, Tauri desktop and Android WebView alike.

export function isTauriApp(): boolean {
  try {
    return typeof window !== "undefined" && typeof (window as any).__TAURI_INTERNALS__ !== "undefined";
  } catch {
    return false;
  }
}

/** True inside the Android build (WebView UA) or when forced for tests/flows. */
export function isAndroidApp(): boolean {
  try {
    if (typeof window === "undefined") return false;
    const qp = new URLSearchParams(window.location.search).get("platform");
    if (qp === "android") return true;
    if (qp === "web") return false;
    return /Android/i.test(navigator.userAgent ?? "");
  } catch {
    return false;
  }
}

/** Narrow viewport heuristic used for canvas zoom defaults (CSS handles layout). */
export function isNarrowViewport(): boolean {
  try {
    return typeof window !== "undefined" && window.innerWidth <= 820;
  } catch {
    return false;
  }
}

import { isTauriApp } from "./platform";
import { saveExportNative, type SaveErrorCode } from "./native";

export function triggerDownload(filename: string, data: string | Uint8Array, mime: string): void {
  try {
    const blob = new Blob([data as BlobPart], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.style.display = "none";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => {
      try { URL.revokeObjectURL(url); } catch { /* ignore */ }
    }, 1000);
  } catch {
    /* download unavailable (e.g. some sandboxes) */
  }
}

export type SaveOutcome =
  | { mode: "native"; path: string; location: string }
  | { mode: "download"; filename: string }
  | { mode: "error"; error: SaveErrorCode };

/** Saves an export on Tauri (desktop + Android) via the Rust native command;
 *  on plain web it uses a normal browser download. Returns a typed outcome so
 *  the UI can show a localized success or failure (never silently lose work). */
export async function saveExportFile(filename: string, data: string | Uint8Array, mime: string): Promise<SaveOutcome> {
  const bytes = typeof data === "string" ? new TextEncoder().encode(data) : data;
  if (isTauriApp()) {
    const res = await saveExportNative(filename, bytes);
    if (res.ok) return { mode: "native", path: res.path, location: res.location };
    return { mode: "error", error: res.error };
  }
  triggerDownload(filename, bytes, mime);
  return { mode: "download", filename };
}

/** Copies text with a legacy fallback for WebViews without the async clipboard API. */
export async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch { /* fall through to execCommand */ }
  try {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand && document.execCommand("copy");
    document.body.removeChild(ta);
    return !!ok;
  } catch {
    return false;
  }
}

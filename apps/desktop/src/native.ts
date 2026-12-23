// Typed, versioned bridge to the Rust/Tauri native commands. Every call is
// defensive: if the bridge is missing (web / headless tests) or returns an
// error, callers get a friendly code and fall back instead of crashing.

import { isTauriApp } from "./platform";

export const NATIVE_API_VERSION = 1;

export type SaveLocation = "downloads" | "documents" | "app_storage" | "none";

export type SaveErrorCode =
  | "bad_data"
  | "file_too_large"
  | "cannot_create_folder"
  | "cannot_write_file"
  | "cannot_save_file"
  | "not_available"
  | "bridge_error";

export type SaveResult =
  | { ok: true; path: string; location: Exclude<SaveLocation, "none"> }
  | { ok: false; error: SaveErrorCode };

export interface CoreInfo {
  apiVersion: number;
  name: string;
  version: string;
  platform: string;
  core: string;
}

type InvokeFn = (cmd: string, args?: Record<string, unknown>) => Promise<unknown>;

function getInvoke(): InvokeFn | null {
  try {
    if (!isTauriApp()) return null;
    const w = window as any;
    const internals = w.__TAURI_INTERNALS__;
    if (internals && typeof internals.invoke === "function") {
      return (cmd, args) => internals.invoke(cmd, args ?? {});
    }
    const global = w.__TAURI__;
    if (global?.core && typeof global.core.invoke === "function") {
      return (cmd, args) => global.core.invoke(cmd, args ?? {});
    }
    return null;
  } catch {
    return null;
  }
}

export function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

export async function coreInfo(): Promise<CoreInfo | null> {
  const invoke = getInvoke();
  if (!invoke) return null;
  try {
    const raw = (await invoke("core_info")) as any;
    if (!raw || typeof raw !== "object" || typeof raw.apiVersion !== "number") return null;
    if (raw.apiVersion !== NATIVE_API_VERSION) return null;
    return {
      apiVersion: raw.apiVersion,
      name: String(raw.name ?? "Pythonia"),
      version: String(raw.version ?? ""),
      platform: String(raw.platform ?? ""),
      core: String(raw.core ?? "javascript+native-io"),
    };
  } catch {
    return null;
  }
}

export async function saveExportNative(name: string, bytes: Uint8Array): Promise<SaveResult> {
  const invoke = getInvoke();
  if (!invoke) return { ok: false, error: "not_available" };
  try {
    const raw = (await invoke("save_export_file", { name, dataBase64: bytesToBase64(bytes) })) as any;
    if (raw && raw.ok === true && typeof raw.path === "string" && raw.path) {
      const loc = raw.location === "downloads" || raw.location === "documents" || raw.location === "app_storage" ? raw.location : "app_storage";
      return { ok: true, path: raw.path, location: loc };
    }
    const code = typeof raw?.error === "string" ? raw.error : "cannot_save_file";
    return { ok: false, error: code as SaveErrorCode };
  } catch {
    return { ok: false, error: "bridge_error" };
  }
}

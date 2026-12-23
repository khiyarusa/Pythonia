import {
  cacheLibraryPacks,
  emptyPackState,
  LIBRARY_PACKS,
  parseOfflineCache,
  parsePackState,
  serializePackState,
  type OfflinePackCache,
  type ProjectPackState,
} from "../../../packages/core/src/library-packs";

export const PACK_STATE_KEY = "pythonia.librarypacks.v4";
export const PACK_CACHE_KEY = "pythonia.librarypackcache.v4";

function allStates(): Record<string, string> {
  try {
    const raw = localStorage.getItem(PACK_STATE_KEY);
    const obj = raw ? JSON.parse(raw) : {};
    return obj && typeof obj === "object" && !Array.isArray(obj) ? obj : {};
  } catch { return {}; }
}

export function loadProjectPackState(projectId: string): ProjectPackState {
  const all = allStates();
  return parsePackState(typeof all[projectId] === "string" ? all[projectId] : null);
}

export function saveProjectPackState(projectId: string, state: ProjectPackState): void {
  try {
    const all = allStates();
    all[projectId] = serializePackState(state);
    localStorage.setItem(PACK_STATE_KEY, JSON.stringify(all));
  } catch { /* ignore */ }
}

export function loadOfflinePackCache(): OfflinePackCache | null {
  try { return parseOfflineCache(localStorage.getItem(PACK_CACHE_KEY)); } catch { return null; }
}

export function ensureOfflinePackCache(): OfflinePackCache {
  const existing = loadOfflinePackCache();
  if (existing) return existing;
  const cache = cacheLibraryPacks(LIBRARY_PACKS);
  try { localStorage.setItem(PACK_CACHE_KEY, JSON.stringify(cache)); } catch { /* ignore */ }
  return cache;
}

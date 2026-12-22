// Local persistence for Stage 28 marketplace prefs & offline cache.
import {
  buildMarketplaceCache,
  parseInstalledPacks,
  parseMarketplaceCache,
  parsePackRatings,
  parseUpdateChannel,
  serializeMarketplaceCache,
  type SignedPack,
  type UpdateChannel,
} from "../../../packages/core/src/marketplace";

const PREFS_KEY = "pythonia.marketplace.v1";
const CACHE_KEY = "pythonia.marketplace.cache.v1";

export interface MarketplacePrefs {
  channel: UpdateChannel;
  ratings: Record<string, number[]>;
  installed: Record<string, string>;
}

export function loadMarketplacePrefs(): MarketplacePrefs {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) return { channel: "stable", ratings: {}, installed: {} };
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return { channel: "stable", ratings: {}, installed: {} };
    return {
      channel: parseUpdateChannel((parsed as any).channel),
      ratings: parsePackRatings((parsed as any).ratings),
      installed: parseInstalledPacks((parsed as any).installed),
    };
  } catch {
    return { channel: "stable", ratings: {}, installed: {} };
  }
}

export function saveMarketplacePrefs(prefs: MarketplacePrefs): void {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch { /* storage unavailable */ }
}

export function loadMarketplaceCachePacks(): SignedPack[] {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return [];
    const parsed = parseMarketplaceCache(raw);
    if (!parsed.ok) return [];
    return parsed.cache.packs;
  } catch {
    return [];
  }
}

export function saveMarketplaceCachePacks(packs: SignedPack[]): boolean {
  try {
    const cache = buildMarketplaceCache(packs);
    localStorage.setItem(CACHE_KEY, serializeMarketplaceCache(cache));
    return true;
  } catch {
    return false;
  }
}

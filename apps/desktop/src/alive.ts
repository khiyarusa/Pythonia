import {
  chooseQuality,
  qualityDataAttributes,
  qualityProfile,
  type QualityLevel,
  type QualityProfile,
  type QualitySignals,
} from "../../../packages/core/src/alive";

export const LOW_POWER_KEY = "pythonia.lowPower";

export function isLowPowerEnabled(): boolean {
  try {
    if (typeof location !== "undefined" && new URLSearchParams(location.search).get("lowpower") === "1") return true;
    return localStorage.getItem(LOW_POWER_KEY) === "1";
  } catch { return false; }
}

export function setLowPowerEnabled(on: boolean): void {
  try { localStorage.setItem(LOW_POWER_KEY, on ? "1" : "0"); } catch { /* ignore */ }
}

export function detectDeviceSignals(reducedMotion: boolean): QualitySignals {
  const nav = typeof navigator !== "undefined" ? (navigator as any) : {};
  const broadcast = nav.connection?.saveData === true;
  return {
    reducedMotion,
    lowPower: isLowPowerEnabled(),
    cores: typeof nav.hardwareConcurrency === "number" ? nav.hardwareConcurrency : 8,
    deviceMemoryGb: typeof nav.deviceMemory === "number" ? nav.deviceMemory : 8,
    saveData: broadcast,
  };
}

export function currentQuality(signals?: Partial<QualitySignals>): QualityLevel {
  const reduced = typeof document !== "undefined" && document.documentElement.dataset.motion === "reduced";
  const base = detectDeviceSignals(reduced);
  return chooseQuality({ ...base, ...signals });
}

export function applyAdaptiveQuality(signals?: Partial<QualitySignals>): { level: QualityLevel; profile: QualityProfile } {
  const reduced = typeof document !== "undefined" && document.documentElement.dataset.motion === "reduced";
  const level = currentQuality(signals);
  const profile = qualityProfile(level);
  try {
    if (typeof document !== "undefined") {
      const attrs = qualityDataAttributes(level, reduced);
      for (const [k, v] of Object.entries(attrs)) document.documentElement.dataset[k] = v;
    }
  } catch { /* ignore */ }
  return { level, profile };
}

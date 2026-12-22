// Tiny synthesized sound design (no audio files), mutable from Settings/topbar.
// Uses Web Audio only after a user gesture and silently no-ops where unavailable.

export type SoundKind = "add" | "snap" | "delete" | "success" | "error";

const STORAGE_KEY = "pythonia.sound";

function readPreference(): boolean {
  try {
    const v = localStorage.getItem(STORAGE_KEY);
    if (v === "off" || v === "0" || v === "false") return false;
  } catch { /* storage unavailable */ }
  return true;
}

let enabled = readPreference();
let ctx: any = null;
const log: Array<{ kind: SoundKind; at: number }> = [];

export function isSoundEnabled(): boolean {
  return enabled;
}

export function setSoundEnabled(on: boolean): void {
  enabled = !!on;
  try {
    localStorage.setItem(STORAGE_KEY, enabled ? "on" : "off");
  } catch { /* ignore */ }
}

function getContext(): any {
  if (typeof window === "undefined") return null;
  try {
    if (!ctx) {
      const AC = (window as any).AudioContext || (window as any).webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === "suspended" && typeof ctx.resume === "function") {
      ctx.resume().catch(() => {});
    }
    return ctx;
  } catch {
    return null;
  }
}

function tone(
  audio: any,
  freq: number,
  startAt: number,
  duration: number,
  type: OscillatorType = "sine",
  gain = 0.045,
  slideTo?: number,
): void {
  const osc = audio.createOscillator();
  const g = audio.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, startAt);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(40, slideTo), startAt + duration);
  g.gain.setValueAtTime(0.0001, startAt);
  g.gain.exponentialRampToValueAtTime(gain, startAt + Math.min(0.02, duration / 2));
  g.gain.exponentialRampToValueAtTime(0.0001, startAt + duration);
  osc.connect(g);
  g.connect(audio.destination);
  osc.start(startAt);
  osc.stop(startAt + duration + 0.03);
}

export function playSound(kind: SoundKind): boolean {
  if (!enabled) return false;
  log.push({ kind, at: Date.now() });
  if (log.length > 80) log.shift();
  const audio = getContext();
  if (!audio) return true;
  try {
    const t = audio.currentTime + 0.005;
    switch (kind) {
      case "add":
        tone(audio, 520, t, 0.09, "sine", 0.045, 780);
        tone(audio, 780, t + 0.05, 0.12, "sine", 0.035);
        break;
      case "snap":
        tone(audio, 880, t, 0.06, "triangle", 0.05, 1320);
        tone(audio, 1320, t + 0.055, 0.09, "sine", 0.032);
        break;
      case "delete":
        tone(audio, 340, t, 0.12, "sine", 0.035, 190);
        break;
      case "success":
        tone(audio, 523.25, t, 0.16, "sine", 0.045);
        tone(audio, 659.25, t + 0.09, 0.16, "sine", 0.045);
        tone(audio, 783.99, t + 0.18, 0.18, "sine", 0.045);
        tone(audio, 1046.5, t + 0.27, 0.28, "triangle", 0.042);
        break;
      case "error":
        tone(audio, 240, t, 0.14, "sine", 0.04, 200);
        tone(audio, 200, t + 0.13, 0.16, "sine", 0.035, 160);
        break;
    }
  } catch { /* audio blocked or unavailable */ }
  return true;
}

export function soundLog(): Array<{ kind: SoundKind; at: number }> {
  return log.map((e) => ({ ...e }));
}

export function clearSoundLog(): void {
  log.length = 0;
}

try {
  if (typeof window !== "undefined") {
    (window as any).__pythoniaSoundLog = soundLog;
    (window as any).__pythoniaClearSoundLog = clearSoundLog;
  }
} catch { /* ignore */ }

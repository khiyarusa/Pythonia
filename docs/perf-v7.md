# Pythonia v7 Performance Summary

Machine-readable evidence lives in `docs/perf/`:
`v7-stage70-audit.json` (locked baseline), `v7-shell-audit.json` (canvas +
FPS), `v7-text-layout-audit.json` (detector), `v7-panels-evidence.json`,
`v7-tips-evidence.json`, `v7-stage74-evidence.json`, `v7-voice-evidence.json`,
`v7-motion-evidence.json`, `v7-clarity-evidence.json`,
`v7-core-profile.json`, `v7-hardening-evidence.json`.

## Canvas (Blockly surface, panels closed)

| Viewport | Baseline canvas/usable (stage 70) | v7 final canvas/usable |
|---|---|---|
| 1920×1080 EN/FA | 0.673/0.604 · 0.663/0.597 | **0.933/0.899 · 0.933/0.900** |
| 1366×768 EN/FA | 0.545/0.457 · 0.531/0.449 | **0.907/0.838 · 0.907/0.840** |
| 1024×640 EN/FA | 0.445/0.339 · 0.381/0.285 | **0.884/0.790 · 0.884/0.789** |
| 390×844 EN/FA | 0.618/0.335 · 0.606/0.336 | **0.948/0.847 · 0.948/0.853** |

Top bar 44px, right rail 52px desktop / bottom pill phone, toolbox 52px /
40px, flyout-open usable at 1366×768 0.351 → 0.682 EN.

## Motion, bundle, core

- FPS panel-open block drag: 59.9 median / 60.0 avg normal; 59.9 / 51.9 at
  4× CPU throttle (gates ≥55 / ≥30).
- Entry JS gzip 90,731 → **82,655 B (−8.9%)**; CSS gzip 23,047 → 27,216 B
  (+18%, budget 27,400 B); lazy collab extra load 10,451 B gzip only for
  share/classroom links.
- Core 5000 statements: validate 1.5 ms, codegen 16–28 ms, parse 13–17 ms;
  5000 blocks/100 files ZIP 28–32 ms, RSS 80–84 MB. Large single-file pan
  FPS 27.5 remains an honest loss.

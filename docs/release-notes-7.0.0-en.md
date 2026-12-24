# Pythonia 7.0.0 — the canvas is the app

## What changed for the block canvas (measured before → after)

Measured on the real Blockly surface in headless Chrome, panels closed, EN/FA.
Stage 70 baseline → 7.0.0 final:

| Viewport | Lang | canvas share (before → after) | usable share (before → after) |
|---|---|---|---|
| 1920×1080 | EN | 0.673 → **0.933** | 0.604 → **0.899** |
| 1920×1080 | FA | 0.663 → **0.933** | 0.597 → **0.900** |
| 1366×768 | EN | 0.545 → **0.907** | 0.457 → **0.838** |
| 1366×768 | FA | 0.531 → **0.907** | 0.449 → **0.840** |
| 1024×640 | EN | 0.445 → **0.884** | 0.339 → **0.790** |
| 1024×640 | FA | 0.381 → **0.884** | 0.285 → **0.789** |
| 390×844 phone | EN | 0.618 → **0.948** | 0.335 → **0.847** |
| 390×844 phone | FA | 0.606 → **0.948** | 0.336 → **0.853** |

- Slim top bar **44px** (was 47px EN / 50.4px FA), one row, at most 7 controls.
- Physical **right rail 52px** in both English and Persian (owner request; the
  rail stays on the physical right in RTL and text inside panels stays RTL).
- Slim toolbox **52px desktop / 40px phone** (was 164–168px), floating flyout
  that closes after a pick with an optional pin.
- Floors, Files, Code, Console, Problems, Tips, Learn and Settings all float
  over the canvas. Opening a panel never resizes the canvas or moves blocks.
- Flyout-open usable share at 1366×768: 0.351 → **0.682** EN. Fullscreen keeps
  the canvas ≥97% of the viewport.
- Collapsed step hint chip (one control) replaces the old 5-control flow strip.
- Phone workspace hides the duplicate global bottom nav; the workspace keeps
  its own 7-icon bottom rail pill.

## Other changes in 7.0.0

- **Right-rail tips** with at most 3 tips and 3 actions, dismiss that sticks,
  and a tips-only first success path.
- **First success path** (new project → add block → run → output): **7 clicks**
  in EN and FA, desktop and phone; the guide can be skipped and tips do not
  cover blocks.
- **Vertical-letter bug fixed as a class**: text policy (`break-word` for
  prose, 12ch floor for code/path/URL), `min-inline-size: 0` on flex/grid text,
  bidi isolation, Persian letter-spacing removed, Blockly labels re-measure on
  font/lang changes. The CI detector checks 80 states (EN/FA, desktop/phone,
  150%/200% zoom equivalents) and reports **0 flags**; a deliberately broken
  fixture is flagged to keep the gate honest.
- **Plain human text** in EN/FA/ES: marketing footer removed, banned-phrase
  audit in CI (3,706 strings scanned, 0 violations), creator corner in
  Settings → About only: **Made by Amin · Telegram: @mozrd**
  («ساختهٔ امین · تلگرام: ‎@mozrd»).
- **Lively motion, evolved**: 42-interaction catalog (30 from v6 plus 12 new
  shell interactions), panel spring, rail/badge/saved pops, run breathing,
  export progress ring, tip slide, empty-canvas invitation, pan/zoom canvas
  ambience. FPS during panel-open block drag: **59.9 fps median / 60.0 avg**
  normal, **59.9 median / 51.9 avg** at 4× CPU throttle. Calm and low-power
  modes keep state visible and drop movement/blur/ambience first.
- **Accessibility**: keyboard rail walk (Enter opens, Esc closes and returns
  focus), visible focus ring, 0 unlabeled controls, 0 phone touch targets under
  44px, contrast AA in light/dark/high-contrast (fixed the hero eyebrow pill
  from 2.79:1 to 5.8:1), and corrupt-save recovery with a banner in EN/FA.
- **Bundle diet**: entry JS gzip **90,731 → 82,655 B (−8.9%)** by loading
  share/classroom decoding only when a share link is opened. CSS gzip grew
  23,047 → 27,216 B (+18%) for the v7 shell, tips, text policy and motion;
  this is documented under a 27,400 B allowance and is an honest loss.
- **Hardening**: autosave kill-point recovery, corrupt project/prefs/import
  fuzzing with printed seeds and committed corpus, 5000-block/100-file stress
  test, fix-it honesty properties, conformance 500-program AST round-trip.
- **Migration 6.0 → 7.0**: Project IR `schemaVersion` stays `1`, localStorage
  keys and exported Python are unchanged. v6 shell prefs map to v7 panel
  widths/open panel/fullscreen. See `docs/migration-6.0-to-7.0.md`.

## Honest limits

- **Android does not run Python on the phone.** It edits blocks, shows live
  code, validates and exports; run projects on a computer.
- The packaged desktop app still needs the local Pythonia helper
  (`bun run serve`) to execute Python; editing, validation, export and native
  save work without it.
- Published Android files are debug-signed unless the owner adds
  `ANDROID_KEY_BASE64`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD` secrets.
  Owner items: Windows/macOS code-signing certificates, updater signing key,
  real-device walkthrough and Play Store upload.
- 1000-block single-file canvas pan remains **27.5 fps** (p95 83ms); 2000
  statements spread over 20 files run at 60 fps.
- CSS gzip is +18% over the v6 baseline; Spanish long-form content falls back
  to English; Python importer of 500 statements takes about 94 ms.

## Download and checksums

GitHub Release `v7.0.0`:
https://github.com/khiyarusa/Pythonia/releases/tag/v7.0.0

Assets: Windows NSIS installer, Linux `.deb`, macOS `.dmg`, Android debug
APK/AAB (emulator-tested), `SHA256SUMS.txt`, `update.json`, `sbom.json`.
Verify downloads with `SHA256SUMS.txt`.

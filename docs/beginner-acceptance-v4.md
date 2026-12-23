# Beginner acceptance evidence — Pythonia 4.0

Goal: a zero-knowledge beginner builds and runs a real project unaided in
**under 10 minutes**, in English and Persian (RTL), without a terminal.

## What was executed (headless Chromium, EN + FA, 0 page errors)

- **stage 40** — Home → Start building → Wizard → Workspace. Canvas measured
  **77.5%** of a 1440×900 viewport. Files/code/console drawers open OVER the
  canvas without shrinking it below 60%; focus moves into drawer, Esc closes,
  Ctrl+2 opens live code, fullscreen toggles, resize remembered, Persian RTL.
- **stage 41** — Living system: adaptive quality high with 4 cheap orbs,
  low-power removes background + shadows, automatic restores; Persian hint.
- **stage 42** — Four-step flow strip, Run step opens console, add file →
  whole-project undo → redo, autosave journal key present.
- **stage 43** — Living tutorial: picker → start → spotlight + ghost cursor
  + step card, spotlight aligned to real search box (±6px), pause/replay/
  back/next, progress saved, Persian card. Manual advance is the current
  honest gap (not auto-advanced by real click).
- **stage 44** — Curriculum: 24 quests in 5 chapters, XP from real project,
  hint, Check my work result, local progress, certificate canvas → PNG
  (>680 KB data URL) and download clicked; Persian RTL.
- **stage 45** — Real project end-to-end: Simple Website wizard (name, title,
  theme ocean) → live preview updates → Create & open → Run outputs
  customized page → Export dialog opens; bad bot token rejected, good token
  stored only in local env key, never project storage.
- **stage 46** — Library packs: 6 packs, plain size/compat, one-click install
  adds flask+requests, offline cache 6 packs, lockfile lists deps, remove
  drops flask, reinstall restores; Persian.
- **stage 47** — Prerequisites: 5 rows load, Python ready, WebView2 not
  needed on Linux, Check again works, offline fallback with HTTPS link and
  3 steps, job saved with Resume; Persian.
- **stage 48** — App-file wizard: default `.exe`, 42 MB estimate, switching
  targets `.AppImage`/`.dmg`, invalid version blocked with friendly error,
  custom name/version artifact, app package download success; Persian.

## Timing honesty

Automated headless flows complete the build→run→export path in a few seconds.
The **under 10 minutes** human goal is supported by: 3-choice home, guided
first project, living tutorial, four-step flow strip and one-click template
wizard — but a stopwatch study with real beginners on Windows 10/11 is still
an owner task (see `docs/release-checklist-4.0.md`).

## Known beginner-facing gaps

- Tutorials guide visually but require pressing Next (or →) to advance.
- Local `.exe` builds need the Tauri toolchain (CI package prepared instead).
- Bot token is stored locally but not yet injected into sandboxed runs.

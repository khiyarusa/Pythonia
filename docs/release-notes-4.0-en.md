# Pythonia 4.0.0 — Release Notes (English)

Pythonia 4.0 is the **alive, simple, powerful and complete** release. It
rebuilds the studio around a big canvas-first workspace, adds living visual
tutorials and a Persian-first quest curriculum, ships real-project templates
with a one-click customize wizard, curated library packs, in-app
prerequisites and an executable-export wizard. Your 3.0 projects, progress,
snapshots and settings open unchanged; see `docs/migration-3.0-to-4.0.md`.

## Highlights in 4.0

- **Canvas-first shell (stage 40)** — the block workspace fills **77%** of a
  1440×900 window by default. Files, live Python code and the Run console open
  as floating overlay drawers over the canvas (never shrinking it below 60%),
  with resize memory, fullscreen canvas (Ctrl+Shift+F), Ctrl+1/2/3 shortcuts,
  Esc-close, focus trap and RTL mirroring.
- **Alive design system (stage 41)** — motion tokens, 7 mascot states, block
  snap/hover/drag physics, micro-interactions and a cheap transform-only
  living background. Adaptive quality degrades particles → blur → shadows →
  motion on weak devices; low-power and reduced-motion modes are one click in
  Settings.
- **Simpler, stronger core (stage 42)** — Create → Build → Run → Share strip
  over the canvas, whole-project undo/redo, one-click "Fix all problems",
  and a fingerprint-verified autosave journal that rescues your latest work if
  the main save is ever damaged.
- **Living tutorials (stage 43)** — text plus visual demo: spotlight on the
  real button, animated ghost cursor showing exactly where to click/drag,
  step cards, pause/replay/back/next/skip, saved progress, EN/FA, offline,
  and a documented authoring format for new tutorials.
- **Persian quest curriculum (stage 44)** — 24 bilingual quests in 5 chapters
  from first steps to real projects (Telegram bot, website, 2D game, file
  automation, weather dashboard), local-only XP/streaks/badges, hints,
  check-my-work validator and a downloadable PNG certificate (RTL Persian and
  English).
- **Real-project templates (stage 45)** — six highlighted runnable projects
  including new Simple Website, 2D Treasure Grid Game and Weather Dashboard.
  The customize wizard changes name/title/theme (and optional bot token) with
  live preview; tokens are stored only on this device and never enter blocks
  or exported files. All templates run end-to-end headless in tests.
- **One-click library packs (stage 46)** — curated Web, Bot, Data, Game,
  Automation and AI-lite packs with plain sizes and Python compatibility,
  install/update/remove inside the app, project lockfile, offline cache and
  safe rollback with a friendly recovery message.
- **Prerequisites inside the app (stage 47)** — detects Python 3.10+, pip,
  venv, WebView2 and optional desktop helpers, then guides installs with
  progress, resume, verify and an offline/manual fallback (download link +
  steps) — beginners never touch a terminal.
- **Executable export + optimization (stage 48)** — one-click app-file wizard
  for `.exe`, `.app`/`.dmg` and `.AppImage` with name/version/icon, honest
  size estimate, size report, ready app package (manifest + Tauri config + CI
  workflow template) and local build when the Tauri toolchain is present.
  Entry JS dieted to **511.7 KB raw / 158.5 KB gzip** and perf budgets stay
  green.

## Verification

Full evidence lives in `PROGRESS.md` (stages 40–49), `docs/perf-v4.md` and
`docs/beginner-acceptance-v4.md`: 346+ automated tests, typecheck, EN/FA
i18n parity, plain-language and secret audits, performance budgets, and
headless Chromium EN/FA flows with screenshots for every v4 UI stage
(0 page errors). Honest gaps are listed per stage and in
`docs/release-checklist-4.0.md`: OS installers, code signing and the updater
signing secret remain owner/CI items, and the local build server has no
Rust/Tauri toolchain.

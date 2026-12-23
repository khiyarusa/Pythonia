# Pythonia 3.0.0 — Release Notes (English)

Pythonia 3.0 is the **simplification, debugging and lightness** release. It
removes the clutter that made v2 feel harder than coding, while keeping every
advanced feature one click away in opt-in Advanced mode. Your 2.0 projects,
learning progress and settings open unchanged; see
`docs/migration-2.0-to-3.0.md`.

## Highlights in 3.0

- **One calm home screen** — exactly three choices: New project, Open project,
  Learn — plus recent projects. The steps wall, competing tour CTA and duplicate
  buttons are gone; the welcome tour stays replayable from Settings.
- **Beginner mode is the default** — only the first steps are visible. Workspace
  shows Run and Export; the 11 extra tools live in a collapsed **More tools**
  menu. Settings shows three cards (experience, language, look & sound) with
  updates, accessibility and local data inside **Advanced settings**.
- **Small friendly block palette** — 24 blocks in 4 families (Print/Ask,
  Variables, Text/Numbers/Logic, Repeats/Choices). Every other block is in one
  **More blocks** category and Ctrl+K search still finds all blocks. Advanced
  mode restores all 10 families, header destinations and panels and is
  remembered.
- **Guided first project** — a do-along 4-step path inside the workspace:
  build a block → run real Python → change the message → save & celebrate.
  Skippable, resumable after leaving the workspace, reminds you where you are.
- **Plain language everywhere (EN + FA, RTL)** — scary words renamed
  (environment → project's own Python folder, manifest → release info link,
  checksum → file fingerprint, debugger → step-by-step view, profiler → timing
  view, REPL → quick playground). Clickable glossary tooltips explain 15
  remaining technical terms in place. A jargon audit gate keeps it that way.
- **Human debugging** — 34 common Python failures with plain what/why/how-to-fix
  messages in EN/FA, mapped to the exact block, one-click fix actions (show
  block, open Packages, open Settings, run again), a "what changed since your
  last run" hint, copy-details for experts, and safe undo of automatic fixes.
- **Much lighter** — the first screen now ships **522 KB raw / 162 KB gzip JS**
  instead of 1.82 MB / 511 KB gzip (**−71% raw, −68% gzip**); views and all 12
  advanced dialogs lazy-load on demand. Performance budgets (bundle, core
  timings, memory, cold start) are CI gates.
- **Bug sweep & real beginner scenarios** — fixed disclosure/selection/overlay/
  keyboard bugs; verified EN/FA scenarios: first project unaided (automation
  ~1.7 s), fix a broken block, add a library, export and run the exported
  Python outside the app with `python3` (exit 0).
- **No feature regressions** — templates, gallery, marketplace, collaboration,
  data designer, live tools, classroom, tests and packages remain available in
  Advanced mode or through More tools.

## Verification

- 293+ automated tests across 39 files (conformance 500-program corpus, trust,
  updater, release consistency, EN/FA i18n parity, plain-language audit,
  performance budgets, beginner/guided/sweep tests).
- Real headless Chromium EN/FA flows with screenshots for every v3 stage;
  EN/FA glossary, disclosure, guided, error-fix, empty/offline/reduced-motion
  states and four beginner scenarios.
- Honest gaps: installers are built on GitHub Actions; OS code signing and the
  updater signing secret are owner items; see `docs/release-checklist-3.0.md`.

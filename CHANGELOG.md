# Changelog
## 7.0.0 — Stages 70–81 (the canvas is the app)

- Stage 81: release 7.0.0 — versions synced JS/Rust/Tauri/Android
  (versionCode 7), EN/FA release notes, migration 6→7, SBOM, tag `v7.0.0`,
  release workflow builds desktop + Android and runs emulator smoke on the
  release APK.
- Stage 80: hardening — autosave kill-point/200 corrupt-input/1,000 prefs
  properties with printed seeds + committed corpus, fix-it honesty, v6→v7
  migration doc, a11y/contrast/keyboard/zoom browser audit (eyebrow contrast
  2.79:1→5.8:1), corrupt-main recovery banner EN/FA, macOS path/import fixes.
- Stage 79: core profile + bundle diet — lazy share/classroom decoding cuts
  entry JS gzip 90,731→82,655 B (−8.9%, target −5%), budgets tightened to
  256,000 raw / 86,000 gzip, honest benchmark losses published.
- Stage 78: beginner clarity — 7-click golden path EN/FA desktop+phone,
  skippable guide, tips never cover blocks, flow strip collapsed to one chip,
  phone workspace drops duplicate bottom nav, workspace controls 37→34.
- Stage 77: evolved motion — 42-interaction catalog, panel springs/rail
  reactions/run breathing/export ring/canvas ambience, FPS 59.9 median normal
  and 59.9 at 4× throttle, Calm/low-power parity; fixed Android cargo-platform
  CI pin.
- Stage 76: human voice rewrite fa/en/es, marketing footer deleted, banned
  phrase audit in CI, creator corner in About only.
- Stage 75: vertical-letter bug class fix — text policy, unicode helpers,
  80-state detector + broken fixture CI gate, BUG-057 closed.
- Stage 74: canvas maximisation — slim toolbox 52/40px, floating flyout
  close+pin, cluster controls, centered Ctrl+K search, font relayout.
- Stage 73: right-rail contextual tips (≤3 tips/actions, persistent dismiss).
- Stage 72: floating panel system — overlay, resize, pin/collapse, focus
  return, canvas/block invariance, reducer property tests.
- Stage 71: slim shell — 44px top bar, physical right rail 52px LTR+RTL,
  canvas ≥85% gate, honest Blockly-surface metrics.
- Stage 70: truth audit — honest canvas metrics, vertical-text repro matrix,
  voice inventory, locked baselines.

## 6.0.0 — Stages 60–69 (in progress)

- Stage 65: lightness & weak-system budgets — Persian dictionary split into an
  on-demand chunk (preloaded before paint for FA), entry JS 330,234→275,763 B
  raw / 105,420→90,727 B gzip (−10% budget met), hard JS budgets tightened,
  automatic low-power mode from measured rAF FPS (<28) or ≤2 cores/2 GB with
  manual override, 5,000-block/100-file stress test (<4 s), CSS documented
  +2.7 KB allowance (20,317→23,047 B gzip) due to 30-interaction motion CSS;
  `docs/113-v6-perf.md`. Tests 414→416.
- Stage 64: canvas power & hidden advanced tools — bilingual block search
  with plain-language synonyms (`blockly/search.ts`: «چاپ کن»/show/loop/ربات…),
  Ctrl/Cmd+D duplicate selected block with spring ring, tidy-blocks action,
  searchable shortcut guide (?), shortcut keys LTR in RTL, connection/socket
  highlight CSS, category budgets (beginner 5 ≤8, advanced keeps all 72 block
  types); browser EN/FA/phone flow in CI. Tests 409→414.
- Stage 63: beginner in 3 minutes — five bilingual interactive 3-minute paths
  (`beginner-paths.ts`: first program, Telegram bot, simple website, guessing
  game, files) with real block steps, automatic check from actual progress +
  latest project/template, common mistake + fix, final challenge; Learn UI
  sections/modals, badges (first run/lesson/template/path), resume-last-lesson;
  guided-path state highlight; RunConsole collapsed technical details;
  expanded plain-language audit (paths/curriculum/templates + compile/deploy
  family) clean; browser EN/FA golden path 8 clicks / 2.0s EN / 1.8s FA
  (budget ≤15 clicks / 3 min) + phone paths in CI. Tests 402→409.
- Stage 62: living motion everywhere — unified motion engine
  (`motionEngine.ts`: 80/120/180/260/400/1200ms + exit 80, RTL mirror, Calm
  collapse), 30-interaction catalog enforced by tests, reusable `Tabs`
  (sliding RTL-aware indicator), `Skeleton`, `Pressable`, `ToastViewport`
  (enter/exit/countdown/Undo/max 3), real delete→Undo toast, search FAB,
  reject-connection shake + plain hint, modal/sheet/menu/drawer/card/page
  keyframes, mascot `sad`, short dismissible confetti (BUG-055), explicit
  Calm rules; browser EN/FA light/dark/phone + Calm verification script in CI.
  Tests 394→402.
- Stage 61: design system v3 & spacious layout — motion/spacing/clay tokens
  with RTL line-height and readable Vazirmatn scale, comfortable default +
  hidden advanced "compact" density, one primary action per view (Templates
  6→0 list primaries, Gallery 4–7→1), toolbar 8→7 items (Tutorial moved to
  More tools), closed disclosure panels really hidden (BUG-054), mobile touch
  targets ≥44px (0 violations on Home/Workspace phone), plain-language fixes
  (BUG-051). Canvas share 76.3/78.5% → 77.8/79.8% desktop EN, 76.3/78.4% FA;
  `audit:v6` now enforces all budgets in CI. Tests 388→394.
- Stage 60: v6 truth audit & locked baselines (`docs/112-v6-audit.md`,
  reproducible `bun run audit:v6` → `docs/perf/v6-baseline.json`, CI browser
  job): 385 tests green, JS 330,234 B raw / 105,420 B gzip, CSS 20,317 B
  gzip, canvas share 76.3% @1280 / 78.5% @1440 / 77.5% phone, home 3 choices,
  beginner 5 categories, canvas pan 30.4 FPS (1,000 blocks) / 53.3 FPS
  (2,000 stmts across 20 files), jargon + primary-button + toolbar clutter
  logged as BUG-051..053.
## 5.0.0 — Stages 50–59 (fix update: real Android, tidy UI, faster core)

- Stage 50: reality audit (`docs/audit-v5.md`), Android spike decision A
  (honest block editor + live code + export/share, no fake Python execution),
  locked Android toolchain/identifier `app.pythonia.mobile`, prioritized bug
  list BUG-021..030, restored CI/release workflows and desktop icons.
- Stage 51: Tauri 2.13.1 Android project (`src-tauri/gen/android`), brand
  adaptive icons, minimal manifest (`INTERNET` only, EN/FA reasons), separate
  mobile capability, `tauri.android.conf.json`, Android CI build.
- Stage 52: real debug APK/AAB artifacts with checksums + Android 34 emulator
  job installing/launching the app, driving real UI over CDP (create project,
  live code, export preview, FA RTL, reload persistence), screenshots + smoke
  JSON + logcat artifacts, zero crashes.
- Stage 53: clean touch mobile UI — 4-item bottom nav, full-screen canvas,
  slide-up sheets, ≥44px targets, safe areas, pinch zoom, RTL; honest Android
  “run on your computer” guide; typed native export save bridge (Rust atomic
  write/sanitize/base64) + clipboard fallback; browser-flow CI screenshots.
- Stage 54: core profile + honest Rust ZIP experiment (byte-identical but
  slower → not shipped, documented in BENCHMARKS.md); export metadata reuse
  3.8× faster; typed versioned Rust commands (`core_info`, `save_export_file`)
  with standalone Rust unit tests in CI.
- Stage 55: deep bug fixes — BUG-021 visible autosave failure banner
  (retry/export), BUG-022 honest desktop offline copy + Export action (native
  desktop sidecar documented gap), BUG-023 fast projectId validation,
  BUG-024 release workflow note text, Windows portability (BUG-031), strict
  runner output byte cap, corrupt-input fuzz, BUGLOG closure.
- Stage 56: beginner simplicity — home ≤3 big choices (New, Continue
  previous, Learn) + More options disclosure; live 4-step first-success guide
  verified desktop + phone EN/FA; automated beginner scenario + human
  checklist (`docs/beginner-acceptance-v5.md`).
- Stage 57: weak-system budgets in CI — Android size gate (209 MB debug APK /
  60 MB AAB within 260/80 MiB), emulator cold start 3.69 s / PSS 103.4 MB /
  2,000-block stress project, web bundle 322.5 KB raw / 103.0 KB gzip JS,
  `docs/perf-v5.md` with honest losses.
- Stage 58: Android release pipeline — debug APK/AAB always attached;
  store-signed AAB/APK only from owner secrets with apksigner/jarsigner
  verification and transparent skip note; ephemeral CI signing test;
  `docs/android-release-fa.md` Persian sideload + Play checklist.
- Stage 59: release 5.0.0 — version bump across JS/Rust/Tauri/Android, EN/FA
  release notes, migration 4.0→5.0, checklist, SBOM, final desktop+phone
  screenshots, tag `v5.0.0` and published GitHub Release.

## 4.0.0 — Stages 40–49 (Alive, simple, powerful, complete)

- Stage 40: canvas-first shell — blocks fill ≥75% viewport, floating overlay
  drawers (files/code/console), resize memory, fullscreen, shortcuts, focus
  trap/Esc, RTL mirroring, EN/FA screenshots.
- Stage 41: alive design system — motion tokens, 7 mascot states, block
  physics, micro-interactions, cheap living background, adaptive quality,
  low-power and reduced-motion modes.
- Stage 42: simpler core — 4-step Create→Build→Run→Share flow strip,
  whole-project undo/redo, fix-all, fingerprint-verified autosave journal and
  recovery banner.
- Stage 43: living tutorials engine — spotlight, ghost cursor, step cards,
  pause/replay/skip, saved progress, EN/FA, offline authoring format.
- Stage 44: Persian quest curriculum — 24 quests in 5 chapters, local XP/
  streaks/badges, hints, check-my-work validator, PNG certificate.
- Stage 45: real-project templates — Simple Website, 2D Treasure Grid Game,
  Weather Dashboard + Telegram bot/File automation/Web API, customize wizard
  with local-only token, all runnable headless.
- Stage 46: one-click library packs — Web, Bot, Data, Game, Automation,
  AI-lite; sizes/compat, lockfile, offline cache, failure recovery.
- Stage 47: in-app prerequisites — Python/pip/venv/WebView2/runtime detection,
  guided install with progress/resume/verify and offline fallback.
- Stage 48: executable export + optimization — `.exe`/`.app`/`.AppImage`
  wizard, icon/name/version, size report, CI template, bundle diet (511.7 KB
  raw / 158.5 KB gzip), perf pass.
- Stage 49: release 4.0.0 — version bump, EN/FA notes, 3.0→4.0 migration,
  checklist, SBOM, screenshots and beginner acceptance evidence.

## 3.0.0 — v3 simplification & lightness (stages 30–39)

### Stage 30 — UX audit & declutter
- Screen-by-screen audit `docs/ux-audit-v3.md` + enforced clutter budgets;
  Workspace secondary tools moved into a collapsed More tools disclosure and
  live preview behind Show exported files (all testids/features preserved).

### Stage 31 — One-screen beginner home
- Home reduced to 3 choices (New project / Open project / Learn) + recent
  projects; removed steps wall, duplicate CTA and competing tour button.

### Stage 32 — Progressive disclosure
- Beginner mode default (remembered advanced opt-in via `pythonia.mode`):
  3 visible nav items, curated 24-block/4-family beginner palette with every
  other block under More blocks + Ctrl+K search, 3 visible settings cards with
  updates/accessibility/data in Advanced settings, Live variables hidden in
  beginner mode.

### Stage 33 — Guided first project
- Resumable/skippable 4-step guided path in workspace (build → run → change →
  save & celebrate) with real IR edits, real runner, timing and confetti.

### Stage 34 — Plain language everything
- Rewrote scary EN/FA terms across UI, lessons, friendly errors and
  diagnostics; added 15-term bilingual glossary with clickable tooltips;
  `bun run audit:plain` fails on unglossed banned jargon. Review doc
  `docs/plain-language-review.md`.

### Stage 35 — Human debugging
- Friendly error catalog expanded to 34 failures EN/FA, mapped to exact blocks,
  one-click fix actions, what-changed hint, copy-details for experts, safe undo
  of automatic fixes.

### Stage 36 — Optimization & lightness
- Lazy-loaded 8 views and 12 advanced dialogs with Bun splitting; entry JS cut
  1.82 MB → 522 KB raw (−71%) / 511 KB → 162 KB gzip (−68%); perf budgets
  (bundle, timings, memory, cold start) enforced by `bun run perf:budget` in CI.
  `docs/perf-v3.md` records before/after.

### Stage 37 — Bug sweep
- Fixed advanced-settings disclosure re-render reset, fast first workspace
  selection race, More tools overlay close, glossary Escape dismissal, dead
  error-fix branch and stale dist chunks; verified empty/offline/RTL/keyboard/
  reduced-motion edge states. `docs/bug-sweep-v3.md`.

### Stage 38 — Beginner usability scenarios
- Scripted EN/FA scenarios all passed: first project unaided (~1.7 s
  automation), fix broken block, add library (`requests`), export + run
  exported project with `python3` outside Pythonia. `docs/beginner-scenarios-v3.md`.

### Stage 39 — Release 3.0
- Version 3.0.0 synchronized across manifests/core; EN/FA release notes
  (3.0.0 + 3.0 aliases), migration guide 2.0→3.0, release checklist 3.0,
  SBOM refreshed, release-consistency tests updated; installers via CI
  unchanged, owner gaps documented (code signing, updater secret, workflow sync).

## Unreleased — v2 expansion (stages 20–29)

### Stage 20 — Deep Audit & Bug Management
- Deep structural IR validation (`isValidExpr`/`isValidStmt`/`isValidFileNode`,
  512-level depth cap); corrupt project files are rejected at parse/server
  boundaries and `validateProject` reports an EN/FA `invalid-ir` diagnostic.
- Codegen/validator guards make malformed block data produce safe comments or
  diagnostics instead of crashing; test runner now maps frames from real
  `FileNode`s.
- Crash-safe UI storage: project summaries, learning progress, gallery items,
  report store and ratings normalize corrupt localStorage; imported projects are
  validated before opening. Added localized React `ErrorBoundary` (EN/FA/ES).
- Server boundary hardening: canonical `dist` containment checks and JSON
  `internal_error` catch-all. Added secret scanner (`bun run audit:secrets`,
  also enforced in `bun test`) and perf budgets/report (`bun run perf:audit`).
- Expanded fuzz/crash-safety tests (`audit.test.ts`); 2 new recovery screenshots
  (EN/FA); BUG-014..018 logged and triaged to zero open P0/P1.

### Stage 21 — Scratch-true Studio Feel
- Spring-physics feedback on block add/snap (rAF spring solver with frame
  clamp/rest tests), stronger 42px magnetic Blockly snap radius, snap ripples,
  and block scale settle that composes with Blockly positioning.
- Synthesized Web Audio sound design (add/snap/delete/success/error) with
  persistent mute toggle in the topbar and Settings; reduced-motion safe.
- Pip studio buddy strip with live reactions (add, snap, delete, running,
  success, error, fix), success confetti, and localized EN/FA/ES messages;
  animated living pastel background with static reduced-motion parity.
- 60fps budget instrumentation + measured browser flow (~59–60 fps, p95
  16.8 ms), reduced-motion parity flow, 3 new screenshots (EN/FA/calm); fixed
  the event-order snap feedback bug (BUG-019). 184 tests across 23 files.

### Stage 22 — Full Python Coverage & 500-Program Corpus
- Structured `match` statements (`MatchStmt` with cases, patterns, guards)
  in IR, importer, codegen, validator, testing/scope traversal and line
  mapping; class keywords (`metaclass=...`) now structured on `ClassDefStmt`.
- New/upgraded Blockly blocks: walrus `:=` block, f-string format-spec field,
  class keywords/metaclass field, and advanced `@dataclass(...)` options;
  bridge round-trips these to/from IR. Importer helper captures raw pattern
  source for exact round-trip.
- Added a deterministic **500-program conformance corpus**
  (`packages/core/tests/corpus.ts`) covering pattern matching, descriptors,
  metaclasses, contextlib, functools, itertools, advanced dataclasses,
  Protocol/TypedDict/Literal/Self, walrus, f-string specs, star args,
  decorators with args, properties, slots and ABCs. All 500 import with **zero
  Raw Code/expressions**, validate with no errors, compile, and re-export with
  normalized AST parity and deterministic project output.
- 187 tests across 24 files; 2 new EN/FA coverage screenshots.

### Stage 23 — Real-world Packs
- Six real-world pack templates with EN/FA tours, dependencies and env-key
  metadata: FastAPI Starter (web), Pandas & Plots (data), Telegram & Discord
  Bots, Pygame Starter (games), Files & HTTP Automation, and OpenAI-compatible
  AI Client. Each ships an offline `main.py` safe demo plus integration files.
- 19 new Blockly blocks in a "Real-world packs" family (web app/route, pandas
  CSV/preview, matplotlib plot/show, bot token/send, pygame init/window/rect/
  flip/quit, requests fetch, file read/write, env get, AI client/ask) with
  EN/FA labels, examples, typed sockets and full Blockly↔IR bridge coverage.
- Codegen auto-manages pack imports (fastapi, flask, pandas as pd,
  matplotlib.pyplot as plt, requests, pygame, pathlib.Path, openai, os,
  dotenv) only when referenced and not already bound; `.env.example` lists key
  names from settings and `os.getenv("KEY")` usages without ever storing values.
- New curation entries for matplotlib, discord.py and OpenAI-compatible client;
  new "Real-world packs" lesson plus "Real-world Maker" quest; pack test suite
  compiles every integration file, runs all six safe demos, checks metadata/env
  security and auto-import determinism; gallery signatures regenerated (13
  templates). Fixed BUG-020 (RTL live-code scroll started off-screen for long
  lines). 194 tests across 25 files; 4 new EN/FA screenshots.

### Stage 24 — Live Everything
- Hot-reload runner toggle (`pythonia.hotReload`) restarts the active file
  automatically after block edits settle; live variable inspector card traces
  the program with debounced auto-live refresh, changed-variable highlights and
  block focus; inline output bubbles on the Blockly canvas show printed lines
  next to the block that produced them.
- Visual debugger gains a time-travel slider (jump to any recorded step) and
  changed-variable highlighting between steps.
- New persistent **REPL block playground** (`/api/repl` + `repl_runner.py`)
  keeping variables alive between lines, with quick block ideas, friendly
  errors, variable list, clear/restart, EN/FA.
- New beginner profiler (`/api/profile` + `profile_runner.py`) using CPython
  `cProfile`; reports project-local functions sorted by cumulative time with
  proportional flame bars, percentages, call counts and show-block links.
- 201 tests across 26 files; 4 new EN/FA screenshots.

### Stage 25 — Collaboration & Classroom
- Share links/bundles, block comments with badges, version history with
  visual line diffs and restore, offline classroom kits + link import,
  local-first collab reducer and presence. 213 tests across 27 files.

### Stage 26 — Scale & Data
- 10k-block project indexing (chunked background), virtualized tree rows,
  keyboard tree navigation and index-powered block search.
- Incremental codegen cache (`hashText`, `generateProjectFilesCached`) with
  byte-identical output and single-statement invalidation.
- Visual database designer for SQLite/PostgreSQL: tables/columns/links,
  live SQL, migration diff with SQLite rebuild + destructive warning, seed
  rows, backup/restore, and runnable `data/database.py` applied into the IR.
- New "Big projects & databases" lesson + "Data Designer" quest; 231 tests
  across 29 files; 4 new EN/FA screenshots.

### Stage 27 — Accessibility & i18n Deep
- Screen-reader block narration (all IR statement/expression kinds, EN/FA,
  live region on selection + file summary), keyboard-only building shortcuts
  and tree navigation, 3 WCAG-audited colorblind-safe palettes (UI + Blockly),
  persisted dyslexia-friendly typography option.
- Locale-aware number/date/relative/list formatting with Persian/Arabic digit
  parsing; RTL bidi isolation and measured mirroring proof; i18n parity audit
  script/report (EN/FA 702 keys, lessons/quests/errors/diagnostics). 242 tests
  across 30 files; 4 new EN/FA screenshots + `docs/i18n-audit-2.0.md`.

### Stage 28 — Marketplace & Trust
- Signed marketplace pack format (ECDSA P-256 canonical manifests, `PYIA-PACK1`
  tokens, tamper detection), 7-pack built-in bilingual catalog, permission
  risk metadata + safety-note requirement, 7-point review checklist, local
  star ratings, stable/beta/nightly update channels with upgrade prompts,
  offline catalog cache, and Marketplace dialog with signed-code verification.
- New lesson + quest, `docs/security-audit-2.0.md`, CycloneDX SBOM
  (`bun run sbom`), 253 tests across 31 files, 2 new EN/FA screenshots.

### Stage 29 — Release 2.0
- Version bumped to 2.0.0 everywhere (JS packages, Tauri config, Cargo,
  `APP_VERSION`); release notes EN/FA (`release-notes-2.0.0-*` + `2.0`
  aliases), migration guide from 1.0, and 2.0 release checklist.
- Signed auto-update manifests: canonical JSON payload signed with ECDSA
  P-256 (`signUpdateManifest` / `verifyUpdateManifestSignature`), committed
  public key (`scripts/update-keys.ts`), `make-release-manifest.ts` signs via
  `--signing-key` or `UPDATE_SIGNING_KEY`, Settings shows verified/unsigned/
  invalid manifest status and ignores invalid signatures. Release workflow
  wires the signing secret for Windows NSIS, Linux `.deb`, macOS `.dmg`,
  update.json, SHA256SUMS and GitHub Release publishing; Windows clean-install
  smoke remains in CI. 256 tests across 31 files.

## 1.0.0 — First stable release
- Complete block studio: project tree blocks, 52-block Blockly zelos editor,
  live Python preview with block mapping, validator with one-click fixes,
  sandboxed runner with friendly mapped errors, exact mirrored export (zip,
  project, single file), CPython AST importer with Raw Code preservation.
- Packages/venvs with curated catalog and lockfiles; 7 templates with guided
  tours; interactive lessons, quest map with XP and contextual hints;
  trace-based visual debugger and tests/pytest-ready export; signed community
  gallery with ratings, moderation, publishing and remix lineage.
- EN/FA full UI + ES UI (with long-form English fallback), accessibility deep
  pass (focus traps, skip link, shortcuts, ARIA, high contrast).
- Windows NSIS installer config (EN/FA, current-user, WebView2 bootstrapper),
  Linux/macOS bundle configs, CI/release workflows, SHA-256 updater manifest
  and in-app update verification.
- 168 automated tests, 64 screenshots, BUGLOG with 13 fixed bugs, honest
  limitations documented in README/PROGRESS/quality report.

## Stage 18 — Accessibility & i18n Deep
- Spanish UI (third language) with fallback merge, language selector, Spanish
  dates; skip link + single main landmark; modal focus trap/Escape/restore on
  all dialogs; Ctrl+K block search combobox, Ctrl+Enter run, keyboard debugger
  breakpoints/live-code actions; live regions, aria-current/keyshortcuts/labels;
  high-contrast CSS.

## Stage 16 — Windows Release
- NSIS current-user installer config with English/Farsi, LZMA, WebView2
  bootstrapper; Tauri capabilities; CI Windows installer + clean-install smoke
  script; release workflow with artifacts, SHA256SUMS and update manifest.
- Updater manifest/checksum core (ECDSA-ready validation, SHA-256 Web Crypto),
  release manifest script, and Settings → Updates card with localized notes
  and installer checksum verification.

## Stage 17 — Gallery & Community
- ECDSA P-256 signed official templates, gallery with cryptographic signature
  badges, ratings, local moderation reports, search/sort/filter, publish flow,
  remix with fresh IDs and lineage tracking/badges.

## Stage 15 — Quality Hardening
- 62-snippet Python conformance suite, deterministic mutation fuzzing,
  generated-program and tree-operation property tests, server robustness
  checks; fixed 8 codegen/importer bugs; added BUGLOG.md and quality report.

## Stage 14 — Debugger & Testing Blocks
- Testing block family (assert/test), pytest-ready export config/README,
  sandboxed test runner with mapped frames, CLI `test`, and UI Tests dialog.
- Trace-based visual debugger with step controls, breakpoints, variables,
  output progress, block focus, mapped friendly errors, and Debug dialog.

## Stage 13 — Tutorials & Quests
- Bilingual interactive lessons, 4-quest map with XP and persistent progress,
  contextual workspace hint bar, and quest actions wired to real studio events.

## Stage 12 — Packages & Templates
- Curated package catalog with EN/FA safety warnings, per-project dependency
  storage, requirements/pyproject/.env.example export, venv/pip manager with
  lockfile + rollback metadata, server API and Packages dialog.
- Template gallery with 7 runnable multi-file templates, code previews, guided
  EN/FA tours, category filters and one-click project creation.

## Stage 11 — Importer & Round-Trip
- CPython AST-based Python importer with exact Raw Code preservation for
  unsupported syntax and comments, folder/package import, round-trip AST tests,
  CLI `import`, server API and EN/FA Import dialog.

## Stage 10 — Advanced Python
- Async/await/async for, list/dict/set/gen comprehensions with filters,
  generators/yield, with context managers and type hints across blocks,
  bridge and codegen, verified by running generated Python.

## Stage 09 — OOP Blocks
- Classes/objects toolbox family: class, dataclass, enum, method with
  decorators, typed fields, attributes, calls; auto-managed dataclass/Enum
  imports; full bridge and Python-verified codegen.

## Stage 08 — Core Blocks Pack
- 12 new flow/data/text/IO blocks with typed sockets, EN/FA labels, search
  examples, full Blockly<->IR bridge and Python-verified codegen.

## Stage 07 — Runner & Console
- Sandboxed temp-folder Python runner with streaming output, stdin input, stop,
  timeout, output limit, CLI `run` and local run API.
- Friendly EN/FA errors for common Python exceptions mapped back to blocks.
- Workspace Run console with input bar, status, error card and frame links.

## Stage 06 — Live Preview
- Live side-by-side Python code preview with syntax highlighting and per-line
  block mapping; hover/selection glows blocks and code lines both ways.

## Stage 05 — Codegen v1
- Deterministic Python output with sorted/merged imports, docstrings, formatting.
- Full-project export mirror + README/pyproject/requirements/.gitignore, single-FS
  export, dependency-free deterministic zip, CLI export, and UI Export dialog.

## Stage 04 — IR & Validator
- Deterministic validator for names, definitions, parameters, imports, missing
  symbols, circular imports, entry files and schema version.
- Plain-language EN/FA diagnostics with one-click fixes; Problems panel in the
  workspace; import blocks; CLI `validate` with `--fa`.

## Stage 03 — Block Editor Core
- Blockly zelos editor with clay theme, EN/FA RTL support, 16 typed blocks in
  5 toolbox families, block search, undo/redo, minimap, and IR<->blocks bridge.
- Core Python codegen foundation for all IR nodes, verified by compiling and
  running generated programs with Python.

## Stage 02 — Project Tree Blocks
- Versioned Project IR with starter trees, tree operations and serialization.
- Python identifier validation with Persian support and one-click suggestions.
- Workspace: folder/package/file blocks, tree canvas, rename/delete, live
  exported file-tree preview, per-project autosave.

## Stage 01 — Cute Shell & Onboarding
- Home screen with mascot moods, project cards, empty state, 10-minute checklist.
- First-visit onboarding tour (EN/FA, replayable) and project creation wizard
  with validation, four starters, confetti and workspace hand-off.
- Settings view: language, theme, calm motion, replay tour, reset projects.

## Stage 00 — Foundation
- Bun monorepo (`packages/core`, `apps/desktop`) plus Tauri 2 shell in `src-tauri`.
- Claymorphism design tokens (pastel families, 16–28px radii, clay shadows, dark mode, reduced motion).
- English + Persian dictionaries with RTL switching and key-parity tests.
- Minimal welcome screen captured in EN/FA screenshots.
- CI workflow: tests on Linux/Windows/macOS + Tauri desktop build on Linux/Windows.

- Stage 66: every template instantiated, exported and compiled under real
  CPython; dependency-free templates executed (`v6-templates.test.ts`);
  template/library authoring checklist.
- Stage 67: i18n/RTL/a11y/platform parity evidence (`docs/114-v6-parity.md`) and
  automated parity checks.
- Stage 68: 200-case corrupt-project fuzz + 5,000-block/100-file stress; honest
  pixel-diff visual-regression debt documented (`docs/115-v6-hardening.md`).
- Stage 69: release 6.0.0 — versions synced JS/Rust/Tauri/Android
  (versionCode 6), EN/FA release notes, SBOM, tag `v6.0.0`.

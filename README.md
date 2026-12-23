# Pythonia 4.0

Build real Python projects without knowing how to program. Drag cute clay
blocks: a Folder block becomes a real folder, a File block becomes a real
`.py` file, and inside each file you snap together classes, functions, loops
and logic while watching the exact Python code appear live beside your blocks.
Export and you get precisely the project you built — same folders, same files,
same code — ready to run.

## Highlights in 4.0
- **Canvas-first studio** — blocks fill ≥75% of the screen; files, live code
  and run console open as floating drawers over the canvas (Esc, shortcuts,
  resize memory, fullscreen, RTL).
- **Alive but light** — adaptive quality for weak systems, low-power mode,
  mascot states, spring physics and a cheap living background; entry JS
  **511 KB raw / 158 KB gzip**.
- **Living tutorials** — spotlight + ghost cursor step cards (pause/replay/
  skip, saved progress, offline, EN/FA) and a 24-quest Persian-first
  curriculum with local streaks, badges, check-my-work and PNG certificate.
- **Real-project templates + one-click customize wizard** — Telegram bot,
  simple website, 2D game, file automation, weather dashboard and web API;
  tokens stay local-only.
- **One-click library packs** — web, bot, data, game, automation and AI-lite
  with plain sizes/compatibility, lockfile, offline cache and recovery.
- **In-app prerequisites + executable export** — Python/pip/venv/WebView2
  detection and guided install with resume/verify and offline fallback;
  app-file wizard for `.exe` / `.app` / AppImage with size report and CI
  template.

## Highlights in 3.0
- **Calm beginner-first UI** — one-screen home with 3 choices, beginner mode
  default with advanced opt-in, and a curated 24-block palette.
- **Guided first project** — build, run, change and save a real Python program
  in a few minutes, then celebrate.
- **Plain language EN/FA (RTL)** — scary terms renamed, 15 glossary tooltips,
  jargon audit gate, 34 friendly error types with one-click fixes.
- **Much lighter** — first screen JS 1.82 MB → 522 KB raw (−71%),
  lazy-loaded views/dialogs, CI performance budgets.
- **All 2.0 power kept** — templates, marketplace, live tools, data designer,
  collaboration, accessibility and packages live in Advanced mode / More tools.

## Highlights in 2.0

- **Scratch-cute block studio** — claymorphism design tokens, springy motion,
  reactive mascot Pip, calm reduced-motion mode, dark mode, high contrast.
- **English, Persian (RTL) and Spanish UI** with Vazirmatn/system fonts.
- **Project tree as blocks** — folders, packages, files with live mirror
  preview and Python-identifier validation (Unicode/Persian names guided).
- **Blockly zelos editor** — 52 blocks in 8 families, typed sockets, examples,
  search (`Ctrl+K`), undo/redo, minimap, full keyboard and ARIA support.
- **Live Python preview** — syntax highlighting, line↔block hover/selection
  mapping, deterministic formatting and sorted imports.
- **Validator** — names, keywords, duplicates, parameters, imports, missing
  symbols, circular imports and entry file, with plain-language EN/FA
  explanations and one-click fixes.
- **Run console** — sandboxed fresh folder per run, streamed output,
  interactive input, Stop, 10s timeout, output cap and friendly mapped
  tracebacks. Run with `Ctrl+Enter`.
- **Export** — exact block-tree mirror, single `.py`, deterministic `.zip`,
  `README.md`, `pyproject.toml`, `requirements.txt`, `.gitignore`,
  `.env.example` for dotenv; CLI `validate` / `export` / `run` / `import` /
  `test`.
- **Importer & round-trip** — CPython AST import for files/folders with
  verbatim Raw Code for unsupported constructs and comments; **500-program
  conformance corpus** covering match, metaclasses, descriptors, properties,
  slots, ABCs, advanced dataclasses, typing, contextlib/functools/itertools,
  walrus, f-string specs, star args and decorator args.
- **Packages & templates** — curated package catalog with safety warnings,
  per-project venv + pip + lockfile, 7 runnable templates with guided tours.
- **Learn & quests** — interactive lessons, quest map with XP, contextual hints.
- **Debugger & tests** — trace-based visual debugger with variables,
  breakpoints, output progress; assert/test blocks; test runner; pytest-ready
  export.
- **Community gallery** — ECDSA-signed official templates verified in-app,
  ratings, local moderation, publishing, remix with lineage.
- **Studio feel** — spring-physics block feedback, 42 px magnetic snap,
  synthesized mutable sound effects, live Pip mascot reactions, living
  background, confetti and reduced-motion parity.
- **Updates** — release manifest + SHA-256 verification in Settings, plus
  platform architecture for Windows NSIS (current-user, WebView2 bootstrapper,
  English/Farsi), Linux `.deb` and macOS `.dmg`.

## Quick start (developers)

```bash
bun install
bun test                 # 150+ automated tests
bun run audit:secrets    # secret scan (also enforced by bun test)
bun run perf:audit       # lightweight performance budget report
bun run build:web        # bundle UI into apps/desktop/dist
bun run serve            # http://localhost:4173
bun run cli -- version   # headless CLI
```

Python 3.10+ is used for codegen verification, importing existing projects,
running code and tests. The desktop shell lives in `src-tauri/` (Tauri 2).

## Install (3.0 release)

Download the installer for your platform from the GitHub Releases page
(`v3.0.0`). On Windows run `Pythonia_3.0.0_x64-setup.exe` (no admin rights
needed; WebView2 is installed automatically if missing). Check
`SHA256SUMS.txt` or use Settings → Updates to verify the installer checksum
before running.

## Verification

Every stage records evidence in [PROGRESS.md](PROGRESS.md): tests, build
output, EN/FA screenshots in `docs/screenshots/`, and known limitations.
See [BUGLOG.md](BUGLOG.md), [docs/quality-report.md](docs/quality-report.md),
[docs/windows-install.md](docs/windows-install.md) and
[docs/release-checklist-2.0.md](docs/release-checklist-2.0.md) (and [1.0 checklist](docs/release-checklist-1.0.md)).

## Honest limitations

- Windows/macOS/Linux installers and clean-install smoke tests run on GitHub
  Actions; this build server has no Rust/Tauri toolchain, so they were not
  executed locally.
- The debugger records a trace and replays it (not live pausing); interactive
  `input()` is not wired into the debug dialog.
- Pytest export is validated via generated config/tests and the built-in test
  runner; `pytest` itself is not installed on the build server.
- Spanish covers the UI; some long-form learning/error content and block labels
  fall back to English.
- Community gallery and moderation are local-device previews (no remote server
  or accounts). Silent in-place auto-update installation is gated on release
  signing keys/secrets; checksum-verified download is complete.
- OS/container-level sandbox enforcement beyond temp folder, minimal
  environment, timeout and output cap is still a planned hardening step.

## Layout

- `packages/core` — IR, validator, codegen, importer, runner, debugger, test
  runner, packages, templates, learning, gallery, updater, CLI, local API
- `apps/desktop` — React/TypeScript UI, design tokens, i18n (EN/FA/ES),
  Blockly editor, a11y helpers
- `src-tauri` — Tauri 2 shell and platform bundle configs
- `docs` — design docs, stage specs, release notes, screenshots
- `scripts` — screenshots, browser e2e flows, signing, release manifest, smoke tests

## License

Open source (see LICENSE).

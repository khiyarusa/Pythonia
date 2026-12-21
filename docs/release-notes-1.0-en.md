# Pythonia 1.0.0 — Release Notes (English)

Pythonia 1.0 turns ideas into real, runnable Python projects by snapping
friendly clay blocks together. A Folder block becomes a real folder, a File
block becomes a real `.py` file, and exported Python mirrors your block tree
exactly — same folders, same files, same names.

## Highlights

- **Project tree as blocks** — folders, packages and files with live mirror
  preview and Python-identifier validation (English + Persian names).
- **Blockly zelos editor** — 52 blocks across Data, Classes & Objects,
  Advanced Python, Modules & Imports, Text & Numbers, Flow, Input & Output,
  Testing and Raw Code, with typed sockets, EN/FA labels, examples, search
  (Ctrl+K), undo/redo, fit-to-view and a minimap.
- **Live Python** — deterministic code generation with syntax highlighting and
  line-to-block hover/selection mapping; block-tree structure always matches
  exported code.
- **Validator with one-click fixes** — names, keywords, duplicates, parameters,
  missing internal modules, missing symbols, circular imports, entry file;
  plain-language EN/FA explanations.
- **Runner & friendly errors** — fresh sandbox folder per run, streamed
  stdout/stderr, interactive input, Stop, timeout, output cap and plain-word
  explanations for common Python exceptions mapped back to blocks.
- **Export** — exact project mirror, single-file `.py`, deterministic `.zip`,
  generated `README.md`, `pyproject.toml`, `requirements.txt`, `.gitignore`,
  `.env.example` when `python-dotenv` is used; CLI `validate`, `export`, `run`,
  `import`, `test`.
- **Importer & round-trip** — CPython AST-based import for files and folders.
  Supported constructs become real blocks/IR; unsupported code and comments
  are preserved verbatim as Raw Code blocks. Round-trip conformance is verified
  by normalized Python AST comparison across 62 tricky snippets + generated
  projects.
- **Packages & environments** — curated catalog with EN/FA safety warnings,
  per-project venv under `~/.pythonia/venvs`, pip install with lockfile from
  `pip freeze`, previous-lock rollback metadata, and project dependency export.
- **Template gallery** — 7 runnable templates with code previews and guided
  tours.
- **Learn & quests** — 5 interactive lessons, a 4-quest/12-task map with 205 XP,
  persistent progress and a contextual hint bar.
- **Debugger & tests** — trace-based visual debugger with variables, output
  progress, breakpoints and mapped friendly errors; assert/test blocks, sample
  test file generator, sandboxed test runner, pytest-ready `pyproject.toml`
  config and README test section.
- **Community gallery** — ECDSA P-256 signed official templates with in-app
  signature verification, ratings, local moderation reports, publishing,
  remix with fresh IDs and lineage tracking. Community data stays on this
  device.
- **Accessibility & languages** — English, Persian (RTL) and Spanish UI
  (third language; some long-form content falls back to English), skip link,
  single main landmark, modal focus traps, Escape-to-close with focus restore,
  keyboard search/run shortcuts, live regions, ARIA labels and high-contrast
  styles.
- **Release engineering** — Tauri 2 desktop shell, NSIS current-user installer
  config with Farsi/English languages and WebView2 bootstrapper, Linux `.deb`
  and macOS `.dmg` release configs, CI + release workflows, update manifest
  with SHA-256 verification and in-app Updates settings.

## Verification

- 168 automated tests (unit, conformance, deterministic fuzz/mutation/property,
  CLI, server robustness) plus real-browser EN/FA/ES flows for every stage.
- 64 screenshots under `docs/screenshots/`.
- Known limitations are listed honestly in `PROGRESS.md`, `BUGLOG.md`,
  `docs/quality-report.md` and `docs/windows-install.md` — including trace-replay
  debugging, pytest export validated via the built-in harness (pytest is not
  installed on the build server), Spanish long-form content fallback, local-only
  community preview, and remote-only Windows/macOS/Linux installer builds.

## Install

1. Download the installer for your platform from this release.
2. Optional but recommended: compare its SHA-256 with `SHA256SUMS.txt` (or pick
   the file in Pythonia → Settings → Updates to verify it in-app).
3. Windows: run `Pythonia_1.0.0_x64-setup.exe` (current user, no admin needed;
   WebView2 is installed automatically if missing). Silent: `setup.exe /S`.

## Checksums and update manifest

`SHA256SUMS.txt` lists every artifact and `update.json`. Pythonia's Settings →
Updates reads `update.json` to check for newer versions and verify downloads.

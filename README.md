# Pythonia

Build real Python projects without knowing how to program. Drag cute blocks:
a Folder block becomes a real folder, a File block becomes a `.py` file,
and inside each file you snap together classes, functions, loops and logic
while watching the exact Python code appear live beside your blocks. Export
and you get precisely the project you built — same folders, same files, same
code — ready to run.

- Scratch-cute, play-dough UI; English first, full Persian RTL
- Windows 10/11 desktop app (Tauri 2 shell, React/TypeScript UI, framework-free TypeScript engine)
- Live code preview, live run console, friendly errors in plain language
- Import an existing Python project and see it as blocks (round-trip)
- Templates: CLI tool, web API, Telegram bot, data script, game, automation
- Open source

Runs on Windows, macOS and Linux, installs its own prerequisites, and feels
alive: springy blocks, a reactive mascot, animated everything — with a calm
reduced-motion mode when you want quiet.

## Quick start

```bash
bun install
bun test                 # core + UI unit tests
bun run build:web        # bundle the UI into apps/desktop/dist
bun run serve            # http://localhost:4173
bun run cli -- version   # headless CLI
```

Python 3.10+ is used for codegen verification, importing existing projects and
running exported code. The desktop shell lives in `src-tauri/` (Tauri 2) and is
built in CI on Linux and Windows.

## Layout

- `packages/core` — IR, validator, codegen, importer, runner, templates, CLI, local API
- `apps/desktop` — React/TypeScript UI, design tokens, EN/FA dictionaries, Blockly workspace
- `src-tauri` — Tauri 2 native shell
- `docs` — design docs, stage specs, screenshots
- `scripts` — screenshots, icons and verification helpers

## Verification

Every stage records evidence in [PROGRESS.md](PROGRESS.md): tests, build output,
EN/FA screenshots in `docs/screenshots/`, and known limitations. Heavy desktop
builds run on GitHub Actions (`.github/workflows/ci.yml`).

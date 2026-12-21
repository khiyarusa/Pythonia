# Changelog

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

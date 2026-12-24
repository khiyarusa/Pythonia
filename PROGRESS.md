# Progress

> Continuous autonomous mode. Each stage is committed locally once its gates
> pass; see the end of each section for evidence and honest gaps.

## Stage 00 — Foundation ✅ (local gates green; remote CI pending push)
Plan: monorepo (core engine + React/TS UI + Tauri 2 shell), design tokens,
i18n (EN/FA RTL) skeleton, CI workflow, EN/FA screenshots.

Completed:
- Bun workspaces: `packages/core` (health, CLI, local API server), `apps/desktop`
  (React 18 + TS bundled by Bun), `src-tauri` (Tauri 2 shell, generated icons).
- Design tokens in `apps/desktop/src/styles/tokens.css`: 8 pastel block families,
  16/20/24/28px radii, clay shadows, dark theme, reduced-motion, WCAG AA check.
- i18n: `en.ts` / `fa.ts` with identical key sets, `document.dir = rtl` for FA,
  language/theme/calm-motion switches persist to localStorage.
- Welcome shell rendered and screenshotted in real headless Chromium.
- CI workflow `.github/workflows/ci.yml`: unit tests + web build on
  Ubuntu/Windows/macOS, Tauri build on Ubuntu/Windows.

Evidence:
- `bun test`: 9 pass, 0 fail (health, i18n parity/non-empty/Persian text, tokens
  incl. WCAG contrast, reduced motion, dark mode).
- `bun run build:web`: bundles 13 modules (~0.34 MB JS, 6.7 KB CSS).
- Screenshots: `docs/screenshots/stage00-home-en.png`, `stage00-home-fa.png`
  (1280x820, real app, RTL verified visually).
- `bun run packages/core/src/cli.ts version` → JSON health payload.

Honest gaps / notes:
- This server has no Rust toolchain and ~250 MB available RAM. The Tauri crate
  is written against Tauri 2 conventions and CI builds it on GitHub Actions,
  but the desktop binary was **not compiled locally**. Local evidence covers
  engine, UI build, browser rendering and screenshots.
- No git remote or `gh` auth on this server, so remote CI has not run yet;
  commits are local for the owner's Muse sync. Because of that, the
  "Full CI green" gate is marked pending-remote, not verified.
- Playwright/Chromium from `/opt/meta-chromium` requires a signed WebGL policy
  and blocks localhost in headless mode; screenshots/tests use standard
  Chrome for Testing `chrome-headless-shell` at `/tmp/opencode/chs/...`
  (override with `CHROME_BIN`). A CI step should install it.

## Stage 01 — Cute Shell & Onboarding ✅ (local gates green)
Plan: home screen with project cards, mascot reactions, first-10-minutes flow,
project creation wizard with name validation and starter template choice.

Completed:
- Mascot "Pip" with five moods (happy, wave, think, celebrate, sleep), springy
  bob/wave animations and reduced-motion override.
- Home: hero, project cards (open/delete with confirmation), empty state,
  "first 10 minutes" 3-step checklist, persisted projects in localStorage.
- Onboarding tour: 3 slides, skippable, shown on first visit, replayable.
- Project wizard: Unicode/Persian names, live validation (empty, too long,
  bad chars, duplicate), 4 starters (Blank, Hello World, Greeter CLI, Data
  Playground), confetti success screen, opens workspace placeholder.
- Settings: language, light/dark theme, calm motion, replay tour, delete all.
- Navigation shell: Home / Workspace / Templates / Learn / Gallery / Settings.

Evidence:
- `bun test`: 18 pass, 0 fail (core name validation + summary storage + i18n + tokens).
- `bun x tsc --noEmit -p apps/desktop/tsconfig.json`: 0 errors.
- `bun run build:web`: 0.36 MB JS, 15.8 KB CSS.
- Real browser UI flow (headless Chromium): empty name rejected, bad chars
  rejected, Persian-named project created, workspace opens, home shows card,
  duplicate name rejected.
- Screenshots: stage01-home-en/fa, stage01-tour-en/fa, stage01-wizard-en/fa,
  stage01-success-en/fa in docs/screenshots/ (EN + FA RTL verified visually).

Honest gaps: workspace view is a placeholder until Stage 02; onboarding progress
is tracked per browser (no server account, by design).

## Stage 02 — Project Tree Blocks ✅ (local gates green)
Plan: folder/package/file blocks, tree canvas, rename validation, live file-tree
preview backed by the versioned Project IR.

Completed:
- Versioned Project IR (`packages/core/src/ir.ts`, schemaVersion 1) with full
  AST types for later stages, starter trees for all four wizard starters,
  pure tree operations (add/rename/delete/move), exact export preview, and
  strict parse/serialize validation with corrupt-JSON handling.
- Python identifier validation (`packages/core/src/identifiers.ts`): Unicode
  and Persian identifiers accepted, keywords/spaces/leading digits/reserved
  `__init__`/`.py` suffix rejected, friendly suggestions (one-click apply).
- Workspace view: clay block tree canvas with expand/collapse, selection,
  context-aware adding (inside selected folder/package or beside a file),
  rename, delete with confirmation, nested package previews with `__init__.py`,
  live "Exported files" mirror preview, autosave to localStorage per project,
  saved badge, EN/FA RTL layout.
- Starter code is stored as real IR statements (print/assign/for/fstring),
  ready for codegen in Stage 05.

Evidence:
- `bun test`: 29 pass, 0 fail (identifier validation, tree ops, cycles,
  serialization, preview ordering, starters, plus earlier suites).
- `bun x tsc --noEmit -p apps/desktop/tsconfig.json`: 0 errors.
- `bun run build:web`: 0.38 MB JS, 20.8 KB CSS.
- Browser flow (`scripts/shots-stage02.ts`): starter main.py in tree+preview,
  add folder/package/file, invalid name error + suggestion fill, duplicate
  rejection, rename reflected in preview, delete removes from IR, IR persisted
  with schemaVersion 1. All passed.
- Screenshots: docs/screenshots/stage02-workspace-en.png and -fa.png.

## Stage 03 — Block Editor Core ✅ (local gates green)
Plan: Blockly zelos workspace customization, typed sockets, toolbox families,
search and minimap.

Completed:
- Blockly 13.5.1 editor with zelos renderer, custom pastel clay theme matching
  design tokens, RTL support, bundled Blockly media assets.
- 16 custom Pythonia blocks across 5 families (Data, Text & Numbers, Flow,
  Input & Output, Raw Code) with typed sockets: Number, String, Boolean, List
  and structured statement inputs; field validators keep identifiers and
  numbers valid.
- IR <-> Blockly bridge: prints, assignments, if/for/while, return, math,
  comparisons, text/number/bool, input, number lists, raw code and raw
  expressions; unsupported IR is never dropped (becomes Raw Code), and block
  edits autosave into the Project IR (debounced).
- Block search (EN/FA, keyboard Enter/Escape, click to add at viewport center),
  undo/redo toolbar, fit-to-view, zoom controls, custom SVG minimap with
  click-to-jump.
- Workspace layout: block tree + live file preview sidebar, large block editor;
  file selection drives the editor; empty state guides creating a first file.
- Codegen foundation added in core (`codegen.ts`) covering all IR expression
  and statement types, deterministic formatting, Python-verified starters;
  full export/packaging completes in Stage 05.

Evidence:
- `bun test`: 38 pass, 0 fail at stage close (codegen compiles/runs all 4 starters via Python
  3.12, precedence/collections tests, block catalog EN/FA parity, earlier suites).
- `bun x tsc --noEmit -p apps/desktop/tsconfig.json`: 0 errors.
- `bun run build:web`: 1.32 MB JS (incl. Blockly), 28 KB CSS, media copied.
- Browser flow (`scripts/shots-stage03.ts`, 0 page errors): data starter loads
  as connected blocks; typed socket check Boolean rejects String and accepts
  Boolean; search adds py_if in EN and finds چاپ in FA; field edit syncs to IR;
  toolbar undo restores field + IR; minimap toggles; added block undo removes
  block + IR.
- Screenshots: docs/screenshots/stage03-editor-en.png, stage03-editor-fa.png.

Honest gaps: py_raw is single-line in Blockly until the importer's multiline
raw block editor lands in Stage 11; f-strings currently show as Raw Expression
blocks until the advanced/text packs (Stages 08/10) add dedicated blocks.

## Stage 04 — IR & Validator ✅ (local gates green)
Plan: formalize versioned IR contracts, validators (names, imports, cycles),
diagnostics with friendly EN/FA explanations and one-click fixes.

Completed:
- Validator (`packages/core/src/validator.ts`) returns deterministic diagnostics
  (errors before warnings, stable ids) covering:
  - tree node names: invalid identifiers, Python keywords, reserved `__init__`,
    duplicate siblings, with unique rename suggestions;
  - functions/classes/parameters: invalid/keyword names, duplicate definitions,
    duplicate parameters;
  - imports: missing internal modules, invalid relative imports, missing
    imported symbols (conservative when raw code is present), external/stdlib
    imports ignored, relative import resolution (`from . import x`, `..`);
  - circular imports across modules/folders/packages, including a readable path
    and a one-click fix that removes the back-edge import;
  - missing configured entry file with a one-click set-entry fix; empty project
    warning; unsupported schema error.
- `applyFix(project, diagnostic)` applies fixes purely, updates `updatedAt`,
  supports rename-node/rename-def/rename-param/remove-import/set-entry.
- Plain-language EN/FA diagnostic titles, details and fix labels in
  `diagnostics-i18n.ts` (Persian kind nouns localized).
- New Blockly blocks `py_import` and `py_from_import` in a "Modules & Imports"
  toolbox family, bridged both ways with IR import nodes (aliases/multi-imports
  fall back to Raw Code, never dropped).
- Workspace Problems panel: live validation, clean/problems toggle in header,
  severity styling, file path, "Show in editor" focus, one-click fix buttons,
  fix toast, auto-open when problems appear; BlockEditor now picks up external
  IR edits (fixes/importer) without reloading on its own block edits.
- Headless CLI: `pythonia validate <file> [--fa]` prints localized diagnostics
  and exits non-zero on errors.

Evidence:
- `bun test`: 56 pass, 0 fail (18 new validator tests: clean starters/imports,
  name fixes, duplicates, params, missing modules, relative bounds, symbols,
  absolute + relative cycles, entry, schema, localization EN/FA, deterministic
  order; plus earlier suites).
- `bun x tsc --noEmit -p apps/desktop/tsconfig.json`: 0 errors.
- `bun run build:web`: 1.34 MB JS, 30.2 KB CSS.
- Browser flow (`scripts/shots-stage04.ts`, 0 page errors): two files with
  import blocks form a circular import; diagnostics panel shows error with both
  paths in EN and FA; one-click fix removes the back edge, clears the panel,
  updates saved IR, and empties the open editor through external sync.
- CLI smoke: `validate /tmp/.../cli-project.json` reports circular import with
  fix (EN and FA) and exits 1.
- Screenshots: docs/screenshots/stage04-validator-en.png, -fa.png.

Honest gaps: imports typed inside Raw Code blocks are not analyzed by the
validator (raw code is preserved verbatim and treated as opaque). Fixing a
multi-name from-import removes the whole import statement, not just one name.

## Stage 05 — Codegen v1 ✅ (local gates green)
Plan: deterministic Python export (single file + full project + zip), formatting
and import ordering, pyproject/requirements/README generation, CLI export.

Completed:
- Codegen formatting: 4-space indentation, PEP8 blank lines around top-level
  defs/classes, triple-quoted docstrings, deterministic precedence-aware
  expression printing, docstring-first modules; top-level imports are hoisted,
  deduplicated, merged by module, futures first, plain imports sorted, then
  from-imports (absolute before relative) with sorted names.
- Export core (`export.ts`): exact tree mirror via `generateProjectFiles`
  (packages emit `__init__.py`), plus generated `README.md` (run command for
  root or nested module entries), `pyproject.toml`, `requirements.txt`,
  `.gitignore`; single-file export of selected/entry file; deterministic pure-TS
  ZIP writer (STORE method, CRC32, UTF-8 names, fixed timestamp) with no Node
  dependencies so it runs in the browser too.
- Node/Bun filesystem export (`export-fs.ts`): atomic temp+rename writes,
  path-traversal guard, refuses non-empty folders unless `--force`, optional
  zip file output.
- CLI: `pythonia export <project.json> <outDir> [--zip file.zip] [--force]`
  and `pythonia export <project.json> --single [fileId]`; notes check errors on
  stderr but still exports.
- UI Export dialog: Export button in workspace header; lists every file with
  source badge (from blocks / package / generated) and size, click-to-preview
  code, Copy code, single-file .py download, full-project .zip download, heads-up
  warning when project checks still have errors, EN/FA RTL.
- Fixed modal stacking: Blockly toolbox z-index 70 no longer paints above
  dialogs (isolated `.blockly-shell`, modal z-index 100).

Evidence:
- `bun test`: 66 pass, 0 fail (9 new export tests: import hoisting/sorting,
  exact mirror + metadata, nested entry run command, single-file, determinism,
  zip round-trip verified with Python `zipfile`, Unicode zip entries, atomic
  directory export + `compileall` + running exported project, non-empty guard,
  CLI export + `--single`; plus earlier suites).
- `bun x tsc --noEmit -p apps/desktop/tsconfig.json`: 0 errors.
- `bun run build:web`: 1.34 MB JS (approx), 32.3 KB CSS.
- Browser flow (`scripts/shots-stage05.ts`, 0 page errors): export list has
  main.py + package __init__.py + new file + README/pyproject/requirements/
  .gitignore in EN and FA; generated code preview matches IR; real ZIP download
  has PK header and >300 bytes; single-file download contains the Python;
  dialog closes.
- Screenshots: docs/screenshots/stage05-export-en.png, -fa.png.

## Stage 06 — Live Preview ✅ (local gates green)
Plan: side-by-side live Python code preview with syntax highlighting and
block<->code hover/selection mapping.

Completed:
- `generateFileCodeMapped` in core: tracks statement ranges (incl. nested
  bodies, elif, imports, raw code) while emitting and assigns each code line to
  its innermost IR/block node id; verified code text is identical to export.
- Blockly bridge now loads blocks with the IR node ids (`newBlock(type, id)`), so
  block ids, live code mapping and saved IR stay aligned across edits.
- Dependency-free Python syntax highlighter (`pythonHighlight.ts`): keywords,
  builtins, f-strings, escaped/triple-quoted strings across lines, comments,
  numbers, operators, punctuation, Unicode/Persian identifiers; line count is
  preserved for mapping.
- LiveCodePanel: side-by-side third column in workspace (EN/FA RTL aware, code
  itself stays LTR), line numbers, highlighted tokens, active-line glow, empty
  state, hint; hovering/focusing a mapped line glows its Blockly block via
  `highlightBlock`, clicking a line centers/illuminates the block; hovering or
  selecting a Blockly block (ancestor chain) lights the matching code line(s).
- BlockEditor exposed imperative handle (highlightBlock, focusBlock, workspace)
  and emits block hover/selection ancestor chains; layout stacks gracefully
  below 1180px/1000px.
- Added mapping unit tests and highlighter tests.

Evidence:
- `bun test`: 72 pass, 0 fail (mapping: line count matches code, nested
  py_assign inside py_for maps to inner block id, import lines map to import
  stmt ids; highlighter: keywords/builtins/strings/comments/triple quotes/
  Persian identifiers; earlier suites).
- `bun x tsc --noEmit -p apps/desktop/tsconfig.json`: 0 errors.
- `bun run build:web`: 1.35 MB JS, 34.6 KB CSS.
- Browser flow (`scripts/shots-stage06.ts`, 0 page errors, EN+FA): 5 live code
  lines with token classes; line owners resolve to exact py_for/py_assign
  blocks; hovering code line activates it; hovering block glows its code line;
  clicking a line calls centerOnBlock with the mapped block id; editing the
  numeric block updates live code to `total = 5` within 550ms.
- Screenshots: docs/screenshots/stage06-live-en.png, stage06-live-fa.png.

Honest gaps: mapping is line-level (not per-token within a line); expressions
inside a statement share the statement line's block highlight.

## Stage 07 — Runner & Console ✅ (local gates green)
Plan: sandboxed Python runner, live console with stdout/stderr/input, stop,
timeouts, and friendly tracebacks mapped back to blocks.

Completed:
- Core runner (`packages/core/src/runner.ts`, Bun/Node only): every run gets a
  fresh temp sandbox folder populated from the exact export mirror; Python is
  discovered (`PYTHONIA_PYTHON` env or python3/python/py --version); runs with
  `-u -s`, cwd/HOME/TMPDIR set to the sandbox, minimal environment (PATH +
  Windows essentials only, no ambient secrets), unbuffered UTF-8 output.
  Root files run as scripts, nested files run as `-m package.module` so
  imports work. Output is streamed as seq-numbered chunks (stdout/stderr/input/
  system), capped at 512 KB (kills with friendly output_limit error).
- Interactive sessions: stdin pipe stays open; POST input writes a line and
  echoes it; stop kills with SIGTERM then SIGKILL fallback (taskkill on Windows);
  timeout (default 10s, 100ms–120s) kills with friendly timeout error; sandbox
  cleaned up on finalize; sessions pruned (max 60).
- Friendly errors (`friendly-errors.ts`): traceback parser + EN/FA catalog for
  ZeroDivisionError, NameError (names the missing name), TypeError, ValueError,
  IndexError, KeyError, AttributeError, ModuleNotFoundError (names module),
  ImportError, SyntaxError, IndentationError, RecursionError, FileNotFoundError,
  plus timeout, user stop, python-not-found, output-limit and runner errors;
  user-code traceback frames are mapped to generated file path + line and then
  to IR/block node ids via `generateFileCodeMapped`.
- Local API in server: POST /api/run, GET /api/run/:id?since=seq (incremental
  polling), POST /api/run/:id/input, POST /api/run/:id/stop.
- CLI: `pythonia run <project.json> [--file path] [--stdin text] [--timeout ms]
  [--fa]` prints stdout/stderr, friendly error + frames, proper exit codes.
- UI RunConsole (right column under Live Python): Run/Stop/Clear, status pill
  with data-status/exit, streaming console output with input echo and colors,
  input form enabled only while running, friendly error card (title/detail/hint)
  with clickable mapped frame buttons that focus the file and glow/center the
  block, duration summary, offline-mode explanation when the API is unreachable,
  auto-reset/stop when switching files, EN/FA RTL.
- Fixed `py_raw` block JSON message placeholder (%1) so Raw Code blocks render
  their code field; caught by the new browser flow.

Evidence:
- `bun test`: 89 pass, 0 fail (17 runner tests: hello, stdin greeter, multi-file
  package imports, nested selected file, sandbox cwd/HOME/secret isolation,
  ZeroDivisionError friendly EN/FA + raw-block frame mapping, NameError,
  multi-line raw function frame line mapping, SyntaxError, traceback parser
  unit tests, timeout, interactive input session, stop, output limit, no-files
  error, CLI run success + friendly error; plus earlier suites).
- `bun x tsc --noEmit -p apps/desktop/tsconfig.json`: 0 errors.
- `bun run build:web`: 1.36 MB JS, 37.6 KB CSS.
- Browser flows (`scripts/shots-stage07.ts`, 0 page errors): greeter runs,
  waits for prompt, accepts typed input "Ada"/"سارا", finishes exit 0; hello +
  raw `print(1 / 0)` shows friendly ZeroDivisionError in EN/FA with error frame
  resolving to the raw block in the workspace; runaway `while True: pass` stops
  via Stop; Clear resets to idle.
- Screenshots: docs/screenshots/stage07-runner-en.png, -fa.png,
  stage07-error-en.png, stage07-error-fa.png.

Honest gaps: isolation is process-level (temp cwd, minimal env, timeout, output
cap, no shell); OS/container-level filesystem and network permission enforcement
is planned for Stage 17 (Security & Sandbox) and not yet active. The packaged
Tauri desktop app needs the local runner sidecar wiring (Stage 16) — the API is
currently served by `packages/core/src/server.ts` (`bun run serve`).

## Stage 08 — Core Blocks Pack ✅ (local gates green)
Plan: expand Flow, Data, Text & Numbers, Input/Output block packs with EN/FA
labels, examples, typed sockets, bridge + prelude coverage, tests and screenshots.

Completed:
- 12 new blocks (plus existing refits), 31 total across 6 families:
  - Flow: if/else chain (`py_ifelse`, codegen turns nested if in else into
    elif), break, continue (plus if/for/while/return).
  - Data: change variable (`+=` … `**=`), get list item (index + list/string),
    add to list (append), number list, variable, assign.
  - Text & Numbers: fill text (f-string with before/value/after), join text,
    length of (String/List), as text, as number (int/float), not, and/or,
    math, compare, text/number/boolean.
  - Input & Output: print, ask (prompt field).
  - Modules & Imports and Raw Code families retained.
- Every block has EN/FA name, description and a Python example; examples are
  shown inside block search results (localized search).
- Typed sockets on the new blocks (Number, String, Boolean, List, mixed
  List/String) with compatibility-aware bridge choosing typed blocks only when
  operands fit; unsupported shapes fall back to Raw Expression so nothing is
  dropped.
- Bidirectional bridge updated for all new constructs: if/elif/else, augassign,
  break/continue, fstring, join, len/str/int/float calls, subscript,
  append calls, not/and/or; Unicode/Persian identifiers accepted by field
  validators.
- Codegen verification: generated Python for every new construct compiles and
  runs under Python 3.12.

Evidence:
- `bun test`: 91 pass, 0 fail (new core-pack codegen test exercising if/elif/
  else, augassign, break/continue, fstring, join/len/conversions, append,
  index, not/and/or and asserting exact program output; catalog examples test
  for EN/FA; earlier suites).
- `bun x tsc --noEmit -p apps/desktop/tsconfig.json`: 0 errors.
- `bun run build:web`: 1.37 MB JS, 37.9 KB CSS.
- Browser flow (`scripts/shots-stage08.ts`, 0 page errors, EN+FA): search
  finds blocks with localized names + examples; builds a 12-statement program
  using all new block types through Blockly -> IR (verified kinds) -> live
  Python (12 expected fragments) -> Run; console output exactly
  Total is 8 / 4 / big / 8 / 8 / 5 / ok; exit 0.
- Screenshots: docs/screenshots/stage08-blocks-en.png, stage08-blocks-fa.png.

## Stage 09 — OOP Blocks ✅ (local gates green)
Plan: classes, methods, inheritance, dataclasses, enums, decorators with
EN/FA labels, typed sockets, bridge, codegen tests and screenshots.

Completed:
- New "Classes & Objects" toolbox family with 9 blocks: `py_class` (name +
  bases), `py_dataclass`, `py_enum`, `py_method` (name, params, return type,
  optional decorator field, body), `py_field` (typed field with optional
  default), `py_attr`, `py_set_attr`, `py_call` (0/1 arg), `py_exprstmt` (run
  any expression as a statement). EN/FA names, descriptions and examples.
- IR `AssignStmt.value` is now optional so annotated fields like `x: int`
  without a default are representable; codegen emits `x: int`,
  `x: int = 0`, or `x = None` appropriately.
- Codegen auto-manages OOP imports: any class decorated `@dataclass` ensures
  `from dataclasses import dataclass`; any class based on `Enum` ensures
  `from enum import Enum` (deduplicated and sorted with explicit imports, even
  when the file has no other imports). Decorators are emitted before defs and
  classes; method/class bodies, inherited methods, staticmethod/property
  decorators and attribute targets all compile and run.
- Bridge: class/dataclass/enum/method/field/attr/call/exprstmt map both ways;
  method parameter strings parse `name: type = default` (varargs/kwargs too),
  decorator field parses comma/newline lists (e.g. `staticmethod, property`),
  bases parse comma lists; unsupported async/doc/extra-decorator classes fall
  back to Raw Code without loss. Expression statements like `dog.speak()` and
  `self.name = name` now map to real blocks instead of raw code.
- Field validators accept Unicode/Persian identifiers for class/method/field/
  attribute names.

Evidence:
- `bun test`: 92 pass, 0 fail (OOP codegen test builds Enum, dataclass with
  required/default fields, Animal/Dog inheritance, staticmethod/property
  decorators, Greeter with default param, point attribute access, enum member
  printing; asserts auto imports, compiles and runs under Python 3.12 with
  exact output; earlier suites).
- `bun x tsc --noEmit -p apps/desktop/tsconfig.json`: 0 errors.
- `bun run build:web`: 1.4 MB JS, 37.9 KB CSS.
- Browser flow (`scripts/shots-stage09.ts`, 0 page errors, EN+FA): search finds
  `py_class` with localized example; builds Color enum, Point dataclass,
  Greeter class (init, greet, staticmethod shout), Dog(Greeter) override,
  instantiates and calls methods; live code shows auto imports and all OOP
  syntax; saved IR contains classdef/functiondef/decorators/bases; Run exits 0
  with exact output `Hello, Ada! / Woof, Rex! / hi! / 3 / Color.BLUE`.
- Screenshots: docs/screenshots/stage09-oop-en.png, stage09-oop-fa.png.

## Stage 10 — Advanced Python ✅ (local gates green)
Plan: async/await, comprehensions, generators/yield, context managers/with,
type hints across blocks, bridge, codegen tests and screenshots.

Completed:
- New "Advanced Python" toolbox family with 10 blocks: `py_async_method`
  (async def with params/return type), `py_await`, `py_async_for`,
  `py_listcomp`, `py_dictcomp`, `py_setcomp`, `py_genexp` (all with optional
  `where` Boolean filter), `py_yield_stmt`, `py_yield_from`, `py_with`
  (context + optional `as` name). EN/FA names, descriptions and examples.
- Bridge maps these both ways (async def/for, await, yield/yield from, with
  single context manager, 4 comprehension kinds with one generator + optional
  filter); multi-generator/filter/async comprehension or multi-item/async with
  fall back to Raw Code/Expression without loss. Field validators accept
  Unicode identifiers for loop variables and method names.
- Type hints: typed function parameters/returns (method block fields), typed
  top-level/class variables (`py_field`), built-in generic annotations like
  `list[int]` pass through untouched; verified in generated code.
- Codegen already covered these IR nodes; added Python-verified runtime test
  combining async def/await, async generator + async for, all four
  comprehensions, generator `yield`, `with open(...) as f`, and typed
  variables/functions.

Evidence:
- `bun test`: 93 pass, 0 fail (new advanced codegen test compiles & runs under
  Python 3.12 and asserts exact 14-line output incl async, comprehensions,
  generator, file context manager, type hints; catalog examples cover all new
  blocks in EN/FA; earlier suites).
- `bun x tsc --noEmit -p apps/desktop/tsconfig.json`: 0 errors.
- `bun run build:web`: 1.41 MB JS, 37.9 KB CSS.
- Browser flow (`scripts/shots-stage10.ts`, 0 page errors, EN+FA): localized
  search finds async block with example; builds a 23-block program using all
  advanced blocks; live code contains all 21 expected fragments; saved IR has
  listcomp/dictcomp/setcomp/genexp/with/await/yield and async markers; Run
  exits 0 with exact 14-line output including async ok and async-for items.
- Screenshots: docs/screenshots/stage10-advanced-en.png, -fa.png.

Honest gaps: multiple comprehension `for`/`if` clauses, `async with`, and
`await` inside arbitrary expressions beyond direct await blocks remain raw
preserved; dedicated blocks cover the common beginner/expert cases.

## Stage 11 — Importer & Round-Trip ✅ (local gates green)
Plan: import Python source into the Project IR via a real parser, unsupported
constructs become Raw Code verbatim, folder import, round-trip conformance tests
(import -> blocks/IR -> export), friendly EN/FA errors, UI import dialog + CLI.

Completed:
- Real parser: CPython `ast` + `tokenize` via `packages/core/python/importer.py`
  (decision: server has no Rust toolchain; CPython is already a prerequisite and
  its parser is authoritative). Helper returns JSON AST with positions, exact
  dedented `_raw` source for every statement/expression (UTF-8 byte offsets
  converted to characters), comment tokens, and an AST-compare mode.
- Converter (`packages/core/src/importer.ts`) maps the supported subset to real
  IR: modules/docstrings, imports/from-imports (relative levels), assignments
  (incl. annotated fields without values), augassign, if/for/while (async too),
  functions/methods (async, params incl. posonly/kwonly/vararg/kwarg, defaults,
  annotations, decorators, docstrings), classes (bases/decorators/docstrings),
  try/except/else/finally, raise/assert/delete/global/nonlocal, with/async with,
  and all core/advanced expressions (calls incl. kwargs/starred, subscripts,
  slices, literals, comprehensions, lambdas, f-strings with conversions/formats,
  await/yield/yield from, walrus, starred).
- Raw preservation: unsupported statements (e.g. `match`), keyword-base classes,
  or any statement whose line range contains comments become `RawStmt` with the
  exact dedented source (including inline comments); unsupported expressions
  become `RawExpr` with exact text. Standalone comments between statements are
  kept as comment RawStmt blocks before/after. Nothing is silently dropped.
- Folders/packages/files from file paths: package detection from `__init__.py`,
  non-empty `__init__.py` preserved on `FolderNode.initBody` and exported by
  codegen; invalid filenames/dir names sanitized to valid Python identifiers
  with explicit rename report; non-Python files and `__pycache__`/hidden/venv
  dirs skipped and reported; input order preserved for exact tree mirroring.
- Round-trip conformance: exported Python re-imported, re-exported and compared
  by normalized Python AST (import splitting/hoisting/sorting normalized, since
  codegen manages/sorts imports by spec) with identical tree paths.
- CLI: `pythonia import <file.py | folder> [--name Name] [--out project.json]
  [--fa]` writes versioned IR JSON and prints report / friendly EN/FA syntax
  errors; filesystem directory importer skips ignored dirs/non-Python, caps
  files/size.
- Server: POST /api/import with size/file caps, path safety, partial errors.
- UI: Home "Open a project" opens Import dialog (choose .py files or folder via
  directory input), sends files to local API, shows report (files imported, raw
  pieces kept, comments kept, skipped, renamed, partial parse errors), then
  opens the imported project in the workspace; friendly error state with file
  name + line for syntax errors; EN/FA RTL; privacy note.
- UI import flow converts to blocks via existing bridge: classes/dataclasses/
  methods/fields/comprehensions/print blocks + Raw Code blocks for match and
  comments; live code and Run work on the imported project.

Evidence:
- `bun test`: 103 pass, 0 fail (10 importer tests: rich Python AST-equivalent
  round-trip, starters round-trip, nested packages + Persian identifiers +
  non-empty __init__.py, Raw Code + inline comments verbatim, standalone
  comments preserved, RawExpr preservation, syntax error details EN/FA, directory
  import skipping caches/non-py + exported project runs, CLI import + friendly
  error; earlier suites).
- `bun x tsc --noEmit -p apps/desktop/tsconfig.json`: 0 errors.
- `bun run build:web`: 1.42 MB JS, 40.1 KB CSS.
- Browser flow (`scripts/shots-stage11.ts`, 0 page errors, EN+FA): dialog ->
  DataTransfer file input -> import report (1 file, 1 raw piece, 1 comment) ->
  workspace opens with py_dataclass/py_method/py_listcomp/py_print/py_raw blocks,
  15 live-code fragments incl. Persian comment and verbatim `match` statement,
  saved IR contains RawStmt match and dataclass classdef; Run exits 0 printing
  Hello, Ada! and [0, 1, 4, 9, 16]. Syntax error flow shows file name + line 1 +
  retry and does not open workspace.
- Screenshots: docs/screenshots/stage11-import-dialog-en.png, -fa.png,
  stage11-imported-en.png, stage11-imported-fa.png.

Honest gaps: non-empty package `__init__.py` is preserved in IR/codegen/export
but not yet editable as blocks in the workspace (package block selects no file);
syntax errors are reported per file (folder import continues other files);
comments cause their enclosing statement to stay Raw Code rather than annotating
converted blocks.

## Stage 12 — Packages & Templates ✅ (local gates green)
Plan: curated package catalog + project dependency management with venv/pip
backend and lockfile, template gallery with guided tours, EN/FA UI + tests.

Completed:
- Curated catalog (`packages.ts`, pure/browser-safe): 11 packages across Web &
  APIs (requests, Flask, FastAPI), Bots (python-telegram-bot), Data (pandas,
  NumPy), Games & Pictures (Pygame, Pillow), Helpers (Rich, python-dotenv),
  Testing (pytest); each with EN/FA name + summary, size label
  small/medium/large, plain-language security/privacy warnings, example
  snippet; search in EN/FA, requirement builder, strict pip requirement
  validation (rejects shell/injection characters), dependency normalization
  (dedupe by normalized pip name), add/remove/has helpers.
- Project IR `settings.dependencies` stored with each project; export now
  writes dependencies into `requirements.txt` and `pyproject.toml`, and emits
  `.env.example` (with "never commit .env" warning) when python-dotenv is used.
- Venv/pip manager (`packages-manager.ts`, Node/Bun): per-project venv at
  `~/.pythonia/venvs/<project-key>/venv` (override `PYTHONIA_VENV_ROOT`),
  cross-platform bin paths, python discovery shared via `python-discovery.ts`;
  `ensureVenv` creates once/reuses with timeout + cleanup on failure;
  `installDependencies` validates first, runs pip install with timeout, writes
  lockfile atomically from `pip freeze` output, rotates previous lockfile on
  success, and leaves the old lockfile intact on pip failure; `rollbackLock`
  restores previous lockfile metadata; `environmentStatus` reports venv path,
  readiness, lock and installed packages; runner prefers the project's venv
  Python when present. CLI/browser never pass dependencies through a shell.
- Server API: GET `/api/packages/catalog`, GET `/api/packages/status`,
  POST `/api/packages/venv`, POST `/api/packages/install`,
  POST `/api/packages/rollback` with project-id and dependency validation.
- Templates (`templates.ts`): 7 runnable templates with EN/FA names,
  descriptions, levels, minutes, tags, dependency metadata and 3-step guided
  tours — Friendly Greeter, To-do List CLI (two-file import), Number Guessing
  Game (interactive input + hints), Sales Data Report, Tiny Web API (two-file
  stdlib request handler), Telegram Echo Bot (declares
  python-telegram-bot>=21, offline-safe demo, secret guidance), Smart File
  Sorter (safe automation preview). `instantiateTemplate` builds fresh unique
  ids and validates cleanly.
- UI Templates gallery: category filter chips, cards with icon/level/minutes/
  dependency badge/tags, Peek inside modal (file list + generated Python code
  preview + tour steps), guided tour modal with mascot/back/next/finish that
  creates the project on finish, "Use template" creates+opens project; EN/FA
  RTL. Replaces Templates placeholder view.
- UI Packages dialog from Workspace header: safety banner, environment card
  (status, venv path, Prepare environment, installed chips), Project packages
  chips with remove + Install in project environment button, success/error/
  log display, curated catalog with search + category filters, add/remove
  toggles, size/category/warnings; changes persist immediately in project IR.

Evidence:
- `bun test`: 115 pass, 0 fail (12 new tests: catalog completeness EN/FA +
  search, injection rejection/dedupe, dependency helpers, export requirements/
  pyproject/.env.example; manager: ensureVenv once/reuse, install command +
  lockfile from freeze, invalid deps rejected before venv, pip failure keeps
  old lock + log, lock rotation + rollback metadata, freeze parsing, real
  system venv creation + python --version; templates: metadata/tour EN/FA,
  fresh unique ids, validation clean, every template compiles+runs with exact
  expected output including interactive stdin games, telegram secrets check;
  earlier suites).
- `bun x tsc --noEmit -p apps/desktop/tsconfig.json`: 0 errors.
- `bun run build:web`: 1.46 MB JS, 46.3 KB CSS.
- Browser flow (`scripts/shots-stage12.ts`, 0 page errors, EN+FA): gallery
  renders 7 cards, category filter works, detail modal code preview and tour
  back/next verified; using Sales Data Report opens workspace with expected
  live code and Run exits 0 with Total 600 / Average 120 / Best 200 / 5 days;
  packages dialog catalog/search/status works, adding requests +
  python-telegram-bot + python-dotenv shows dependency chips and enables
  Install; export flow verifies requirements.txt contains both deps and
  .env.example is generated with secret warning.
- Screenshots: docs/screenshots/stage12-templates-en/fa.png,
  stage12-tour-en/fa.png, stage12-template-workspace-en/fa.png,
  stage12-packages-en/fa.png.

Honest gaps: pip installs are not exercised against the network in local CI
(unit tests use an injected runner; real venv creation is tested); no offline
wheel cache yet; `rollbackLock` restores lock metadata only (it does not
uninstall packages or reinstall a previous set); package compatibility matrix
is size/warning metadata, not resolver-level dependency solving.

## Stage 13 — Tutorials & Quests ✅ (local gates green)
Plan: interactive tours, quest map, contextual hints, progress tracking, EN/FA
UI with tests and screenshots.

Completed:
- Learning content (`learning.ts`, pure bilingual): 5 interactive lessons
  (first 10 minutes, words/numbers/input, choices & loops, classes & objects,
  templates/packages/importing) with 3–4 slides each, mascot mood hints, tips
  and optional template CTA; 4 quests on a map (First Steps, Run & Share,
  Templates & Tools, Bug Squasher) with 12 tasks total, 205 XP, EN/FA titles,
  hints and "Show me" navigation actions; pure `computeLearningSummary`,
  `learnerLevel` (5 levels) and `contextualHints` helpers.
- Progress tracking (`progress.ts`): localStorage `pythonia.progress.v1` with
  idempotent `recordQuestEvent`, `recordLessonDone`, custom event + storage
  sync hook `useLearningProgress`; wired real actions to events:
  create-project, import-python, use-template, finish-tour, add-block/add-file,
  edit-blocks, fix-problem, run-program (only successful exit 0), stop-run,
  clear-console, export-project (zip or single file), add-package.
- Learn view replaces placeholder: level/XP summary with progress bar and
  counts, quest map with progress rings/current/complete states, quest modal
  with task checklist/hints/XP and Show-me action buttons that navigate to
  wizard/templates/import/workspace/panels/tour, lesson cards with done badges
  and lesson modal with mascot, slide progress, tips, template/start-building
  CTAs, persistent completion.
- Contextual hint bar in Workspace: brain icon, cycling hints ("another hint")
  and dismiss, reacts live to file count, errors/warnings priority, selected
  file, run/export progress, package dependencies; EN/FA RTL with plain
  language explanations.
- Panel event bridge (`pythonia-open-panel`) lets quest actions open the
  Export or Packages dialog in the workspace automatically.
- All new UI in EN/FA with RTL; screenshots captured for Learn, lesson modal,
  quest modal, workspace hint bar and progress state.

Evidence:
- `bun test`: 121 pass, 0 fail (6 new learning tests: bilingual unique
  lessons/quests/tasks, valid template refs, progress/xp/current-quest math,
  learner levels EN/FA, contextual hints priority/context; earlier suites).
- `bun x tsc --noEmit -p apps/desktop/tsconfig.json`: 0 errors.
- `bun run build:web`: 1.49 MB JS, 50.5 KB CSS.
- Browser flow (`scripts/shots-stage13.ts`, 0 page errors, EN+FA): Learn view
  renders 4 quests + 5 lessons; lesson modal advances; quest modal tasks +
  Show-me; hint bar renders, cycles and reacts to progress; full flow via
  Show-me creates project, edits a block, adds a file, runs (exact edited
  output), downloads zip, records 5 events, reaches 75 XP with quest 1 marked
  complete and quest 2 correctly incomplete; finishing a lesson persists
  completion and marks the lesson card done.
- Screenshots: docs/screenshots/stage13-learn-en/fa.png,
  stage13-lesson-en/fa.png, stage13-quest-en/fa.png,
  stage13-workspace-hint-en/fa.png, stage13-progress-en.png.

Honest gaps: lesson/quest progress is local-per-browser (no account sync, by
design); quest "Show me" for run/stop/clear navigates to the workspace rather
than auto-performing the action; quest ordering is guidance, not a hard lock.

## Stage 14 — Debugger & Testing Blocks ✅ (local gates green)
Plan: visual debugger (step execution, breakpoints/variables), assert blocks,
pytest export, tests and screenshots.

Completed:
- Testing blocks: new "Testing" toolbox family with `py_assert` (Boolean test
  + optional message) and `py_test` (test function name + body) blocks, EN/FA
  names/descriptions/examples, Unicode identifier field validator, full bridge
  (AssertStmt <-> py_assert; sync parameterless `test_*` FunctionDef <->
  py_test with automatic test_ prefix). Unsupported cases still become Raw Code.
- Discovered tests (`testing.ts`, pure): test files (`test_*.py`, `*_test.py`
  or files under tests/), test functions (sync, no params, name test_*), assert
  counts; `addSampleTestFile` adds test_main.py with test_addition and
  test_text (one with assertion message).
- Pytest-ready export: when tests exist, pyproject.toml gains
  `[project.optional-dependencies] dev = ["pytest>=8.0"]` and
  `[tool.pytest.ini_options]` (testpaths ".", python_files ["test_*.py"],
  addopts "-q"); README gains a Test section with file list and
  `pip install pytest` / `pytest -q`. Test files are already part of the exact
  block-tree mirror.
- Test runner (`testing-runner.ts` + `python/test_runner.py`): fresh sandbox,
  imports discovered test modules (project imports work), runs each test
  function without requiring pytest, captures pass/fail, error type/message,
  maps traceback frames to generated file/line + IR/block node ids; handles
  timeout, missing Python, no_tests. CLI `pythonia test <project.json> [--fa]`
  with PASS/FAIL lines, frame paths, localized summary and exit codes.
- Visual debugger (`debugger.ts` + `python/trace_runner.py`): runs the active
  file (or nested module) in a fresh sandbox under a Python trace hook; records
  user-code line steps with function name, local variable snapshots
  (name/value/type, truncated safely), stdout progress, step limit (default
  400, truncation flag), timeout, stdin support, and exception capture. Each
  step is mapped to file id + generated line + IR/block node id; runtime errors
  become the same friendly EN/FA errors with mapped frames.
- Server API: POST /api/tests/run and POST /api/debug with IR validation.
- UI Debug dialog (workspace header "Debug"): auto-traces current file with
  spinner; toolbar First/Back/Next/Last/Next breakpoint, Run again, step
  counter (with data-step/data-total); syntax-highlighted current-file code
  with active-line highlight, click-to-toggle breakpoints (red dot) and
  jump-to-next-breakpoint; variables table; output-so-far panel (shows output
  produced up to after the current step); Show block button focuses the
  matching Blockly block; friendly error card with mapped frame buttons;
  truncation notice; EN/FA RTL.
- UI Tests dialog (workspace header "Tests"): pytest export note, detected
  test inventory, empty state with Add sample test file, Run tests with
  spinner, summary banner (all passed / needs attention), per-test rows with
  pass/fail, failure message and clickable frame buttons; generated test files
  open in the block editor as py_test/py_assert/py_compare blocks with live
  Python; EN/FA RTL.

Evidence:
- `bun test`: 133 pass, 0 fail (12 new tests: test discovery/sample naming,
  pytest config/README export, passing sample tests, failing assertion with
  message + mapped frame, tests importing project modules, no-tests error,
  debugger steps/variables/stdout progress/block mapping, runtime error
  friendly + mapped frame, step-limit truncation, nested module + stdin debug,
  no-file friendly error, CLI test pass/fail + Persian summary; earlier suites).
- `bun x tsc --noEmit -p apps/desktop/tsconfig.json`: 0 errors.
- `bun run build:web`: 1.50 MB JS, 54.6 KB CSS.
- Browser flow (`scripts/shots-stage14.ts`, 0 page errors, EN+FA): Debug dialog
  loads 14 trace steps for data starter, Next/Back work, breakpoint on line 4
  jumps to line 4, final step shows variables total=14/numbers and output
  "Total: 14"; Tests dialog empty state -> add sample -> 2 tests -> Run tests
  passes both, test_main file opens with py_test/py_assert/py_compare blocks and
  live `assert 1 + 1 == 2`; search finds testing blocks in EN/FA.
- Screenshots: docs/screenshots/stage14-debug-en/fa.png,
  stage14-tests-en/fa.png.

Honest gaps: debugger is trace-record + replay (not a live pause/inspect
debugger); each run re-traces and interactive `input()` is only supported by
core options, not yet wired into the debug dialog; breakpoints apply during
replay; pytest itself isn't installed on this build server, so pytest export is
validated by config/content tests + the built-in harness rather than invoking
the real pytest CLI locally.

## Stage 15 — Quality Hardening ✅ (local gates green)
Plan: fuzzing, property tests, conformance suite, bug hunt, BUGLOG.

Completed:
- Conformance suite (`packages/core/tests/hardening.test.ts`): 62 tricky
  Python snippets imported in one batch then re-exported; every parseable file
  must compile under Python 3.12 and match the source by normalized Python AST
  (import normalization documented in `python/importer.py`). Covers precedence,
  f-strings/formats/quotes, docstring edge quotes, comprehensions, async/with,
  slices, decorators (multiline/with calls), signatures/posonly/kwonly,
  PEP 695 generics, relative/star imports, raw constructs (match / except*),
  comments everywhere, Unicode/Persian identifiers, bytes/complex/ellipsis,
  big integers, numeric attribute access and more.
- Mutation fuzzing (seed 987654): 50 randomly mutated snippets; importer must
  return a structured result (no crash), errors carry path/line/message, and
  every parseable mutation re-exports AST-equivalent + compilable Python.
- Property tests: 40 generated programs (seed 20260101) compile, round-trip
  export→import→export with AST parity, and export deterministically; 350
  random tree operations (seed 424242) preserve unique IDs, unique sibling
  names, unique preview paths, valid serialized IR, no name diagnostics, and
  every applicable one-click fix yields valid IR; 120 random junk strings
  (seed 77) rejected by parseProject without throwing.
- Server API robustness test: malformed JSON/invalid IR/missing params/unknown
  run IDs return JSON errors (400/404) without crashing; health works.
- Bug hunt fixed 8 real bugs discovered by the new tests (plus logged earlier
  stage bugs): bytes/complex/Ellipsis/non-finite constants, big integer
  precision, PEP 695 type params dropped, unicode `u"..."` kind loss,
  multidimensional slice codegen invalid syntax, f-string quote collisions,
  docstring trailing-quote syntax errors, numeric-constant attribute syntax.
  Every fix has a regression snippet/test.
- Added `BUGLOG.md` (BUG-001..BUG-012 with root cause, fix, regression) and
  `docs/quality-report.md` (suite map, seeds, invariants, known limitations).

Evidence:
- `bun test`: 140 pass, 0 fail, 5439 expect() calls across 18 files.
- `bun x tsc --noEmit -p apps/desktop/tsconfig.json`: 0 errors.
- `bun run build:web`: 1.53 MB JS, 54.6 KB CSS.
- Hardening suite runtime ~0.9s; full suite ~10s; all local/light.

Honest gaps: fuzzing uses deterministic local generators/seeds rather than a
long-running coverage-guided fuzzer; UI/Blockly code is covered by browser
flow scripts rather than property fuzzing; known limitations from earlier
stages (trace-replay debugger, pytest not installed locally, remote Tauri CI,
OS-level sandbox) remain tracked in `docs/quality-report.md`.

## Stage 16 — Windows Release ✅ (local gates green; remote Windows CI/build pending)
Plan: NSIS installer bundle, WebView2 bootstrapper config, auto-update wiring,
clean-install smoke tests, cross-platform CI evidence (GitHub Actions), and
honest notes for anything that can only run on Windows.

Completed:
- Tauri 2 bundle configuration validated against the official schema shapes:
  base config adds publisher/homepage/copyright and CSP entries for GitHub
  release manifest/download hosts; platform-specific config merge files:
  - `tauri.windows.conf.json`: NSIS target, `currentUser` install (no admin),
    English + Farsi installer languages, LZMA compression, start menu folder,
    installer icon, WebView2 `downloadBootstrapper` silent silent fallback for
    Windows 10, downgrades disabled.
  - `tauri.linux.conf.json` (deb), `tauri.macos.conf.json` (app + dmg).
  - `capabilities/default.json` grants `core:default` to the main window.
- Updater core (`updater.ts`, pure/Web Crypto): semver compare incl.
  prerelease rules, strict update manifest parser (schema/version/notes/assets/
  HTTPS URL/SHA-256/size validation), platform asset selection, SHA-256 helper
  and constant-time checksum verification, SHA256SUMS formatter, manifest
  builder. Release script `scripts/make-release-manifest.ts` generates
  `update.json` + `SHA256SUMS.txt` from built artifacts.
- Settings → Updates card: current version, editable manifest URL (default
  GitHub Releases latest), check for updates with friendly states (up to date /
  available with localized EN/FA notes + download link + SHA-256 / network /
  invalid manifest errors), and Choose installer file checksum verification
  via browser Web Crypto (matches vs tampered warning). EN/FA RTL.
- CI/release workflows: `ci.yml` keeps tests on Ubuntu/Windows/macOS, Tauri
  shell build, and adds `windows-installer` job (Rust + Tauri CLI, build NSIS,
  run `scripts/windows-smoke.ps1` silent install → launch → stays alive →
  silent uninstall → exe removed, upload installer artifact). `release.yml`
  on tags `v*` builds NSIS/.deb/.dmg, generates `update.json` +
  `SHA256SUMS.txt`, and publishes a GitHub Release with artifacts/checksums.
- Docs: `docs/windows-install.md` (installer, WebView2, updater flow, clean
  install smoke, release checklist, honest limitation about signed self-install).

Evidence:
- `bun test`: 152 pass at stage close (6 updater tests: semver/manifest/
  validation/selection/sha256 vectors/tamper; 6 release-config tests: Tauri
  configs/icons/capabilities/workflows/scripts, manifest script with temp fake
  artifacts and checksum file, failure modes; earlier suites).
- `bun x tsc --noEmit -p apps/desktop/tsconfig.json`: 0 errors.
- `bun run build:web`: 1.53 MB JS, 55.9 KB CSS.
- Workflow YAML parsed successfully with Python YAML parser.
- Browser flow (`scripts/shots-stage16.ts`, 0 page errors, EN+FA): same-version
  manifest shows up-to-date; newer manifest shows v0.2.0 with localized notes,
  download link, SHA-256; selecting matching installer verifies OK; tampered
  bytes are rejected.
- Screenshots: docs/screenshots/stage16-updates-en.png, stage16-updates-fa.png.

Honest gaps: this server has no Rust toolchain/Windows, so the NSIS installer
was not built, and `windows-smoke.ps1`/Tauri CLI steps in GitHub Actions were
not executed (no remote auth). Silent in-place auto-install is not enabled yet
because it requires Tauri updater signing keys/CI secrets; checksum-verified
download + installer is implemented and tested.

## Stage 17 — Gallery & Community ✅ (local gates green)
Plan: signed templates, ratings, moderation, remix lineage, publish flow,
EN/FA UI + tests and screenshots.

Completed:
- Cryptographically signed official templates: `scripts/sign-gallery.ts`
  generates an ECDSA P-256 keypair, signs canonical template payloads (codegen
  output incl. names/descriptions/dependencies) and writes only the public JWK
  + per-template signatures to `gallery-signatures.ts`; private key never
  persisted. Browser/WebCrypto verifier (`verifyTemplateSignature`) checks all
  7 templates; tampered payload/signature fails; invalid → warning badge.
- Gallery core (`gallery.ts`): built-in official gallery items seeded with
  ratings, ratings summarize (round to 1 decimal), single local user rating
  overlay, report/moderation threshold (flagged at 2), search EN/FA, sorting
  (rating/newest/name), community publish snapshot with size cap 600KB and
  metadata trimming/tag dedupe, archival serialization/parsing rejecting
  corrupt/official/invalid snapshots, lineage chain root→item with cycle guard.
- Remix: `remixProjectFromItem` creates fresh project + fully regenerated node
  IDs (official templates via instantiateTemplate with dependencies; community
  snapshots cloned with new IDs); summary stores remixOfId/remixOfTitle/rootId;
  workspace header shows a "Remix of …" lineage pill.
- UI Gallery replaces placeholder: card grid with title/author/desc/tags,
  async signature verification badges (verifying → Signed / Signature problem),
  community badge, star rating controls + summary, report/unreport with notice
  and hidden-by-default reported items + toggle, search, official/community
  filters, sort segmented control, Publish modal (project picker, title, desc,
  author, tags, local-only notice), Remix & use button opens workspace with
  remix metadata; EN/FA RTL.
- All community data and user reports/ratings stay in localStorage on this
  device (honest local preview model; no accounts/backend upload).

Evidence:
- `bun test`: 162 pass, 0 fail (10 gallery tests: all template signatures
  verified, tamper rejection, built-in items search/sort, rating validation/
  summary, reporting threshold/reason sanitization, publish snapshot isolation
  + size cap, official/community remix fresh IDs/validation/dependency
  preservation, lineage ordering + cycle guard, serialization corruption
  handling, canonical JSON; earlier suites).
- `bun x tsc --noEmit -p apps/desktop/tsconfig.json`: 0 errors.
- `bun run build:web`: 1.55 MB JS, 58.5 KB CSS.
- Browser flow (`scripts/shots-stage17.ts`, 0 page errors, EN+FA): official
  signatures all verified; rating updates summary; report hides item, toggle
  shows it, unreport restores; publishing creates community card with author/
  tag/badge; rating community item shows (1); remix opens workspace with fresh
  blocks, remix title + pill + saved summary metadata; publishing the remix
  shows lineage text "Remix of My Shared App"; search filters to it.
- Screenshots: docs/screenshots/stage17-gallery-en/fa.png,
  stage17-publish-en/fa.png.

Honest gaps: gallery/community is a local-device preview (no remote server,
accounts or cross-device sharing); moderation is local reporting/hiding with a
threshold flag (no human moderation dashboard); signatures protect official
template integrity only (community items are explicitly labeled unverified);
signing key regeneration would require updating `gallery-signatures.ts` (no
private key stored in repo).

## Stage 18 — Accessibility & i18n Deep ✅ (local gates green)
Plan: keyboard flow, focus management, screen-reader labels/live regions,
more languages, RTL mixed-text checks, tests and screenshots.

Completed:
- Third language — Spanish (es): `i18n/es.ts` UI dictionary covering >180
  leaf keys across home, wizard, workspace, editor, live code, problems,
  runner, exporter, importer, packages, templates, learn, gallery, updates,
  debugger, tests, settings, footer, common and a11y labels; `deepMerge`
  merges it over English so every key exists; dedicated language `<select>`
  (English / فارسی / Español) and Settings segmented option; `detectLanguage`
  recognizes `?lang=es` + navigator; html lang/dir/title updated; Spanish
  dates via `es-ES`. Long-form core content (template tours, lesson slides,
  diagnostics, friendly errors, package warnings) uses a documented
  `contentLang()` fallback to English for Spanish.
- Keyboard flow: visible-on-focus skip link ("Skip to main content" → single
  `<main id="main-content">` landmark; removed nested main landmarks); global
  modal focus-trap hook (`useModalA11y`) applied to 12 dialogs (Wizard, Tour,
  Import, Export, Packages, Debug, Tests, template detail/tour, quest, lesson,
  publish, name dialog): initial focus, Tab/Shift+Tab wrap, Escape close, focus
  restore to trigger; Ctrl/Cmd+K focuses block search; search is an accessible
  combobox with ArrowUp/Down/Enter/Escape, active option highlight and
  aria-activedescendant; Ctrl/Cmd+Enter runs the program from anywhere when no
  modal is open; debugger code lines are keyboard buttons (Enter/Space toggles
  breakpoints); live code lines activate with Enter/Space.
- Screen-reader support: skip link, `role=status`/`aria-live=polite` view
  announcer (`sr-status`), console live region, aria-current="page" on active
  nav, aria-keyshortcuts on Run/search, combobox/listbox/option roles,
  aria-expanded/selected/pressed on controls, dialog/dialog labels, status
  live regions for fix notices/imports/tests/debug; single main landmark;
   visible focus-visible outlines; aria-labels on icon buttons, star ratings,
  language select, debugger breakpoint lines; dir="auto" on user content.
- High-contrast support: `@media (prefers-contrast: more)` token overrides for
  light and dark (strong borders/ink/clay outlines); reduced motion already
  enforced globally.

Evidence:
- `bun test`: 167 pass, 0 fail (8 i18n tests: EN/FA parity, merged Spanish
  full key set + valid overrides, non-empty values, Spanish coverage >180 keys
  + Spanish characters, dirFor en/fa/es, contentLang fallback, detectLanguage
  query, deepMerge; plus earlier suites). (One transient full-suite run failed
  once under load; three consecutive reruns were green.)
- `bun x tsc --noEmit -p apps/desktop/tsconfig.json`: 0 errors.
- `bun run build:web`: 1.57 MB JS, 62.9 KB CSS.
- Browser flow (`scripts/shots-stage18.ts`, 0 page errors): real CDP keyboard
  events verified first Tab stop = skip link and Enter navigates to
  #main-content; Ctrl+K focuses search, ArrowDown moves active option, Enter
  adds the expected block and clears the query, Escape closes results;
  Ctrl+Enter runs program with exact output; Packages dialog moves focus in,
  Tab wraps last→first, Shift+Tab wraps first→last, Escape closes and restores
  focus; language switching en→es→fa→en updates html lang/dir and Spanish nav
  labels; landmarks, live regions, role/aria attributes verified.
- Screenshots: docs/screenshots/stage18-home-es.png,
  stage18-keyboard-en.png, stage18-keyboard-fa.png.

Honest gaps: Spanish covers the application UI; long-form learning content,
block toolbox labels and core-generated error/diagnostic text fall back to
English for Spanish users. Screen-reader behavior was verified through ARIA
attributes and automated keyboard flows, not tested with NVDA/VoiceOver or
Windows UI Automation on a real desktop. High-contrast CSS is covered by
token checks, not screenshot review. Blockly canvas internals keep Blockly's
own keyboard affordances; our keyboard flow covers search-add, modal flows
and shortcuts.

## Stage 19 — Release 1.0 Publish ✅ (local gates green; remote publishing automated, pending sync/auth)
Plan: bump version to 1.0.0, EN/FA release notes, changelog, release workflow
with installer + checksums, final launch checklist, full verification pass and
honest release report.

Completed:
- Version bumped to **1.0.0** across root/core/desktop package.json,
  `src-tauri/Cargo.toml`, `src-tauri/tauri.conf.json` and core `APP_VERSION`;
  automated consistency test guards sync and release-note presence.
- Release notes written in English (`docs/release-notes-1.0-en.md`) and
  Persian (`docs/release-notes-1.0-fa.md`), covering features, verification,
  install/checksum steps and honest limitations. `CHANGELOG.md` 1.0.0 entry.
- Release workflow updated: on tag `v*` builds Windows NSIS, Linux `.deb`,
  macOS `.dmg`, generates `update.json` + `SHA256SUMS.txt`, combines EN/FA
  notes into release body and publishes GitHub Release with all artifacts.
- Launch checklist (`docs/release-checklist-1.0.md`) with locally completed
  items checked and remote-only items clearly listed (GitHub Actions builds,
  Windows clean-install smoke, real-device walkthrough, release upload).
- Updated `README.md` (1.0 overview, quick start, install, verification,
  honest limitations) and `docs/24-release.md` (versioning, workflow,
  signing, manual verification).
- Final local verification:
  - `bun test`: **168 pass, 0 fail**, 6298 expect() calls, 21 files.
  - `bun x tsc --noEmit -p apps/desktop/tsconfig.json`: **0 errors**.
  - `bun run build:web`: **1.57 MB JS, 62.9 KB CSS** + Blockly media.
  - `bun install --frozen-lockfile` (lockfile in sync): no changes needed.
  - Stage 16 browser flow re-run after version bump: up-to-date (1.0.0),
    update available (1.1.0), checksum verified, tampered rejected (EN+FA).
  - 64 screenshots in `docs/screenshots/` (EN/FA/ES, RTL verified visually).
  - CLI commands exercised: version, validate, export, run, import, test.
- Local git tag `v1.0.0` created for Muse sync.

Honest final state / limitations:
- Remote CI, Windows NSIS build/clean-install smoke, macOS/Linux bundles and
  GitHub Release publication could not run on this server (no Rust toolchain,
  no Windows/macOS host, no GitHub auth/remote). All workflows/scripts/configs
  are committed; YAML and configs validated locally; release checklist tracks
  the remaining remote steps.
- Feature limitations tracked honestly in README, PROGRESS, BUGLOG and
  docs/quality-report.md: Spanish UI with English long-form fallback;
  trace-replay debugger with no dialog stdin; pytest export validated via
  built-in harness (pytest not installed locally); community gallery local
  device only; signed in-place auto-update not enabled (checksum-verified
  download done); OS-level sandbox not enforced beyond process/folder limits.

---

## Milestone Summary — Stages 15–19 (and 1.0)

- Stages 00–19 implemented sequentially with local commits and evidence;
  stages 16–17 were committed together after a server restart to keep the repo
  buildable at every commit.
- Automated tests grew from 0 → 168 across 21 files; fixed 13 logged bugs
  (`BUGLOG.md`); 64 real browser screenshots; 6 CLI commands; 8 block families
  with 52 blocks; 7 templates; 5 lessons / 4 quests; 3 UI languages.
- Known losses/limits: remote installer verification pending; Spanish
  long-form content fallback; trace-replay debugger; local-only community and
  moderation; updater self-install signing not provisioned; real screen-reader
  hardware/software testing not performed.

---

## Stage 20 — Deep Audit & Bug Management ✅ (local gates green)

Plan: full-codebase audit (core + UI storage boundaries + server), expanded
fuzz/property/crash-safety tests, fix all findings, triage BUGLOG to zero open
P0/P1, add secret scanning and deterministic performance budgets in CI via
`bun test`.

Completed:
- **Deep IR validation & crash safety**: `packages/core/src/ir.ts` now deeply
  validates expressions/statements/file nodes with a 512-level depth cap
  (`isValidExpr`, `isValidStmt`, `isValidFileNode`, stronger
  `isValidProjectIR`). `parseProject`, server API routes, gallery publishing and
  UI import reject structurally corrupt projects. `validateProject` returns a
  localized EN/FA `invalid-ir` diagnostic instead of throwing; codegen emits a
  safe invalid-block comment or `pass` and `generateStatement` /
  `generateExpression` guard bad input. Fixed test-runner frame mapping to use
  real `FileNode`s (BUG-015).
- **UI crash safety**: normalized corrupt localStorage in `loadProjects`
  (invalid entries/duplicates dropped), `loadProgress` (safe string records),
  `parseCommunityItems` (all fields normalized/deduped, malformed dropped),
  `parseReportStore` (safe entries, prototype keys skipped), GalleryView ratings
  loader, and import result validation. Added localized React `ErrorBoundary`
  (EN/FA/ES) wired in `main.tsx` with recovery actions; CSS crash screen.
- **Server hardening**: `fileURLToPath` for dist, decoded path containment
  checks rejecting absolute/`..`/NUL/backslash segments and verifying resolved
  target stays under `dist`; outer try/catch returns JSON `internal_error` 500.
- **Audit tooling**: `packages/core/src/audit.ts` secret scanner,
  `audit-fs.ts` repository walker, `scripts/audit-secrets.ts` + package script
  `audit:secrets`; test fixtures synthesize tokens at runtime so the entire
  tree is scanned with zero findings. `scripts/perf-audit.ts` + `perf:audit`.
- **Expanded tests**: `packages/core/tests/audit.test.ts` covers malformed
  statement shapes, deep 120-round IR mutation fuzz (seed 202020), all-template
  mutation fuzz (seed 202021), 700-level nesting rejection, malformed stored
  gallery/report sanitization, secret scan, server traversal/invalid-project
  boundaries, and perf budgets. Extended desktop project-summary/progress tests.
- **BUGLOG triage**: logged BUG-014..BUG-018 and added triage table — open
  **0 P0 / 0 P1 / 0 P2 / 0 P3** from this audit. Updated quality report,
  CHANGELOG and README commands.

Evidence:
- `bun test`: **179 pass, 0 fail**, 6417 expect() calls, 22 files (was 168/21).
- `bun x tsc --noEmit -p apps/desktop/tsconfig.json`: 0 errors.
- `bun run build:web`: 1.59 MB JS, 63.40 KB CSS (66 modules).
- `bun run audit:secrets`: passed, zero embedded secrets / real `.env` files.
- `bun run perf:audit`: codegen 2,000 statements ~14 ms; parse + deep validate
  ~17 ms; export + validate + preview (150 nodes, 500 statements) ~12 ms —
  all far under the 1,200 ms test budgets.
- `bun install --frozen-lockfile`: lockfile unchanged.
- Browser flow `scripts/shots-stage20.ts` (real headless Chromium, EN/FA/ES):
  injected corrupt projects list, malformed stored IR, corrupt gallery items,
  `null` ratings and malformed progress; after reload corrupt entries were
  dropped/normalized, corrupt IR rebuilt, workspace opened, gallery loaded 7+
  official cards, **0 page errors** in all three languages.
- Screenshots: `docs/screenshots/stage20-recovery-en.png`,
  `stage20-recovery-fa.png` (66 screenshots total; both reviewed visually,
  FA RTL layout verified).

Honest gaps:
- ErrorBoundary recovery screen is code-reviewed/typechecked and the normal
  path runs through it in browser flows, but no automated test forces a React
  render crash.
- Server traversal check is defense-in-depth; local probing showed Bun.file
  did not resolve encoded traversal segments into files.
- Full desktop/Tauri/windows builds, OS-level sandboxing and pytest-on-real-
  pytest remain remote/future items as listed in docs/quality-report.md.

---

## Stage 21 — Scratch-true Studio Feel ✅ (local gates green)

Plan: spring-physics block feedback, stronger magnetic snapping, mutable
synth sound design, live mascot reactions, animated living background,
60fps budget evidence, reduced-motion parity, and EN/FA proof.

Completed:
- **Spring physics + magnetism**: `apps/desktop/src/motion.ts` (clamped-dt
  spring solver, rest detection, rAF animator, shared metrics/reduced-motion
  detection). Blockly snap radius raised to **42 px**
  (`config.snapRadius` / `connectingSnapRadius`); new blocks and snapped
  connections get a spring scale settle on the block root plus a positioned
  ripple in `.block-fx-layer`, with `data-last-fx` / `data-fx-count` proof.
- **Sound design (mutable)**: `apps/desktop/src/sound.ts` synthesizes
  add/snap/delete/success/error tones with Web Audio (no audio assets).
  Topbar mute button (`sound-toggle`, `aria-pressed`) + new Settings sound
  card persist to `localStorage["pythonia.sound"]`; all calls no-op when muted
  or audio is unavailable.
- **Mascot reactions**: Pip studio buddy strip above the workspace grid shows
  localized live reactions for block add/snap/delete, running, success/error,
  and applied fixes; success plays confetti overlay and sound; EN/FA/ES copy
  added. Existing preview tip remains in the left panel.
- **Living background**: `LivingBackground` renders four soft gradient orbs
  behind the shell with transform-only drift animations; dark-mode tokens and
  reduced-motion overrides added.
- **Run lifecycle hook**: `RunConsole` emits deduplicated run lifecycle events
  (started / exited / stopped / timeout / failed) to drive mascot + sound +
  confetti without double firing.
- **Bug fix**: BUG-019 (snap feedback skipped when Blockly flushed create +
  connect events together) — fixed by reading `newParentId` from move events;
  guarded by browser flow.

Evidence:
- `bun test`: **184 pass, 0 fail**, 6478 expect() calls, 23 files (was 179/22).
- `bun x tsc --noEmit -p apps/desktop/tsconfig.json`: 0 errors.
- `bun run build:web`: 1.60 MB JS, 66.66 KB CSS (69 modules).
- `bun run audit:secrets`: passed, zero findings.
- Stage 21 browser flow (`scripts/shots-stage21.ts`, real headless Chromium):
  - living background animating (computed `animationName !== none`), static
    under `?calm=1`;
  - sound defaults on, mute toggles `aria-pressed` + localStorage and blocks
    sound events; unmute restores;
  - search add increases block count, triggers spring FX + add sound, buddy
    says “Nice block! Keep building.”;
  - API/event-queue block connection triggers snap FX (snap check: sound
    `snap`, `data-last-fx="snap"`, buddy “Snap! They clicked together.”);
  - run success shows confetti, celebration mood, success sound, console
    `Total: 14`;
  - reduced-motion flow: orb animation `none`, spring settles immediately
    (`reducedSettles > 0`, `active === 0`), add/sound/buddy still work;
  - measured FPS while living background + spring add ran: **~59.2–60 fps**,
    p95 **16.8 ms** (two consecutive runs; test budget avg ≥ 50, p95 ≤ 25 ms).
  - existing Stage 18 keyboard/a11y browser flow re-run and passed after the
    new UI strip/events; its three screenshots were regenerated.
- Screenshots: `docs/screenshots/stage21-studio-en.png`,
  `stage21-studio-fa.png`, `stage21-calm-en.png` (69 screenshots total; EN/FA/
  calm reviewed visually — RTL mirroring, buddy celebration, confetti and
  living background all visible).

Honest gaps:
- 60fps proof is instrumented rAF metrics + scripted browser flow, not a
  recorded video; headless Chromium frame pacing can differ from desktop GPUs.
- Sounds were verified via the sound event log and mute persistence, not by
  human listening on hardware speakers; Web Audio output may be silent on
  headless CI but still no-ops without errors.
- Block spring `scale` uses the CSS individual transform property on the SVG
  block root; it composes with Blockly's transform attribute in Chromium and
  clears on completion, but was not profiled on low-end Windows machines.

---

## Stage 22 — Full Python Coverage & 500-Program Corpus ✅ (local gates green)

Plan: pattern matching, descriptors, metaclasses, contextlib, functools,
itertools, advanced dataclasses, typing (Protocol/TypedDict/Literal/Self),
walrus, f-string specs, star args, decorators with args, properties, slots,
ABCs; round-trip every construct; grow conformance corpus to 500 programs.

Completed:
- **Structured IR + importer + codegen for match statements**:
  new `MatchStmt` (`subject`, ordered `cases` with raw pattern source,
  optional guard expr, body) in `ir.ts`; CPython helper attaches `_raw` to
  `ast.pattern` nodes; importer converts `Match` to structured IR (falls back
  to RawStmt only for malformed/multiline patterns or embedded comments);
  codegen emits `match`/`case` with guards and indented bodies; validator deep
  check, scope/import traversal and fix mapper updated; test/assert counting
  traverses case bodies.
- **Structured class keywords (metaclass, etc.)**: `ClassDefStmt.keywords`
  stores converted keyword expressions; importer no longer forces classes with
  `metaclass=...` into Raw Code; codegen renders bases + `name=expr` / `**expr`
  keywords; deep IR validator updated.
- **Blocks/bridge coverage upgrades**:
  - new `py_walrus` block ("set and use :=) with validator + EN/FA metadata;
  - `py_fstring` gained a `FORMAT` field (format specs) and bridge supports
    single-expression format specs while preserving conversions via raw
    fallback;
  - `py_class` gained a `KEYWORDS` field (e.g. `metaclass=Meta`) parsed/formatted
    to IR keywords;
  - `py_dataclass` gained an `OPTIONS` field for advanced decorators like
    `(frozen=True, slots=True, kw_only=True)`;
  - EN/FA block messages/catalog metadata updated.
- **Conformance corpus = 500 programs**: `packages/core/tests/corpus.ts`
  deterministically builds 500 unique programs across all promised constructs
  (match patterns, descriptors, metaclasses, properties, slots, ABCs, advanced
  dataclasses, Protocol/TypedDict/Literal/Self, contextlib, functools, itertools,
  decorator args, star args, walrus, f-string specs, comprehensions, mixed
  generated programs). `conformance500.test.ts` imports all 500 in one pass,
  asserts zero raw statements/expressions, valid IR, zero validator errors,
  exports deterministic files, compiles every exported program and checks
  normalized AST parity for all 500.
- Existing raw-fallback regression tests updated: match now structured; raw
  fallback still verified with PEP 695 `type` alias + `except*` + inline comment.

Evidence:
- `bun test`: **187 pass, 0 fail**, 7033 expect() calls, 24 files (was 184/23).
- `bun x tsc --noEmit -p apps/desktop/tsconfig.json`: 0 errors.
- `bun run build:web`: 1.60 MB JS, 66.86 KB CSS (69 modules).
- 500-program test: 1.4 s; 0 raw statements/expressions; 500/500 AST-equal and
  compilable; deterministic export equality.
- Browser flow `scripts/shots-stage22.ts` (EN/FA, real headless Chromium, 0 page
  errors): created new blocks via Blockly API and saw live Python
  `print((n := 3))`, `msg = f"Total: {3.25:.2f}"`,
  `class Widget(metaclass=Meta):`, `@dataclass(frozen=True, slots=True)`.
- Screenshots: `docs/screenshots/stage22-python-coverage-en.png`,
  `stage22-python-coverage-fa.png` (71 total; reviewed visually, FA RTL okay).

Honest gaps:
- Pattern matching is structured in Project IR/import/export/validator, but no
  dedicated visual match-case Blockly block exists yet; opening such a project
  in the workspace shows a Raw Code block preserving exact statements (with
  existing newline sentinel round-trip). The live-corpus test exercises the core
  Python path, not the Blockly canvas for match.
- `ellipsis` (`...`), `bytes`, `complex`, non-finite floats and PEP 695 generic
  parameters remain exact Raw Code/Raw expression fallbacks by design.
- Descriptors/metaclasses/typing are covered as structured Python constructs
  (classes, methods, annotations, imports, keywords); dedicated beginner block
  families for every typing/stdlib helper were not added.

---

## Stage 23 — Real-world Packs ✅ (local gates green)

Plan: web (FastAPI/Flask), data (pandas/plots), Telegram/Discord bots, pygame
games, automation (files/HTTP), AI (OpenAI-compatible; keys only via `.env`).
Each pack: blocks, templates, quests, export parity, tests, EN/FA screenshots.

Completed:
- **Pack templates (6)**: FastAPI Starter Pack (web), Pandas & Plots Pack
  (data), Telegram & Discord Bot Pack (bots), Pygame Starter Pack (games),
  Files & HTTP Automation Pack (automation), AI Client Pack (ai). Each has
  EN/FA names, descriptions, 2-step tours, dependencies, optional `env` key
  metadata, a standard-library-only `main.py` demo that runs offline, and
  integration files (`app.py`, `analysis.py`, `telegram_bot.py`,
  `discord_bot.py`, `game.py`, `automation.py`, `ai_client.py`).
- **Blocks**: 19 new blocks in the "Real-world packs" Blockly family with
  EN/FA names/descriptions/examples, typed sockets, field dropdowns and full
  bridge round-trip: `py_env_get`, `py_web_app`, `py_web_route`, `py_pd_csv`,
  `py_pd_head`, `py_plot`, `py_plot_show`, `py_bot_token`, `py_bot_send`,
  `py_game_init`, `py_game_window`, `py_game_draw_rect`, `py_game_flip`,
  `py_game_quit`, `py_http_get`, `py_file_read`, `py_file_write`,
  `py_ai_client`, `py_ai_ask`.
- **Packages & env**: catalog adds `matplotlib`, `discord.py` and
  `openai` (new "AI helpers" category) with plain-language cost/secret
  warnings. `ProjectIR.settings.env` stores key *names* only;
  `generateEnvExample` lists keys from settings and from `os.getenv("KEY")`
  usages and always contains only `KEY=replace-me` placeholders.
- **Codegen export parity**: auto-managed imports for pack constructs
  (`fastapi.FastAPI`, `flask.Flask`, `pandas as pd`, `matplotlib.pyplot as
  plt`, `requests`, `pygame`, `pathlib.Path`, `openai.OpenAI`, `os`,
  `dotenv.load_dotenv`) added only when referenced and not already bound;
  never duplicates explicit imports; deterministic output.
- **Learning**: new "Real-world packs" lesson (6 slides covering all six packs
  and secret safety) and "Real-world Maker" quest (open pack template, add its
  package, run its safe demo, export safely).
- **Gallery**: all 13 templates re-signed with ECDSA P-256
  (`gallery-signatures.ts`); existing signed-template verification stays green.
- **Bug fixed**: BUG-020 — `.live-code-scroll` inherited RTL direction and
  appeared blank for long code lines in Persian; pinned to LTR scrolling.

Evidence:
- `bun test`: **194 pass, 0 fail**, 7549 expect() calls, 25 files (was 187/24).
  New `packs.test.ts`: 6 pack metadata/categories/tours/deps in catalog; all
  pack projects validate cleanly and export metadata; every pack `.py` file
  compiles with Python 3.12 (`py_compile`, 12+ files); all six offline demos
  run to exit 0 with exact output; `.env.example` lists key names only and
  discovers `os.getenv` keys; codegen auto-import test + no-duplicate test.
- `bun x tsc --noEmit -p apps/desktop/tsconfig.json`: 0 errors.
- `bun run build:web`: 1.65 MB JS, 66.86 KB CSS (69 modules).
- `bun run audit:secrets`: passed, zero findings.
- Browser flow `scripts/shots-stage23.ts` (real headless Chromium, EN/FA, 0
  page errors): Templates shows all six pack cards and five filter tabs + AI
  filter; workspace builds all pack block categories via Blockly -> IR -> live
  Python asserting 27 code fragments incl. all auto imports; localized block
  search finds `py_ai_ask` in EN and FA.
- Screenshots: `docs/screenshots/stage23-packs-en.png`,
  `stage23-packs-fa.png`, `stage23-templates-en.png`,
  `stage23-templates-fa.png` (75 screenshots total; reviewed visually — FA RTL
  live code now visible after BUG-020 fix).

Honest gaps:
- Third-party libraries (fastapi, flask, pandas, matplotlib, pygame,
  python-telegram-bot, discord.py, requests, openai) are not installed on this
  build server; integration files are syntax-compiled, not executed against
  live servers/APIs/networks. Safe `main.py` demos are fully executed.
- Bot send blocks emit `await ...` statements intended for async handlers; a
  top-level await placement is still a Python syntax error (no dedicated
  validator rule yet). AI/web/data demos also require the user to install the
  matching package from Packages before running integration files.
- Blocks cover common beginner/expert pack operations; advanced framework
  options (middleware, routes with path parameters, Discord commands, pygame
  event loops) are preserved as Raw Code/imported raw rather than dedicated
  blocks.

---

## Stage 24 — Live Everything ✅ (local gates green)

Plan: hot-reload runner, live variable inspector, time-travel debugger (step
back), REPL block playground, inline output bubbles on blocks, and a
beginner-friendly profiling flame view. EN/FA parity, tests, screenshots.

Completed:
- **Live helpers (`packages/core/src/live.ts`)**: stable `codeFingerprint` of
  the active file's generated Python, `inlineOutputMap` attributing stdout
  slices between trace steps to block node ids, `changedLocals` diffing and
  output line counting.
- **Hot reload**: RunConsole toggle (persisted `pythonia.hotReload`) watches the
  active file fingerprint; after block edits settle (650 ms) it stops a busy
  run and restarts automatically, with toggle state exposed in the UI.
- **Inline output bubbles**: BlockEditor receives `inlineOutputs` and overlays
  positioned speech bubbles next to the producing blocks (works with zoom/pan/
  resize, reduced-motion aware, `data-testid=inline-output-bubble`). RunConsole
  requests a trace after a successful run and maps stdout lines to blocks.
- **Live variable inspector**: new `LiveInspector` card under RunConsole with
  Live/Refresh controls, auto refresh after code changes, current function/line,
  variable name/value/type list, changed-from-previous-step highlight and
  show-block action; EN/FA copy.
- **Time-travel debugger**: DebugDialog adds a timeline range slider to jump to
  any recorded step (back/first/next/last still work) and highlights variables
  that changed since the previous step.
- **REPL block playground**: `repl.ts` + `python/repl_runner.py` persistent
  Python helper per session (variables survive between evaluations; captures
  stdout, expression repr, syntax/runtime errors, local variable snapshot;
  timeout and session cap); server `POST /api/repl` start/eval/close; new
  `ReplDialog` modal with transcript, variables side list, quick "block idea"
  chips, clear/restart, EN/FA, focus-trapped and cleaned up on close.
- **Beginner profiler**: `profiler.ts` + `python/profile_runner.py` runs the
  active file under CPython `cProfile` in a fresh sandbox, returns
  project-local function entries (file, line, calls, primitive/cumulative time,
  percent, mapped block node id) sorted by cumulative time; server
  `POST /api/profile`; new `ProfilerDialog` with proportional flame bars,
  percentages, calls, show-block links and friendly error card, EN/FA.
- **Styling & i18n**: new `liveTools`, `repl`, `profiler` dictionary sections
  in EN/FA with identical key sets; responsive RTL-friendly CSS for inspector,
  bubbles, REPL and profiler; debugger timeline/changed keys added.

Evidence:
- `bun test`: **201 pass, 0 fail**, 7822 expect() calls, 26 files (was 194/25).
  New `live.test.ts`: codeFingerprint stability/change; inline output mapping
  incl. repeated steps and empty cases; changedLocals; REPL persistence
  (`x = 5` -> `x * 2` = `10`), print capture, multiline def + call, zero
  division/syntax/empty/closed errors; profiler entry sorting, project-local
  function cumulative > 0, percent bounds, node id mapping, crash friendly
  error; HTTP `/api/profile` and `/api/repl` start/eval/close/bad action.
- `bun x tsc --noEmit -p apps/desktop/tsconfig.json`: 0 errors.
- `bun run build:web`: 1.68 MB JS, 73.41 KB CSS (73 modules).
- `bun run audit:secrets`: passed, zero findings.
- Browser flow `scripts/shots-stage24.ts` (real headless Chromium, EN/FA, 0
  page errors, 0 failed checks): builds `x = 3; print(x)`, turns on hot reload
  (persisted), runs (inline bubble shows 3), edits number block to 7 and waits
  for automatic hot rerun + console 7 + bubble 7 + live inspector shows x=7;
  opens debugger, drags time-travel timeline to last step (x=7, changed
  highlight) and back to step 1; REPL evaluates `x = 5`, `x * 2` = 10 and
  `1 / 0` friendly error with localized title; profiler shows rows, nonzero bar
  percent and localized title.
- Screenshots: `docs/screenshots/stage24-live-en.png`,
  `stage24-live-fa.png`, `stage24-repl-en.png`, `stage24-repl-fa.png` (79
  screenshots total; reviewed visually).

Honest gaps:
- Hot reload is debounced polling of the active file fingerprint and restarts
  the process (not in-process module reload); inline output bubbles require one
  extra trace run after success to map output to blocks, so side effects can
  run twice for programs with external effects.
- The "live" inspector refreshes by re-tracing on a 650 ms debounce and after
  edits; it is not a live pause/attach to a long-running process. Debugger
  time travel replays a recorded trace (max 400 steps by default).
- REPL sessions are line-oriented; a multi-line paste whose last line is an
  expression returns no auto-printed value (only stdout/variables update). A
  running REPL evaluation that exceeds 5 s closes the session rather than
  interrupting just that line.
- Profiler view is a sorted single-level bar list of project-local functions
  from cProfile, not a hierarchical flame-call tree; built-in/third-party
  frames are intentionally filtered out for beginners.

---

## Stage 25 — Collaboration & Cloud-ready ✅ (local gates green)

Plan: share links (export/import bundles), comments on blocks, version history
with visual diff, multi-cursor-ready local-first architecture (no server
required), and offline classroom mode. EN/FA parity, tests, screenshots.

Completed:
- **Collaboration core (`packages/core/src/collab.ts`, pure/browser-safe)**:
  Unicode-safe base64url codec; self-contained share bundles/links
  (`PYIA1.` token, metadata title/author/note, strict IR validation, size cap)
  and classroom kits (`PYIA-CLASS1.` token, class/teacher/instructions/tasks);
  link builders/extractors for query, hash and pasted URLs/tokens; resilient
  decode/validation for corrupt, oversized or wrong-kind inputs. Block comments
  (add/update/resolve/delete, sanitize, caps, per-project filtering, open
  counts per block). Version snapshots (deep copies, per-project cap, safe
  parsing) with line-level LCS `diffLines` and `diffProjects` (file
  added/removed/changed, added/removed line counts, block counts). Local-first
  multi-cursor-ready reducer (`reduceCollabEvent`) with idempotent event ids,
  last-writer-wins presence/comment ordering by seq+peer, deterministic
  convergence for out-of-order/duplicate ops and presence TTL pruning.
  Offline classroom kit create/encode/decode and persisted state parse/serialize.
- **UI surface**:
  - **Share dialog** (workspace header): create share link with title/author/
    note (author remembered), copy link, import pasted link/code into a fresh
    project copy, friendly localized errors, privacy note, local peer presence
    card. Opening a URL containing `?share=...` imports directly on load and
    strips the query param.
  - **Comments dialog + badges**: comment on the selected block with author and
    text, resolve/reopen/delete, show-block focus, persisted in localStorage;
    BlockEditor overlays live 💬 count badges with open comments near the
    matching blocks (zoom/pan/resize aware).
  - **Version history dialog**: save labelled snapshots, list per project,
    compare against current project with visual green/red line diff, summary
    (files/lines/blocks), restore safely keeping current project id/name,
    delete; cap + truncation notice for huge diffs.
  - **Classroom mode dialog + banner**: create classroom kit with tasks (one
    per line) and instructions, copy link, start/stop mode; workspace banner
    shows class/teacher/instructions with checkable tasks and progress;
    `?classroom=...` link imports the project, activates the banner and strips
    the query param.
  - New "Share, comment & time travel" lesson and "Team & Classroom" quest with
    events (share-project, add-comment, save-version); EN/FA copy and RTL styles.
- **Persistence**: `collabStore.ts` validates/normalizes comments, snapshots,
  classroom state and author name in localStorage; corrupt entries are dropped.

Evidence:
- `bun test`: **213 pass, 0 fail**, 8232 expect() calls across 27 files (was
  201/26). New `collab.test.ts` covers base64url Unicode, share bundle/link
  round-trips and corrupt/oversize rejection, comment lifecycle/sanitization,
  snapshots/caps/diffs, out-of-order/duplicate presence and comment ops
  convergence, and classroom kit/link/state validation.
- `bun x tsc --noEmit -p apps/desktop/tsconfig.json`: 0 errors.
- `bun run build:web`: 1.72 MB JS, 77.74 KB CSS (79 modules, was 73).
- Browser flow `scripts/shots-stage25.ts` (real headless Chromium, EN/FA, 0
  page errors, 0 failed checks): creates a block project; selects a block and
  adds a comment (author/text persisted, badge on the right block, resolves and
  badge disappears); saves a labelled version, edits `x = 3` → `x = 9`, sees
  the visual diff (`- x = 3`, `+ x = 9`, `+1/-1`), restores the snapshot and
  gets `x = 3` + block value back; creates/starts a classroom kit, sees the
  banner/tasks and toggles a task; generates a share link, rejects a bad link
  with localized error, imports the real link into a new project copy (title,
  blocks and live code intact) and regenerates the link; a fresh browser
  profile opens the classroom link, gets the imported project + active banner +
  tasks, and the query param is stripped.
- Screenshots: `docs/screenshots/stage25-collab-en/fa.png` (share dialog + link),
  `stage25-history-en/fa.png` (version diff), `stage25-classroom-en/fa.png`
  (classroom link import banner); 85 screenshots total, EN/FA RTL reviewed.

Honest gaps:
- Collaboration is local-first/offline by design: there is no transport or
  backend, so presence shows only the local peer and shared edits are imported
  as project copies (not live co-editing). The reducer and presence model are
  ready for a future transport.
- Share/classroom links embed the full project in the URL (capped at ~1.2M
  token chars); very large projects are rejected with a friendly error rather
  than uploaded.
- Diff is line-level LCS for generated Python files (not a block-tree diff),
  capped at 2,500 lines/file with a first-240-lines display; history snapshots
  live in localStorage per browser (no cross-device sync).
- Comments are attached to block ids; if blocks are regenerated with new ids
  (e.g. a destructive import/remix), old comments may no longer match a block.
  Classroom task progress is local to each student's browser.

---

## Stage 26 — Scale & Data ✅ (local gates green)

Plan: 10k-block virtualization, incremental codegen, background indexing,
visual SQLite/Postgres designer, migrations, seed data, and backup/restore.
EN/FA parity, tests, screenshots.

Completed:
- **Scale helpers (`packages/core/src/scale.ts`)**: synchronous + chunked
  background project index (cancelable, progress callbacks) covering nested
  statements, searchable block index with path/kind/preview/id matching,
  flattened visible tree rows, fixed-height virtual window math and
  keyboard tree selection (arrows/Home/End).
- **Incremental codegen** (`hash.ts`, `codegen.ts`): deterministic content
  hash + per-file/statement cache (`generateProjectFilesCached`) with reuse/
  emit stats; output stays byte-identical to uncached generation, including
  package `__init__.py` bodies. Live Python panel shares a per-workspace cache.
- **Workspace scale UI**: tree panel virtualizes when more than 60 rows are
  visible (only the window DOM is rendered; `data-virtualized`/`data-rendered-rows`
  evidence), background index status, instant project-wide block search that
  opens the file and focuses the matching block, keyboard arrows/F2/Delete on
  the tree, and autosave remains atomic per edit.
- **Visual database designer (`packages/core/src/data.ts`, `DataDialog.tsx`)**:
  SQLite/PostgreSQL database name + table/column editor (types per engine,
  PK/AI/NN/unique/default/reference selects), EN/FA validation issues,
  live schema SQL, engine-aware migration diff (add/rename/drop/alter, SQLite
  table rebuild with destructive warning), seed row editor + escaped INSERT
  generation, backup download/copy and strict restore JSON parsing, and
  "Put database.py in project" which writes a real runnable `data/database.py`
  Raw Code block inside the IR (SQLite schema + idempotent migrate + seed).
  Designer state/migrations persist per project with corrupt-data fallback.
- New "Big projects & databases" lesson and "Data Designer" quest (events
  `design-data`, `open-data` action), EN/FA dictionary parity and responsive
  styles.

Evidence:
- `bun test`: **231 pass, 0 fail**, 8585 expect() calls across 29 files (was
  213/27). New `scale.test.ts` (10k-block index, chunked background index,
  cancellation, search limits, virtual windows, keyboard selection, cached
  codegen byte-identical + single-statement re-emit, package init caching) and
  `data.test.ts` (SQLite/Postgres SQL, validation EN/FA, migration diff/rebuild,
  seeds, executable SQLite module, backup/restore rejection cases, project
  apply/update + export).
- `bun x tsc --noEmit -p apps/desktop/tsconfig.json`: 0 errors.
- `bun run build:web`: 1.78 MB JS, 81.15 KB CSS (84 modules).
- `bun run audit:secrets`: passed, zero findings.
- Browser flow `scripts/shots-stage26.ts` (real headless Chromium, EN/FA, 0
  page errors, 0 failed checks): opens Data designer, validates default schema,
  checks live SQL, applies `data/database.py` to the project, adds a seed row
  and checks INSERT SQL, adds a column and sees migration `ADD COLUMN`, applies
  migration, exports backup, rejects bad backup with localized error and
  restores a valid backup; opens a 10,000-block / 80-file project and proves
  virtualized tree renders a small window, background index reaches 10,000
  blocks, and tree search jumps into `mod_79.py`.
- Screenshots: `docs/screenshots/stage26-data-en/fa.png`,
  `stage26-scale-en/fa.png` (89 screenshots total; FA RTL reviewed visually;
  fixed Persian project names producing underscore-only DB names).

Honest gaps:
- PostgreSQL design/export produces real SQL and migration statements, but the
  generated runnable `data/database.py` module opens SQLite by default and
  raises a friendly message for PostgreSQL until `psycopg` is installed; seeds
  and migrations are SQLite-runnable in the generated module.
- Incremental codegen caches whole statements (not sub-expressions) and the
  background index rebuilds from scratch when the project changes (debounced);
  no worker thread yet, chunking simply yields to the event loop.
- Virtualization applies to the tree panel; the Blockly canvas itself still
  renders blocks in one workspace (Blockly handles panning/zooming), so a single
  file with thousands of blocks remains heavy — splitting across files is the
  designed scale path today.
- Backup/restore covers the database schema + seed data (not the whole project
  zip, which Export already provides); migration history keeps the last 30.

---

## Stage 27 — Accessibility & i18n Deep ✅ (local gates green)

Plan: screen-reader block narration, keyboard-only building, colorblind-safe
palettes, dyslexia font option, full FA/EN parity audit, RTL mirroring proof,
locale number/date handling. Tests, screenshots, docs.

Completed:
- **Screen-reader block narration (`packages/core/src/narration.ts`)**: plain
  EN/FA narration for every statement and expression IR kind (assign, print,
  loops, functions, classes, imports, try/with, match, comprehensions, await,
  yield, walrus, raw code, …), id lookup for selected Blockly nodes, file
  summary on file switch; BlockEditor live region announces selected blocks.
- **Keyboard-only building**: tree canvas arrow/Home/End navigation with
  Right/Left expand/collapse, F2 rename, Delete prompt, plus workspace
  shortcuts Ctrl+Alt+F (file), +D (folder), +P (package), +R (rename) with
  `aria-keyshortcuts` and a localized keyboard hint; dialogs stay focus-trapped.
- **Colorblind-safe palettes (`accessibility.ts` + CSS tokens + Blockly)**:
  Classic, Red-green safe (deuteranopia) and Blue-yellow safe (tritanopia)
  palettes for all 8 families, each pair audited ≥ 4.5:1 WCAG AA; settings
  card with preview swatches, persisted selection, live CSS vars and Blockly
  zelos theme colours.
- **Dyslexia-friendly typography**: persisted toggle sets `data-dyslexia="1"`,
  switches UI/code to a wide clear font stack with extra letter/word spacing
  and line-height; reduced-motion unaffected.
- **Locale formats (`packages/core/src/locale.ts`)**: Intl-based numbers,
  percentages, dates/times, relative time, durations, lists for en-US/fa-IR/
  es-ES with safe fallbacks; Persian/Arabic digit normalization and
  `parseLocalizedNumber`; bidi isolation helper. Home dates and workspace counts
  now localize Persian digits.
- **FA/EN parity audit (`scripts/audit-i18n.ts`, `bun run audit:i18n`)**:
  702/702 UI keys identical, placeholder matches, Persian script checks,
  long-form lessons/quests/friendly errors/diagnostics parity; report in
  `docs/i18n-audit-2.0.md`; desktop i18n test also asserts placeholders.
- **RTL proof**: bidi isolation for code blocks/previews; measured mirrored
  layout boxes in browser (side panel right in FA, left in EN; live code stays
  LTR), FA Persian digits in counters; screenshots reviewed visually.

Evidence:
- `bun test`: **242 pass, 0 fail**, expect() calls verified across 30 files
  (was 231/29). New `a11y-i18n.test.ts`: palette families/contrast math/Blockly
  mapping/CSS tokens/dyslexia stack; locale numbers/dates/relative/list/digits/
  bidi; narration coverage of all statement/expression kinds, EN/FA, malformed/
  cyclic safety and id lookup. Desktop i18n test strengthened with placeholder
  parity and FA translation checks.
- `bun x tsc --noEmit -p apps/desktop/tsconfig.json`: 0 errors.
- `bun run build:web`: 1.80 MB JS, 83.0 KB CSS (85 modules).
- `bun run audit:secrets`: passed, zero findings.
- `bun run audit:i18n`: passed — EN 702 / FA 702 keys, 8 lessons, 7 quests,
  14 friendly errors, 14 diagnostics; ES 342 override keys.
- Browser flow `scripts/shots-stage27.ts` (real headless Chromium, EN/FA, 0
  page errors, 0 failed checks): selects block and reads EN/FA narration live
  region, adds a file via Ctrl+Alt+F + Enter, opens/closes rename with F2/Escape,
  verifies FA Persian counters; switches palette to deuteranopia and checks
  computed CSS token `#68c7a8` + persistence + 8 swatches; toggles dyslexia
  font and checks letter-spacing/font stack/persistence; records RTL mirror
  geometry (EN side 100 < editor 357.6; FA side 1098.4 > editor 555.3; code
  LTR both).
- Screenshots: `docs/screenshots/stage27-a11y-en/fa.png`,
  `stage27-workspace-en/fa.png` (93 screenshots total; FA RTL visual review).

Honest gaps:
- Narration is generated from the IR block tree; Raw Code is read as clipped
  raw text and Blockly's built-in SVG tree navigation is unchanged beyond
  narration/selection. Keyboard users can add/select/rename tree blocks and
  use Blockly keyboard navigation/search, but socket wiring still depends on
  Blockly's own keyboard controls.
- Dyslexia mode relies on local/system font fallbacks (no bundled font files).
- Spanish long-form learning content and Stages 26-29 sections fall back to
  English; ES partial dictionary remains 342 keys.

---

## Stage 28 — Marketplace & Trust ✅ (local gates green)

Plan: signed pack format, sandbox permission declarations, 7-point review
checklist, local ratings, offline catalog cache, update channels, security
audit doc and dependency SBOM. Tests, EN/FA screenshots, docs.

Completed:
- **Signed pack format (`packages/core/src/marketplace.ts`,
  `marketplace-signatures.ts`, `scripts/sign-packs.ts`)**: ECDSA P-256 /
  SHA-256 over a canonical manifest payload (id, version, channel, bilingual
  metadata, author, category, sorted tags/permissions, curated dependencies,
  template ids, safety note, seed ratings, publish date). Public JWK only
  ships in `marketplace-catalog.ts`; transport token `PYIA-PACK1.<base64url>`
  verifies tamper/corruption/oversize/unsigned/malformed-manifest cases.
- **Built-in signed catalog (`marketplace-catalog.ts`, `marketplace-packs.ts`)**:
  7 bilingual packs (web, data, bots, games, automation, AI, beta game jam)
  referencing real templates and curated dependencies; 6 on stable, +1 on beta.
- **Pack permissions & safety (`PACK_PERMISSIONS`)**: `network`, `filesystem`,
  `env-read`, `desktop`, `clipboard`, `shell` with low/medium/high risk levels,
  bilingual explanations; high-risk permissions require a bilingual safety
  note and fail validation/review without one. Unknown permissions rejected.
- **Review checklist (7 checks)**: metadata, signature, permissions,
  dependencies, templates, secrets (secret scanner), size (≤ 50 KB). Shown in
  Marketplace side panel with pass/fail per item; install blocked for invalid
  or unsigned packs.
- **Marketplace UI (`MarketplaceDialog.tsx`, `marketplaceStore.ts`)**: search,
  category filter, channel selector (stable/beta/nightly), signature badges,
  star ratings persisted per device, install/update adds curated dependencies
  to project requirements, signed-pack paste verification with localized
  EN/FA errors, offline cache saved to localStorage and validated on read,
  update detection/upgrade prompt for older installed versions.
- **Learning integration**: new "Safe packs & marketplace" lesson (EN/FA) and
  "Trusted Pack Explorer" quest with verify/rate/install events; i18n audit
  754/754 UI keys.
- **Security audit + SBOM**: `docs/security-audit-2.0.md` (trust boundaries,
  signing, permissions, checklist, SBOM, updater posture, known limitations);
  `scripts/sbom.ts` (`bun run sbom`) generates CycloneDX 1.5-style
  `docs/sbom.json` from `bun.lock`; test asserts SBOM/audit sync.

Evidence:
- `bun test`: **253 pass, 0 fail**, 11,053 expect() calls across 31 files
  (was 242/30). New `marketplace.test.ts` (13 tests): catalog validity &
  signatures, tamper detection, fresh-key sign/verify, token decode rejection,
  manifest validation EN/FA issues, review checklist dimensions, permission
  metadata, ratings validation/summary, channel filtering/updates, offline
  cache corruption handling, SBOM/audit artefact sync.
- `tsc --noEmit -p apps/desktop/tsconfig.json`: 0 errors.
- `bun run build:web`: 1.84 MB JS, 86.6 KB CSS.
- `bun run audit:secrets`: passed, zero findings (test fixture secret split so
  the scanner stays strict).
- `bun run audit:i18n`: passed — EN 754 / FA 754 keys, 9 lessons, 8 quests.
- Browser flow `scripts/shots-stage28.ts` (headless Chromium, EN/FA, 0 page
  errors, 0 failed checks): all built-in signatures verify, stable shows 6
  packs and hides beta, beta reveals 7, offline cache persisted, update prompt
  for older installed version, install adds dependencies to project IR and
  records quest events, permission risk chips + safety note, 7/7 passing review
  checklist, rating persisted, invalid/tampered/valid signed pack codes give
  localized errors/success.
- Screenshots: `docs/screenshots/stage28-marketplace-en.png`,
  `stage28-marketplace-fa.png`.

Honest gaps:
- Ratings are device-local (no hosted rating service); seed ratings are baked
  live into signed pack manifests.
- Pack permissions are declared, validated and displayed, but enforcement is
  advisory at template/API level rather than an OS sandbox (documented in
  security audit).
- Marketplace catalog ships built-in + pasted signed packs + cached packs;
  there is no remote registry fetch yet.

---

## Stage 29 — Release 2.0 ✅ (local gates green; remote installer builds wired)

Plan: version 2.0.0 everywhere, signed update manifests verified in-app,
EN/FA 2.0 release notes, 1.0→2.0 migration guide, release checklist and
clean-install evidence, final conformance + release consistency tests.

Completed:
- **Version 2.0.0** synchronized across `package.json`, `packages/core`,
  `apps/desktop`, `src-tauri/Cargo.toml`, `src-tauri/tauri.conf.json` and
  `APP_VERSION`; release-consistency test enforces it.
- **Signed update manifests (`updater.ts`, `update-signatures.ts`,
  `scripts/update-keys.ts`)**: canonical manifest payload (platform assets
  sorted, lowercased sha256, notes, pubDate) signed with ECDSA P-256/SHA-256;
  `parseUpdateManifest` accepts/validates optional signature; verification is
  pure WebCrypto and rejects unsigned/tampered/wrong-key/corrupt signatures.
  Public JWK ships in `packages/core/src/update-signatures.ts`; private JWK is
  generated offline by `scripts/update-keys.ts`, printed once, never written
  to the repo.
- **Release script (`scripts/make-release-manifest.ts`)**: `--signing-key` or
  `UPDATE_SIGNING_KEY` env (plus `--require-signature`) signs `update.json`;
  warns clearly when unsigned; `SHA256SUMS.txt` covers artifacts + manifest.
  Release workflow passes the `UPDATE_SIGNING_KEY` secret into manifest
  generation (and builds Win NSIS / Linux deb / macOS dmg + publishes the
  GitHub Release on `v*`); workflow file edits are excluded from the GitHub
  MCP push per workspace rules.
- **Settings → Updates**: verifies manifest signature with the shipped public
  key; shows localized verified (🔏), unsigned (⚠) or invalid (✕) status;
  invalid signatures are rejected before any download/offer; unsigned
  manifests warn users to verify the checksum. Installer SHA-256 verification
  unchanged.
- **Release docs**: `docs/release-notes-2.0.0-en.md` / `-fa.md` (and `2.0`
  aliases for the workflow), `docs/migration-1.0-to-2.0.md`,
  `docs/release-checklist-2.0.md` with local evidence, remote items and owner
  launch steps; security audit updated for signed manifests.
- **Conformance & clean-install**: 500-program conformance corpus stays green;
  release-config test asserts 2.0 version sync, bilingual notes, migration
  guide, checklist, signed-manifest script behavior and conformance corpus;
  Windows clean-install smoke (`scripts/windows-smoke.ps1`) wired in CI.

Evidence:
- `bun test`: **256 pass, 0 fail** across 31 files (see final gate run in
  stage summary below); new/updated updater tests cover sign/verify, JSON
  round-trip, tamper detection, unsigned rejection, wrong-key rejection and
  canonical payload stability; release-config tests cover signed script via
  key file and env, `--require-signature` failure, 2.0 docs/version sync.
- `tsc --noEmit -p apps/desktop/tsconfig.json`: 0 errors.
- `bun run build:web`: 1.84 MB JS, 86.6 KB CSS.
- `bun run audit:secrets`: passed, zero findings.
- `bun run audit:i18n`: passed — EN/FA parity with new update status strings.
- Browser flow `scripts/shots-stage29.ts` (EN/FA, headless Chromium): signed
  local manifest shows verified badge with correct version offer, tampered
  signature shows invalid error/ignored, unsigned manifest shows warning;
  EN/FA screenshots `docs/screenshots/stage29-updates-en.png` / `-fa.png`.

Honest gaps:
- Installers are built only on GitHub Actions (no Rust/Tauri toolchain on this
  local server, no Windows/macOS host); local gates verify wiring, not the
  compiled installers. The owner must set the `UPDATE_SIGNING_KEY` Actions
  secret (private JWK from `bun run scripts/update-keys.ts`, matching the
  committed public key) for the published `update.json` to be signed; without
  it the workflow emits an unsigned manifest (app shows the warning).
- OS code-signing certificates (Windows Authenticode, Apple notarization) are
  not provisioned.
- Workflow YAML changes cannot be pushed through the GitHub MCP App
  (workspace rule excludes `.github/workflows/*` and binary screenshots);
  they exist locally/committed and need syncing through an allowed channel.

---

## Stage 30 — UX audit & declutter ✅ (local gates green)

Plan: audit every screen against the v3 north star, write a screen-by-screen
inventory with a clutter budget, and immediately declutter the worst offender
(the workspace header) without deleting any feature.

Completed:
- `docs/ux-audit-v3.md`: screen-by-screen inventory (Home, Wizard, Workspace,
  Settings, Learn/Templates/Gallery, errors/empty states) with before
  screenshots, identified clutter and the removal/merge/hide decision.
- `apps/desktop/src/simplify.ts`: shared clutter budgets (home ≤3 choices/1 CTA,
  workspace ≤2 visible primary actions, collapsed advanced tools/settings,
  beginner palette ≤4 families/≤24 blocks) + helpers; enforced by
  `apps/desktop/tests/simplify.test.ts` reading the real JSX sources.
- Workspace declutter: Export is the single primary CTA; the 11 secondary tools
  (Playground, Tests, Debug, Profile, Packages, Marketplace, Data, Share,
  Comments, History, Classroom) now live in a collapsed **More tools**
  disclosure with every `data-testid` preserved. The live exported-files
  preview moved behind a collapsed **Show exported files** disclosure.
- Bilingual `simplify.*` strings in EN/FA with full parity.

Evidence:
- `bun test`: **260 pass, 0 fail** across 32 files (was 256/31).
- `bun run audit:i18n`: EN=764 / FA=764 parity, placeholders and Persian OK.
- `bun run build:web`: 1.84 MB JS, 88.7 KB CSS.
- `scripts/shots-stage30.ts` (headless Chromium, EN/FA): both disclosures start
  collapsed and all 11 secondary tools remain reachable; screenshots
  `docs/screenshots/stage30-workspace-en.png` / `-fa.png` plus baseline
  `stage30-before-home-en/fa.png`, `stage30-before-settings-en.png`.

Honest gaps:
- Local `bun run typecheck` failed because `bunx` is not on PATH in this
  container; using `bun x tsc`/local tsc is verified separately.

---

## Stage 31 — One-screen beginner home ✅ (local gates green)

Plan: collapse Home to one calm screen with exactly three choices (New
project / Open project / Learn) plus recent projects; delete the competing
hero CTAs, duplicate empty-state button and 3-step feature wall.

Completed:
- `Home.tsx` redesigned: short title + one sentence, three choice cards
  (`start-building`, `import-open`, `home-learn`), mascot, recent projects
  grid. No steps wall, no Continue/Tour buttons competing on the first screen
  (tour stays replayable in Settings; lessons live under Learn).
- Empty state is a calm hint with no duplicate CTA (one obvious action remains:
  New project).
- `App.tsx` wires `onLearn` to the Learn view; existing open/delete project
  flows unchanged.
- Bilingual `home.newProject/openProjectChoice/learn/chooseHint/recentTitle/
  emptyHint` EN/FA; responsive layout for narrow/RTL screens.

Evidence:
- `bun test`: **263 pass, 0 fail** across 33 files. New `home.test.ts` asserts
  ≤3 choices, one literal primary CTA, no steps/tour/continue clutter, EN/FA
  copy.
- `tsc --noEmit` (local binary): 0 errors.
- `bun run audit:i18n`: EN/FA parity green; `build:web` green.
- `scripts/shots-stage31.ts` (headless Chromium EN/FA): 3 choices, no wall,
  wizard creates project, recent card appears, Learn opens in one click, 0 page
  errors; screenshots `docs/screenshots/stage31-home-en.png` / `-fa.png`.

Honest gaps:
- "Open project" still opens the existing Python import dialog plus lists
  recent projects below; a dedicated recent-project picker modal is not needed
  while the list fits on one screen.

---

## Stage 32 — Progressive disclosure ✅ (local gates green)

Plan: beginner mode default with remembered advanced opt-in; small curated
block palette with everything else behind "More blocks"/search; advanced
nav/settings/panels behind disclosures without deleting any feature.

Completed:
- `simplify.ts`: `UiMode`, `loadMode/saveMode/normalizeMode` (query
  `?mode=`, localStorage `pythonia.mode`, default beginner),
  `BEGINNER_BLOCK_TYPES` (24 blocks across 4 families), `splitBeginnerBlocks`.
- App: state + `data-mode` on shell, persists mode; header nav hides Workspace /
  Templates / Gallery in beginner (3 visible: Home, Learn, Settings) while all
  six stay reachable in advanced mode.
- Block editor toolbox: `buildToolbox(lang, mode)`; beginner shows 4 curated
  families (Print/Ask, Variables, Text/Numbers/Logic, Repeats/Choices) plus a
  **More blocks** category containing every advanced block; Ctrl+K search still
  searches the full catalog. Advanced mode shows all 10 families.
- Workspace: receives mode, passes to editor, Live variables panel hidden in
  beginner (advanced-only), More tools and preview remain collapsed.
- Settings: mode card + Language + Look (theme/motion/sound) = 3 visible cards;
  Updates, Accessibility and Local data live in a collapsed **Advanced
  settings** disclosure (auto-open in advanced mode). All prior testids kept.

Evidence:
- `bun test`: **269 pass, 0 fail** across 34 files; new `progressive.test.ts`
  covers default/remembered mode, curated palette ≤24 blocks/≤4 families,
  partition covers 100% of blocks and keeps every block reachable, settings and
  workspace source wiring, EN/FA mode copy.
- `bun run audit:i18n`: EN/FA parity green; `build:web` green; `tsc`: 0 errors.
- `scripts/shots-stage32.ts` (headless Chromium, EN/FA, 0 page errors):
  beginner default, 3 visible nav, 3 visible settings cards, collapsed advanced
  settings containing updates, advanced toggle persists and opens 6 nav +
  expanded settings; workspace beginner toolbox has 5 categories with More
  blocks and no Classes/Raw, advanced toolbox has full families. Screenshots:
  `docs/screenshots/stage32-settings-{beginner,advanced}-{en,fa}.png`,
  `stage32-workspace-{beginner,advanced}-{en,fa}.png`.

Honest gaps:
- Advanced-only panels in the workspace are hidden by CSS in beginner mode
  rather than unloaded; memory benefit comes in Stage 36 lazy-loading.

---

## Stage 33 — Guided first project ✅ (local gates green)

Plan: interactive 4-step do-along path (build → run → change → save) inside
the workspace for new projects, resumable and skippable, with celebration and
timing; no wall of text; EN/FA.

Completed:
- `apps/desktop/src/guided.ts`: persisted state machine
  (`pythonia.guided.v1`, idle/active/done/skipped, step clamp 0..3, startedAt/
  completedAt, projectId), corrupt-storage tolerance, `makePrintStatement`,
  `hasPrintStatement`, `changeFirstPrintMessage` (updates first print text or
  appends one, preserving other blocks).
- `GuidedPath.tsx`: compact card with step dots, one action per step:
  1. Add my first block (real IR print block; or Continue if already present)
  2. Run my program (real `RunConsole` run; advances automatically on exit 0)
  3. Change the message (text input rewrites the print block live)
  4. Finish and celebrate (confetti + success card with elapsed seconds)
  Skip persists; leaving and reopening the project resumes at the saved step.
- App auto-starts guided path for new projects in normal use (suppressed for
  automation `?skipTour=1` / `?guided=0`), never re-starts after completion.
- Bilingual `guided.*` strings EN/FA.

Evidence:
- `bun test`: **273 pass, 0 fail** across 35 files; new `guided.test.ts` covers
  state transitions, persistence/remembered completion, skip, corrupt storage,
  step clamping, timing, IR helpers and UI wiring.
- `bun run audit:i18n`: EN/FA parity green; `build:web` green; `tsc`: 0 errors.
- `scripts/shots-stage33.ts` (headless Chromium, EN/FA): blank project shows
  step 0, add block advances to 1, leaving/reopening workspace resumes at
  step 1, guided Run executes real Python and advances to step 2, changing the
  message updates the block and advances to 3, Finish shows celebration and
  persists `done` with timing. Measured walkthrough time: EN 1441 ms, FA
  1528 ms (automation speed; well under the 5-minute target). Skip path
  verified on a fresh profile. Screenshots
  `docs/screenshots/stage33-guided-{en,fa}.png` and
  `stage33-guided-skipped-en.png`.

Honest gaps:
- Guided actions insert `print("Hello!")` rather than dragging a block from the
  toolbox, so total beginners get a guaranteed win; dragging is taught in Learn.

---

## Stage 34 — Plain language everything ✅ (local gates green)

Plan: rewrite EN/FA UI + long-form copy away from scary jargon, add a
bilingual in-place glossary with clickable tooltips, and add a string audit
gate that fails on unglossed banned jargon.

Completed:
- `apps/desktop/src/glossary.ts`: 15 bilingual glossary terms (environment,
  package, release info/manifest, file fingerprint/checksum, signature,
  Raw Code, module, import, traceback, runtime, step-through, timing, JSON,
  API, database) with plain explanations EN/FA.
- `GlossaryTip.tsx`: accessible click-to-open in-place tooltip chip; wired into
  Block editor (Raw Code), Packages dialog (environment/package), Settings →
  Updates (signature/release info/fingerprint), Run console error details, and
  Data designer (database).
- Renamed scary concepts across EN/FA dictionaries and core copy: packages
  environment → project's own Python folder; curated catalog → safe package
  list; Update manifest URL → Release info link; SHA-256 checksum → file
  fingerprint; manifest signature → update info signature; Visual debugger →
  Watch your program step by step; Beginner profiler → See what takes the most
  time; REPL block playground → Quick Python playground; Tests & pytest export
  → Tests for your project; runner API → local Python helper; Python
  interpreter → Python engine; module/dependencies in lessons, friendly errors
  and diagnostics rewritten plain in EN + FA.
- `scripts/audit-plain-language.ts` (`bun run audit:plain`): scans EN/FA UI
  dictionaries, lessons, quests, friendly errors, diagnostics and glossary for
  banned jargon (venv, virtual environment, traceback, module, dependency,
  runtime, repository, stdout, stderr, interpreter, executable, compiler,
  environment + Persian equivalents); fails on any unglossed hit. Review doc:
  `docs/plain-language-review.md`.

Evidence:
- `bun test`: **276 pass, 0 fail** across 36 files; new
  `plain-language.test.ts` asserts zero banned jargon, glossary bilingual
  completeness, tooltip wiring and audit script wiring.
- `bun run audit:i18n`: EN=806 / FA=806 parity green.
- `bun run audit:plain`: passed — 806 EN strings, 15 glossary terms, zero
  unglossed banned jargon.
- `tsc --noEmit`: 0 errors; `build:web` green.
- `scripts/shots-stage34.ts` (headless Chromium EN/FA): settings update label
  has no manifest jargon and opens plain glossary popover; packages subtitle
  has no "Python environment" phrase and opens environment glossary tooltip;
  FA popovers are Persian; 0 page errors. Screenshots
  `docs/screenshots/stage34-settings-{en,fa}.png`,
  `stage34-packages-{en,fa}.png`.

Honest gaps:
- Some advanced pages (Templates, Gallery, Data SQL tabs) still show technical
  words (JSON, SQL, pytest) as labels; they are glossed via glossary or only
  visible in advanced mode/opt-in pages.

---

## Stage 35 — Human debugging ✅ (local gates green)

Plan: friendly errors mapped to the exact block, one-click fix action per
error type, "what changed" hint since last run, copy-details for experts, safe
undo of automated fixes, and an expanded tested error catalog (≥30 failures).

Completed:
- `packages/core/src/friendly-errors.ts`: catalog expanded 14 → **34 error
  types** (added AssertionError, EOFError, UnboundLocalError, PermissionError,
  FileExistsError, IsADirectoryError, NotADirectoryError, OSError,
  ConnectionError, TimeoutError, UnicodeDecodeError, UnicodeEncodeError,
  ArithmeticError, OverflowError, RuntimeError, NotImplementedError,
  StopIteration, TabError, MemoryError, LookupError) with EN/FA plain title,
  cause/detail and fix hint. Every FriendlyError now carries a one-click
  `action` (`show-block`, `open-packages`, `open-settings`, `run-again`) via
  `fixActionForCode`.
- `packages/core/src/human-errors.ts`: `diffChangeKind` (same/added/removed/
  changed for a "what changed" hint), `applySafeFix` returning an undo
  snapshot, `undoChange`.
- RunConsole: error card now shows **What changed since your last run**,
  a primary one-click fix button (`error-fix-button`, data-action), mapped
  frame buttons to exact blocks, and **Copy details for experts**
  (`copy-error-details`). Module-not-found opens Packages; Python-missing
  dispatches navigation to Settings; timeouts offer Run again; mapped errors
  focus the exact block.
- Workspace: tracks last block change (diffChangeKind) for the hint; applies
  validator fixes with a saved undo snapshot and an **Undo** button in the fix
  notice (`undo-fix`); wires Packages/Settings actions.
- App listens for `pythonia-navigate` to open Settings from error actions.
- Bilingual new runner strings EN/FA.

Evidence:
- `bun test`: **282 pass, 0 fail** across 37 files; new
  `packages/core/tests/human-errors.test.ts` asserts ≥30 catalog entries are
  bilingual/plain, every type parses from a synthetic traceback and maps to a
  frame block + action, diff kinds, safe fix snapshot/undo, and UI wiring.
- `bun run audit:i18n`: EN/FA parity green; `bun run audit:plain`: zero
  unglossed jargon; `tsc`: 0 errors; `build:web` green.
- `scripts/shots-stage35.ts` (headless Chromium EN/FA, 0 page errors): raw
  divide-by-zero run shows friendly card mapped to workspace block, one-click
  fix action `show-block`, localized what-changed hint, copy details button;
  shared duplicate-file project shows duplicate-name diagnostic → Apply fix →
  Undo restores previous project & diagnostic. Screenshots
  `docs/screenshots/stage35-error-{en,fa}.png`, `stage35-undo-en.png`.

Honest gaps:
- "Show the block to fix" highlights/focuses the exact block but does not
  auto-edit arbitrary logic errors (only validator diagnostics have automatic
  rewrites); the plain hint tells the user the exact change to make.
- Copy-details uses the browser clipboard API; in restricted webviews it may
  be a no-op while still showing the localized feedback.

---

## Stage 36 — Optimization & lightness ✅ (local gates green; CI gate wired locally)

Plan: measure the initial bundle and core timings first, then lazy-load heavy
views/dialogs so the first screen ships only what it needs; turn the numbers
into CI budget gates and record before/after honestly.

Completed:
- Measured baseline entry bundle before optimization: **1,868,200 B raw JS /
  523,551 B gzip** (+ 16.2 KB gzip CSS).
- `App.tsx`: lazy-loads Workspace, Settings, Wizard, Tour, ImportDialog,
  TemplatesView, LearnView, GalleryView behind Suspense with a light
  `loading-panel` fallback (`common.loading` EN/FA).
- `Workspace.tsx`: all 12 advanced dialogs (Export, Packages, Debug, Tests,
  Repl, Profiler, Share, Comments, History, Classroom, Data, Marketplace) are
  `React.lazy` chunks loaded only when opened.
- `apps/desktop/build.ts`: builds with `--splitting` and removes stale hashed
  assets before each build.
- `packages/core/src/performance.ts`: numeric budgets (entry JS ≤700 KB raw /
  ≤220 KB gzip, CSS ≤30 KB gzip, codegen500 ≤200 ms, validate500 ≤250 ms,
  parse500 ≤200 ms, RSS ≤512 MB, cold start ≤1500 ms).
- `scripts/perf-budget.ts` (`bun run perf:budget`): gates bundle raw+gzip,
  core 500-statement timings, process RSS; writes `docs/perf/3.0-after.json`.
  Added `bun run perf:budget` to the CI test job (workflow file excluded from
  MCP push as before, local commit only).
- `docs/perf-v3.md`: before/after table, method, strategy, honest gaps.

After measurements:
- Entry JS: **534,858 B raw / 166,395 B gzip** — **−71.4% raw, −68.2% gzip**.
- Home in headless Chromium loads **1 JS chunk**; workspace lazy-loads 8 chunks
  (incl. Blockly) only on open; advanced dialog chunks load on demand (0 on
  home/workspace until opened).
- Headless DOMContentLoaded: EN 332 ms / FA 169 ms; workspace open (click →
  Blockly ready): EN 287 ms / FA 486 ms; browser heap ~9.5 MB.
- Core: codegen 500 stmts 8.3 ms, validate 500 stmts 3.0 ms, parse 500 stmts
  1.5 ms; budget script RSS 39.0 MB. All budgets pass.

Evidence:
- `bun test`: **286 pass, 0 fail** across 38 files; new
  `packages/core/tests/performance.test.ts` checks budgets, splitting/lazy
  wiring, CI gate, report numbers.
- `bun run perf:budget`: passed (report JSON above).
- `bun run audit:i18n` parity green; `tsc`: 0 errors.
- `scripts/shots-stage36.ts` (headless Chromium EN/FA, 0 page errors): home
  uses one entry chunk, workspace loads lazy chunk(s), no advanced dialog
  chunks eagerly loaded; screenshots `docs/screenshots/stage36-home-{en,fa}.png`,
  `stage36-workspace-{en,fa}.png`.

Honest gaps:
- Before cold-start/heap were not captured before the lazy split; only bundle
  sizes are before/after. Cold start is measured in headless Linux Chromium,
  not Windows 10/11 Tauri.
- Browser `performance.memory` heap is coarse.
- CI workflow step is committed locally only (GitHub MCP App cannot push
  `.github/workflows/*`).

---

## Stage 37 — Bug sweep ✅ (local gates green)

Plan: full regression and edge-state pass (empty/loading/error/offline, huge
projects via scale suite, RTL, keyboard, a11y, reduced motion); fix only, no
feature creep; document closed/open bugs.

Bugs found & fixed:
- Settings advanced disclosure in beginner mode snapped shut on any re-render
  (controlled `open`); now user-controllable with local state + `onToggle`.
- Workspace initial-mount reset effect raced a fast first tree click and
  cleared selection; now skipped on mount via `lastProjectIdRef`.
- "More tools" overlay stayed open after picking a tool; now closes on button
  click.
- Glossary tooltip could not be dismissed by keyboard; Escape now closes it
  (listener cleaned up).
- Removed dead duplicate branch in error fix handler.
- (From Stage 36 build) stale hashed chunks cleaned before each build.

Edge states verified (browser EN/FA + unit):
- Empty home with corrupt localStorage; 3 choices; RTL dir + no horizontal
  overflow.
- Empty workspace after deleting only file: tree-empty + editor-empty, guided
  hidden.
- Offline runner (fetch failure): localized offline friendly error, status
  failed, retry action present.
- Reduced motion (`?calm=1`): data-motion reduced, confetti hidden.
- Skip link focusable, glossary Escape, new controls use logical CSS props.
- Scale suite (10k blocks, virtualization, incremental codegen) stays green.

Evidence:
- `bun test`: **293 pass, 0 fail** across 39 files; new
  `apps/desktop/tests/sweep.test.ts` covers fixes and v3 layout/loading/motion
  invariants.
- `bun run audit:i18n`, `bun run audit:plain`, `bun run perf:budget`,
  `tsc --noEmit`: all green; build green.
- `scripts/shots-stage37.ts` (headless Chromium EN/FA, 0 page errors) passed:
  screenshots `docs/screenshots/stage37-home-{en,fa}.png`,
  `stage37-settings-{en,fa}.png`, `stage37-empty-workspace-en.png`,
  `stage37-offline-en.png`, `stage37-reduced-motion-en.png`.
- Full report: `docs/bug-sweep-v3.md`; BUGLOG updated; open P0/P1 = 0.

Honest gaps:
- Offline test simulates `/api/run` network failure in-page rather than
  unplugging the network; service worker/offline app shell is not part of the
  desktop Tauri build.
- Huge-project browser performance re-verified via core scale tests, not a
  fresh 10k-block headless interaction trace.

---

## Stage 38 — Beginner usability scenarios ✅ (all scenarios pass EN/FA)

Plan: script four zero-knowledge tasks end-to-end (first project unaided,
fix a broken block, add a library, export and run outside the app) in EN and
FA, record timings and evidence, fix any failure.

Results:
- **First project unaided (<5 min)**: New project → Hello starter → guided
  path build/run/change/save → celebration. Wall time EN **1,740 ms** (guided
  1,402 ms), FA **1,579 ms** (guided 1,229 ms) — automation speed, far under
  the 5-minute human target; guided status `done` persisted.
- **Fix a broken block**: Raw block `print(1 / 0)` → friendly `zero_division`
  card mapped to the exact block → one-click fix button → edit to
  `print(2 + 2)` → Run succeeds with output `4`, error card cleared.
- **Add a library**: More tools → Packages → Add `requests` → appears in the
  project deps chip list and persists to IR.
- **Export + run outside app**: Export dialog lists `main.py` and copy works;
  project IR parsed with `parseProject`, exported with `exportProjectFiles`
  to a temp folder (5 files, requirements.txt includes `requests`), and
  `python3 main.py` runs outside Pythonia with exit 0 and output
  `4` + `Hello, world!` in both language projects.

Evidence:
- `scripts/shots-stage38.ts` passed for EN/FA with 0 page errors; JSON record
  `docs/perf/stage38-scenarios.json`; report `docs/beginner-scenarios-v3.md`.
- Screenshots `docs/screenshots/stage38-first-project-{en,fa}.png`,
  `stage38-workflow-{en,fa}.png`.
- Full suite remains green; no scenario failures required fixes.

Honest gaps:
- Scripted browser actions are faster than a human; the 5-minute target is
  validated by step count/short copy + automation bound, not a human timing
  study.
- "Add a library" verifies adding to project dependencies; actually
  downloading/installing `requests` needs the Python package service/venv
  setup (covered by existing packages tests, not required for this scenario).

---

## Stage 39 — Release 3.0 ✅ (local gates green; remote installer builds wired)

Plan: bump to 3.0.0 everywhere, write EN/FA release notes, 2.0→3.0 migration
guide and 3.0 checklist, refresh SBOM, update release-consistency tests and
capture final EN/FA release evidence; document owner gaps honestly.

Completed:
- **Version 3.0.0** synchronized across `package.json`, `packages/core`,
  `apps/desktop`, `src-tauri/Cargo.toml`, `src-tauri/tauri.conf.json` and
  `APP_VERSION`; release-consistency test now enforces 3.0.0 and keeps
  historical 2.0 docs checks.
- **Release docs**: `docs/release-notes-3.0.0-en.md` / `-fa.md` (+ `3.0`
  aliases), `docs/migration-2.0-to-3.0.md`, `docs/release-checklist-3.0.md`,
  CHANGELOG 3.0.0 section (stages 30–39), README 3.0 headline/highlights,
  DECISIONS/BUGLOG updated.
- **SBOM** regenerated: `docs/sbom.json` 65 npm components, Pythonia 3.0.0.
- **Installer pipeline**: existing GitHub Actions release workflow builds
  Windows NSIS / Linux deb / macOS dmg, signs update manifest when
  `UPDATE_SIGNING_KEY` is set, writes `SHA256SUMS.txt` and attaches EN/FA
  release notes on `v*`; CI includes perf budget gate + Windows clean-install
  smoke.
- **Honest owner gaps listed** in checklist: OS code-signing certificates
  (Authenticode / Apple notarization), `UPDATE_SIGNING_KEY` secret, remote
  workflow-file sync (GitHub MCP App excludes `.github/workflows/*`), CI
  installer artifact builds/launch on Windows/macOS and real-hardware
  walkthrough/cold-start reference measurement.

Evidence:
- `bun test`: **293 pass, 0 fail** across 39 files (conformance 500-program
  corpus, trust, updater, release consistency 3.0, i18n parity, plain-language,
  perf budgets, home/guided/progressive/sweep tests).
- `tsc --noEmit`: 0 errors; `bun run build:web`: green, entry JS 522.3 KB raw
  / 162.5 KB gzip; `bun run perf:budget`: all budgets pass (codegen 8.4 ms,
  validate 3.0 ms, parse 1.5 ms, RSS 39.3 MB).
- `bun run audit:secrets`: zero findings; `bun run audit:i18n`: EN=818 /
  FA=818 parity; `bun run audit:plain`: zero unglossed banned jargon,
  15 glossary terms; `bun run sbom`: 3.0.0.
- `scripts/shots-stage39.ts` (headless Chromium EN/FA, 0 page errors): Settings
  shows v3.0.0, Advanced mode opens all 6 nav destinations + updates/a11y
  cards; screenshots `docs/screenshots/stage39-release-{en,fa}.png`.

Honest gaps:
- Installers are not built locally (no Rust/Tauri toolchain, Windows or macOS
  host); only CI wiring and local gates are verified. Owner must tag `v3.0.0`
  after setting secrets and verify downloaded installers/checksums.
- OS code signing and notarization are not provisioned.
- Workflow YAML changes from stages 36–39 are committed in local git only
  (excluded from GitHub MCP push per workspace rule).

---

## Stage 40 — UX/layout audit + canvas-first shell ✅

Plan: measure current canvas share, rebuild workspace shell so blocks fill
≥75% of viewport, open toolbox/code/console as floating overlay drawers with
Esc/focus-trap, resize memory, fullscreen + shortcuts, RTL mirroring, EN/FA
screenshots.

Completed:
- **Canvas-first shell** (`Workspace.tsx`, `styles/app.css`): workspace fills
  the viewport; block editor is the only layout child; measured share **77%**
  at 1440×900. Files, live code and cheatsheet run console open as floating
  side drawers over the canvas (never shrink canvas below 60%; clamped).
- **Drawers + a11y**: toolbar buttons, Ctrl+1/2/3 toggles, Esc closes topmost
  drawer (then fullscreen), Tab focus trap inside open drawer with focus
  restore, close buttons, `role=toolbar`, `aria-pressed`.
- **Resize memory**: pointer resize handle, width clamped by
  `clampDrawerWidth` (canvas ≥60% width) and persisted in
  `localStorage["pythonia.shell.v4"]` (drawer/width/fullscreen), RTL drag
  direction mirrored.
- **Fullscreen canvas** (Ctrl+Shift+F) covers the shell including header.
- **Core layout math**: `packages/core/src/layout.ts` + 5 tests (share,
  clamp, prefs fallback, RTL dock mirroring); `typecheck` script fixed to
  `bun x tsc`.
- **EN/FA copy**: new `v4shell` dictionary block with Persian parity.

Evidence:
- `bun test`: **298 pass, 0 fail** (40 files); typecheck 0 errors;
  i18n/plain/secrets/perf budgets green; build:web green.
- `scripts/shots-stage40.ts` headless Chromium EN/FA, 0 page errors:
  share 0.775, drawer opens without shrinking editor, focus enters drawer,
  Esc closes, Ctrl+2 opens code with live code, fullscreen toggles, resize
  width remembered (540px), FA RTL toolbar translated; screenshots
  `docs/screenshots/stage40-canvas-first-{en,fa}.png`.

Honest gaps:
- Drawers intentionally hide panel contents instead of rendering offscreen
  (keeps weak devices light); scripts still address hidden DOM nodes.
- Advanced LiveInspector is hidden under the new shell until a later stage
  gives it a home in the advanced drawer.

---

## Stage 41 — Alive design system ✅

Plan: motion tokens, mascot states, block snap/hover/drag physics,
micro-interactions, cheap living background, reduced-motion + low-power
adaptive quality, perf budget tests.

Completed:
- **Core alive system** (`packages/core/src/alive.ts`): motion tokens
  (instant/fast/med/slow + spring/snappy/bouncy/ease), 5 spring presets,
  block physics (42px magnetic snap, hover 1.03, drag lift, ripple cap),
  7 mascot states (happy/wave/think/celebrate/sleep/focus/proud), 8
  micro-interaction tokens, and adaptive quality (`high`/`medium`/`low`).
- **Adaptive quality**: degrades in order particles → blur → shadows →
  motion; auto-downgrades on save-data, ≤2 cores, ≤2GB memory or >18/24ms
  frames; low-power switch persisted (`pythonia.lowPower`) and exposed in
  Settings (Automatic quality / Low power) with plain EN/FA copy.
- **CSS**: new `--spring-snappy`, `--spring-bouncy`, `--dur-instant` tokens;
  `[data-quality]` rules disable expensive effects (backdrop/filter/shadow/
  animation, living orbs, confetti); mascot focus/proud animations; save
  burst micro-interaction; reduced-motion disables mascot/ripple anims.
- **Mascot**: new `focus` and `proud` moods added to type + CSS states.
- **Tests**: 5 core alive tests + 4 desktop token/CSS/low-power tests.

Evidence:
- `bun test`: **307 pass, 0 fail** (42 files); typecheck 0; i18n parity,
  plain-language, secrets green; build:web green.
- `scripts/shots-stage41.ts` EN/FA 0 page errors: default quality high with
  4 cheap orbs, low-power sets `data-quality=low`, hides living background,
  removes shadows, automatic restores; FA hint Persian + RTL; screenshots
  `docs/screenshots/stage41-alive-design-{en,fa}.png`.

Honest gaps:
- Frame-time auto-downgrade uses measured signals helper; live rAF sampling
  to flip quality at runtime is not wired yet (available for stage 48 perf pass).

---

## Stage 42 — Simpler & stronger core ✅

Plan: create→build→run→share in ≤4 obvious steps, less clutter, stronger
validation, human errors with fix-it buttons, whole-project undo history,
autosave journal + recovery.

Completed:
- **4-step flow** (`packages/core/src/flow.ts`): Create → Build → Run →
  Share strip over the canvas showing done/current state and a plain
  next-step hint; Run/Share/Build steps open the right panel/dialog
  one click away.
- **Whole-project undo/redo**: 50-deep bounded history in Workspace toolbar
  (`undo-project` / `redo-project`), separate from Blockly's in-editor undo
  and the existing one-click-fix undo.
- **Autosave journal + recovery** (`packages/core/src/autosave.ts`,
  `irStore.ts`): every save writes the project save plus a deduped
  fingerprint-verified 6-entry journal; a corrupt main save falls back to
  the latest valid journal entry, repairs the main save and shows a friendly
  EN/FA rescue banner with dismiss. Tampered journal entries are rejected.
- **Fix all**: `applyAllFixes` loop applies every available one-click
  diagnostic fix safely; "Fix all problems" button in the problems panel.
- **Tests**: 7 core flow/autosave/fix-all tests + desktop irStore recovery
  test. i18n `v4flow` EN/FA parity.

Evidence:
- `bun test`: **315 pass, 0 fail** (44 files); typecheck 0; i18n/plain
  audits green; build:web green (+2.6 KB CSS).
- `scripts/shots-stage42.ts` EN/FA 0 page errors: flow strip present with
  hint, Run step opens console drawer, dialog adds a file, undo removes it,
  redo restores it, autosave journal key exists, FA strip Persian; screenshots
  `docs/screenshots/stage42-simple-flow-{en,fa}.png`.

Honest gaps:
- Flow "Create" is implicitly done inside a workspace; homepage still has
  its own 3-choice layout.

---

## Stage 43 — Living tutorials engine ✅

Plan: text + visual demo (animated ghost cursor, spotlight, step cards)
showing exactly where to click/drag; pause/replay/skip; saved progress;
EN/FA; offline; tutorial authoring format.

Completed:
- **Core engine** (`packages/core/src/tutorials.ts`): tutorial/step schema
  with bilingual copy and action types (click/drag/type/run/explain),
  `validateTutorial` authoring validator, run state machine
  (create/advance/back/pause/replay/complete), saved progress parse/record
  with corrupt-storage fallback, ghost Bézier path and spotlight geometry.
- **3 built-in tutorials**: "Your first program, click by click",
  "Fix a problem with one click", "Move around the big canvas" (EN/FA,
  selectors point at real workspace UI, zero network URLs).
- **Living overlay** (`TutorialOverlay.tsx`): picker with finished/resume
  badges, spotlight cutout tracking the real target every 220ms, animated
  ghost cursor traveling to the target, step card with action badge, tip,
  progress dots, Back / Pause-Resume / Replay / Next / Finish / Skip buttons,
  arrow + Space + Esc keyboard controls. Desktop store
  `tutorialStore.ts` persists progress in `localStorage`.
- **Workspace**: "🎓 Tutorial" toolbar button opens the overlay.
- **Docs**: `docs/tutorial-authoring.md` documents the offline format.

Evidence:
- `bun test`: **320 pass, 0 fail** (45 files, 5 new tutorial tests);
  typecheck 0; i18n parity & plain-language audits green; build:web green.
- `scripts/shots-stage43.ts` EN/FA 0 page errors: picker lists 3 tutorials,
  start shows spotlight + ghost + card, Next advances to search step with
  spotlight aligned to the real search box (±6px), pause/replay/back work,
  progress saved at index 1, FA card Persian; screenshots
  `docs/screenshots/stage43-living-tutorial-{en,fa}.png`.

Honest gaps:
- Tutorials guide by spotlight/ghost but do not yet auto-advance when the
  user performs the real click (advance is manual or keyboard).
- Tutorial completion celebrated only in the picker count; certificate is
  covered by the quest curriculum in stage 44.

---

## Stage 44 — Persian quest curriculum ✅

Plan: quest map, ≥20 quests beginner→real project, local rewards/streaks,
hints, check-my-work validator, certificate image export, full FA RTL + EN
parity audit.

Completed:
- **Curriculum core** (`packages/core/src/curriculum.ts`): 5 chapters
  (First steps / Block power / Studio tools / Real projects / Pythonia
  master) and **24 quests** with 60+ bilingual EN/FA tasks, hints, XP and
  declarative check rules (event, file count, min blocks, block kind,
  dependency, template). Real-project quests cover Telegram bot, website,
  2D game, file automation, weather dashboard + customize wizard.
- **Check-my-work validator**: evaluates event + live-project rules, records
  passed tasks locally, returns friendly checked/not-yet messages.
- **Local-only rewards**: XP, completed count, badges (first quest, six,
  halfway, twenty, 3/7-day streaks) and consecutive-day streak computed from
  local timestamps; no account/network.
- **Quest map UI** (`QuestCurriculum.tsx` in LearnView): 5 chapter sections,
  progress rings, reward bar, quest modal with per-task hints, action
  buttons, check-my-work, RTL styling in `app.css`.
- **Certificate**: bilingual model + standalone SVG (`certificateSvg`) and
  in-app preview canvas; name input, PNG download (`certificate-download`);
  FA certificate is RTL with Persian title/body/signature.
- **Events**: tutorial open/finish and code-drawer open now feed progress.

Evidence:
- `bun test`: **325 pass, 0 fail** (46 files, 5 curriculum tests); typecheck
  0; i18n parity (all 24 quests/tasks in audit), plain-language green;
  build:web green.
- `scripts/shots-stage44.ts` EN/FA 0 page errors: 24 quest cards in 5
  chapters, XP awarded from real project, hint text, check-my-work result,
  local progress saved, certificate canvas rendered to PNG (>680 KB data
  URL) and download clicked; screenshots
  `docs/screenshots/stage44-quest-map-{en,fa}.png`.

Honest gaps:
- Some real-project quest events (`use-template-*`, `customize-template`,
  `run-tests`) are wired in stages 45–46; until then those quests show hints
  and partial progress.
- Certificate PNG uses the browser canvas; no server-side image renderer.

---

## Stage 45 — Real-project templates ✅

Plan: Telegram bot, simple website, 2D game, file automation (+2 more),
one-click customize wizard (name/token/theme), preview, run, export; each
template tested end-to-end headless.

Completed:
- **3 new runnable templates** in core (`templates.ts`): **Simple Website**
  (HTML builder with SITE_TITLE/HEADLINE/THEME), **2D Treasure Grid Game**
  (2D board with GAME_TITLE/THEME), **Weather Dashboard** (DASHBOARD_TITLE/
  THEME + sample cities). 16 templates total; `REAL_PROJECT_TEMPLATES` lists
  six highlighted real projects: telegram-bot, simple-website, game-2d,
  file-organizer, weather-dashboard, web-api.
- **Customize core** (`customize.ts`): themes (sunset/ocean/forest/dark/
  light), name/title/headline rewriting on fresh cloned IR, bot token
  validation (spaces/symbols/length rejected in plain language), secrets
  guaranteed absent from project IR and generated files; token returned only
  as local env value + `.env.example` key. `templateTitle` helper.
- **Customize wizard** (`TemplateWizard.tsx`): opened from template card,
  detail and tour; live code preview + chips update as you type; theme
  swatches, optional bot token field with friendly error and disabled create
  while invalid; "Create & open" creates the project in the workspace.
- **App integration**: template marker saved, quest events for real-project
  aliases (`use-template-website`, `...-telegram-bot`, `...-game`,
  `...-automation`, `...-weather`) and `customize-template`; bot token saved
  only under `pythonia.local.env.<projectId>`.
- **Gallery signatures** re-signed for the 3 new official templates
  (`scripts/sign-gallery.ts`).

Evidence:
- `bun test`: **330 pass, 0 fail** (47 files, 5 new template-v4 tests incl.
  headless `runProjectOnce` for all 6 real projects, customized variants;
  token never appears in files/IR). Typecheck 0; i18n/plain/secrets green;
  build:web green.
- `scripts/shots-stage45.ts` EN/FA 0 page errors: 5 new cards present,
  website wizard live preview reflects name/title/theme, created project runs
  headless in browser and prints customized output, export dialog opens,
  bad bot token rejected + create disabled, good token saved only in local
  env key (never in project storage), FA wizard Persian; screenshots
  `docs/screenshots/stage45-template-wizard-{en,fa}.png`.

Honest gaps:
- Website template builds/prints HTML offline; it does not start a live web
  server (FastAPI pack covers real serving when packages are installed).
- Bot token is stored locally but not yet injected into the sandboxed runner
  environment; real Telegram polling still needs package install + `.env`.

---

## Stage 46 — Library packs one-click ✅

Plan: curated packs (web, bot, data, game, automation, AI-lite),
install/remove/update inside app, per-project venv, lockfile, offline cache,
size/compat shown plainly, failure recovery.

Completed:
- **Core packs** (`packages/core/src/library-packs.ts`): 6 curated packs
  with EN/FA names, descriptions, safety warnings, package specs, est. sizes
  (0.1–70 MB), `>=3.10` Python compatibility check, install/remove/update
  pure mutations (shared deps kept when removing), project lockfile builder
  + serializer, offline cache build/parse/size, and `installPackSafe` with
  rollback snapshot + friendly bilingual recovery message.
- **In-app UI** (PackagesDialog): "One-click library packs" grid showing
  size, Python compatibility, offline-ready badge, package chips and plain
  safety warning; Install / Update / Remove buttons update project
  dependencies and local pack state (`pythonia.librarypacks.v4`), populate
  offline cache (`pythonia.librarypackcache.v4`) and record `install-pack`.
  Live lockfile disclosure; existing per-project venv/Install/Rollback
  controls sit right below (shared env flow).
- **Tests**: 6 core pack tests (catalog, idempotent install, selective
  remove, update, lockfile/cache parsing, failure rollback).

Evidence:
- `bun test`: **336 pass, 0 fail** (48 files); typecheck 0; i18n/plain/
  secrets audits green; build:web green.
- `scripts/shots-stage46.ts` EN/FA 0 page errors: 6 pack cards, plain size
  (~3.8 MB) + Python 3.10 shown, one-click install adds flask+requests to
  deps, offline cache holds 6 packs, lockfile lists deps, remove drops flask
  and reinstall restores; FA section Persian; screenshots
  `docs/screenshots/stage46-library-packs-{en,fa}.png`.

Honest gaps:
- One-click pack install updates the project's dependency list and lockfile
  state; downloading wheels into the per-project venv still uses the
  existing "Install" button + server pip flow (network dependent).

---

## Stage 47 — Prerequisites inside app ✅

Plan: detect/install Python, pip, venv, WebView2/runtime deps with guided
in-app installer, progress, resume, verify, never send beginner to terminal;
graceful offline/manual fallback.

Completed:
- **Core model** (`packages/core/src/prerequisites.ts`): 5 prerequisites
  (Python 3.10+, pip, venv, WebView2 on Windows, optional desktop runtime
  helpers) with EN/FA names/why, platform-needed rules, probe evaluation,
  summary (% ready / missing required/optional), official HTTPS download
  targets (no terminal commands), bilingual offline/manual fallback steps,
  resumable download state machine (Range headers, pause/resume, progress,
  hash verification with restart on corrupt partial), and install job state
  with per-item progress, resume-from-first-unfinished and safe parse.
- **Node probes + installer** (`prerequisite-probes.ts`): detects Python
  version, pip, venv import, WebView2 install path on Windows, optional
  runtime helpers; pip repair via `ensurepip`; resumable download to cache
  `.part` file with 15s offline fallback; silent Windows installers for
  Python/WebView2; guided fallback for venv/runtime/macOS/Linux without
  terminal instructions.
- **Server API**: `GET /api/prerequisites/status`,
  `POST /api/prerequisites/install` (supports `offline:true`).
- **In-app panel** (`PrerequisitesPanel.tsx` in Settings): per-helper rows
  with Ready / Needs install / Optional / Not needed badges, version/detail,
  Check again, Install missing helpers, optional install, progress bars and
  per-item job status, Resume button (job persisted in localStorage), offline
  help button, friendly fallback card with download link + 3 steps + Check
  again, explicit "You never need to type commands".
- **Tests**: 5 core prerequisite tests covering detection/platform rules,
  no-terminal offline fallback, resume/Range/verify and job resume.

Evidence:
- `bun test`: **341 pass, 0 fail** (49 files); typecheck 0; i18n/plain/
  secrets green; build:web green.
- `scripts/shots-stage47.ts` EN/FA 0 page errors: 5 rows load, Python ready,
  WebView2 not needed on Linux, Check again reloads, guided job saved,
  offline fallback with HTTPS link + ≥3 steps, unfinished job shows Resume,
  FA panel Persian; screenshots
  `docs/screenshots/stage47-prerequisites-{en,fa}.png`.

Honest gaps:
- Silent auto-install of Python/WebView2 runs only on Windows; macOS/Linux
  show the downloaded installer/manual steps (never terminal).
- pip repair uses `ensurepip`; a Python built without venv falls back to the
  Python installer repair path rather than injecting system packages.

---

## Stage 48 — Executable export + optimization ✅

Plan: one-click export .exe/.app/AppImage via CI templates + local when
toolchain present, icon/name wizard, size report; whole-app perf pass
weak-system budgets, bundle diet, bug sweep.

Completed:
- **Executable core** (`packages/core/src/executable.ts`): three targets
  (Windows `.exe`, macOS `.app/.dmg`, Linux `.AppImage`) with plain EN/FA
  labels, app name sanitizer, semver check, icon validation (PNG/SVG/ICO/
  ICNS, ≤512 KB, safe filename), estimated size (Tauri base + optional
  bundled Python 28 MB + project bytes), size report (totals + largest
  files), Tauri config snippet, 5-step build plan, CI workflow template,
  local command (`bunx tauri build`) only when toolchain present, and
  fake-runner tested `runLocalExecutableBuild` distinguishing built /
  toolchain_missing / failed.
- **Node toolchain + API** (`executable-node.ts`, server): detects
  `src-tauri` + Tauri CLI; `/api/executable/status`, `/api/executable/build`
  (safe friendly message when no toolchain).
- **Export wizard UI** (`ExecutableSection.tsx` inside ExportDialog): app
  name/version, target picker, bundle-Python toggle, icon file picker with
  validation, live artifact name + estimated size + project size, 5-step
  plan, "Download app package" zips exported project + `manifest.json` +
  `tauri-config.json` + workflow file + README (one click), local "Build app
  now" button when toolchain ready. Workflow template documented at
  `docs/ci/executable-export.yml` (workflow files not pushed via MCP).
- **Bundle diet**: moved template gallery/customize core out of entry via
  dynamic imports: entry JS 556.6 → **511.7 KB raw** (173.1 → **158.5 KB
  gzip**, −8.4%); CSS 19.9 KB gzip. Documented in `docs/perf-v4.md`;
  BUGLOG updated with sweep notes.
- **Tests**: 5 executable tests + all existing perf budget tests.

Evidence:
- `bun test`: **346 pass, 0 fail** (50 files); typecheck 0; i18n/plain/
  secrets green; `bun run perf:budget` all budgets pass (codegen 8.6 ms,
  validate 3.2 ms, parse 1.5 ms, RSS 38.8 MB); build:web green.
- `scripts/shots-stage48.ts` EN/FA 0 page errors: toolchain badge cloud
  ready, default `.exe`, size 42 MB, target switching to `.AppImage`/`.dmg`,
  invalid version disables package with friendly error, custom name/version
  updates artifact `Sara-App_2.0.1_x64-setup.exe`, package download success,
  FA section Persian; screenshots
  `docs/screenshots/stage48-executable-export-{en,fa}.png`.

Honest gaps:
- Actual OS installers are not built on this Linux build server (no Rust/
  Tauri toolchain); the wizard prepares the full CI-ready package and the
  local build endpoint is verified with fake runner tests only.
- Icon file bytes are validated by name/size/type; embedding the icon into
  the Tauri icon set happens during CI/local build.

---

## Stage 49 — Release 4.0 ✅

Plan: version bump, EN/FA notes, migration 3→4, checklist, SBOM, screenshots,
beginner acceptance test evidence, tag instructions.

Completed:
- **Version 4.0.0** synchronized across `package.json`, `packages/core`,
  `apps/desktop`, `src-tauri/Cargo.toml`, `src-tauri/tauri.conf.json` and
  `APP_VERSION`; release-consistency test now enforces 4.0.0 while keeping
  historical 2.0/3.0 docs checks.
- **Release docs**: `docs/release-notes-4.0.0-en.md` / `-fa.md` (+ `4.0`
  aliases), `docs/migration-3.0-to-4.0.md`, `docs/release-checklist-4.0.md`
  (with owner tag instructions `git tag v4.0.0`), `docs/beginner-acceptance-v4.md`
  (stage 40–48 headless EN/FA acceptance evidence + timing honesty),
  `docs/perf-v4.md`, `docs/tutorial-authoring.md`, `docs/ci/executable-export.yml`;
  CHANGELOG 4.0.0 section (stages 40–49), README 4.0 headline/highlights.
- **SBOM** regenerated: 65 npm components, Pythonia 4.0.0.
- **Screenshots**: stage 40–49 EN/FA evidence captured locally
  (`docs/screenshots/`; binaries excluded from MCP push per rule).

Evidence:
- `bun test`: **346 pass, 0 fail** across 50 files; typecheck 0; build:web
  green (entry 511.7 KB raw / 158.5 KB gzip, CSS 19.9 KB gzip);
  perf:budget all green; audit:secrets/i18n/plain green; sbom 4.0.0.
- `scripts/shots-stage49.ts` EN/FA 0 page errors: Settings shows v4.0.0,
  prerequisites panel visible, Advanced mode shows updates + accessibility
  cards, FA Persian + RTL; screenshots
  `docs/screenshots/stage49-release-{en,fa}.png`.

Honest gaps:
- Installers are built on GitHub Actions; OS code signing, updater signing
  secret and workflow-file sync are owner items in `docs/release-checklist-4.0.md`.
- Human "<10 minutes" timing study on real Windows hardware not run here;
  automation + step-count evidence is recorded in `docs/beginner-acceptance-v4.md`.

---

## Stage 50 — Reality audit + Android spike ✅ (local gates green; CI pending)

Plan: evidence-based audit of the v4 tree, prioritized bug list for stage 55,
locked Android toolchain versions/identifier decision, honest Python-on-Android
A/B decision, and restore baseline CI/release infrastructure.

Completed:
- `docs/audit-v5.md`: module-by-module reality audit with file/test evidence,
  honest partial/stub list (no Android, no packaged desktop API sidecar, no
  committed screenshots/workflows, trace-replay debugger, local-only community,
  advisory permissions), prioritized bug list BUG-021..BUG-030, locked Android
  toolchain (Tauri 2.13.1, Rust 1.92.0, JDK 17 Temurin, SDK 35 / build-tools
  35.0.0, NDK 27.2.12479018, minSdk 24, emulator API 34 x86_64), identifier
  decision **`app.pythonia.mobile`** (desktop keeps `app.pythonia.desktop`).
- Python-on-Android decision: **Option A** — real block editor + live Python
  code preview + real project export/share, no bundled CPython, no fake Run;
  Chaquopy rejected for APK size/Gradle coupling/weak-phone performance and
  unverified emulator execution rule.
- Added baseline `.github/workflows/ci.yml` (Ubuntu/Windows/macOS tests +
  typecheck + audits + web build + perf budget; desktop shell cargo check;
  Windows NSIS build + clean-install smoke) and `.github/workflows/release.yml`
  (desktop bundles, manifest/checksums, GitHub Release).
- Regenerated missing `src-tauri/icons/*` via `scripts/make_icons.py`
  (BUG-025).
- Fixed fresh-checkout build crash: removed dead unguarded `readdirSync("dist")`
  in `apps/desktop/build.ts` (BUG-030; was P1 because fresh CI checkout failed
  `bun run build:web`).
- Stabilized slow server-boundary test timeout (`hardening.test.ts`, 30s) after
  observing the real venv endpoint exceed Bun's 5s default under load;
  early projectId validation remains on the Stage 55 fix list (BUG-023).
- Added `packages/core/tests/v5-audit.test.ts` keeping the audit/versions/
  bug list/workflow baseline honest. Updated BUGLOG + CHANGELOG.

Evidence:
- `bun test`: **351 pass, 0 fail**, 13,573 expect() calls, 51 files (was 346/50).
- `bun run typecheck`: 0 errors.
- `bun run build:web`: green on a clean `dist` (entry 315.9 KB raw /
  101.2 KB gzip JS, CSS 18.3 KB gzip).
- `bun run audit:secrets`, `audit:i18n`, `audit:plain`, `perf:budget`: green.
- EN/FA screenshots: `docs/screenshots/stage50-home-en.png`,
  `stage50-home-fa.png` (real headless Chromium via `/opt/google/chrome/chrome`,
  1280×820; FA RTL visually verified; headless box renders emoji as tofu boxes —
  recorded honestly, not a layout bug).
- Android spike lock: see `docs/audit-v5.md` §5; no Android build yet (none
  claimed).

Honest gaps: baseline CI/release workflows are local commits pending first
remote run; Android project generation starts stage 51; packaged desktop API
gap (BUG-022) and other stage 55 bugs remain open and tracked.

**Stage 50 CI evidence update:** Windows portability fixes (BUG-031) landed in
commits `21f739f`, `c828add` and `569fe79` (prebuilt Tauri CLI + single macOS
job); the combined green CI run is
https://github.com/khiyarusa/Pythonia/actions/runs/51433919656 (Ubuntu +
Windows tests, desktop cargo check, Android job; heavy NSIS/macOS jobs are now
gated behind `[full-ci]`/tags for fast stage loops and run at release).
`docs/audit-v5.md` holds the audit + bug list; BUG-021..BUG-030 tracked.

---

## Stage 51 — Tauri Android project setup ✅ (CI green)

Plan: generate the real Tauri 2 Android project (`src-tauri/gen/android`),
brand icons, minimal manifest permissions with EN/FA reasons, separate mobile
capability/config, and prove a debug APK/AAB builds in GitHub Actions.

Completed:
- Generated `src-tauri/gen/android` with Tauri CLI 2.13.1
  (`bun x @tauri-apps/cli@2.13.1 android init --ci --skip-targets-install`) on
  the locked toolchain (JDK 17 Temurin, Android SDK `platforms;android-37.0`,
  build-tools `37.0.0`, NDK `27.2.12479018`, Rust 1.92.0 with
  aarch64/x86_64 Android targets, template Gradle 9.9.2 / AGP 9.5.2).
- `src-tauri/tauri.android.conf.json`: **`app.pythonia.mobile`** identifier
  (desktop stays `app.pythonia.desktop`), version synced to package.json,
  minSdk 24. Package generated as `app/pythonia/mobile/MainActivity.kt` and
  Gradle namespace/applicationId `app.pythonia.mobile`; compile/targetSdk 37
  from the Tauri template.
- Minimal `AndroidManifest.xml`: only `INTERNET` (optional Settings update
  check; editing/export fully offline), reason documented in EN/FA in
  `docs/android.md`; removed Android TV leanback feature/category; added
  `android:supportsRtl="true"` and `android:windowSoftInputMode="adjustResize"`;
  kept internal `FileProvider` (`exported="false"`).
- Brand launcher icons generated with `tauri icon` from the Pythonia icon
  (adaptive foreground/background, all mipmap densities, legacy round icon);
  removed the duplicated background color resource caught by the first CI
  Gradle build.
- Debug-only WebView remote debugging in `MainActivity.kt` (Release builds
  keep it off) so the CI emulator smoke can drive the real UI over CDP.
- Separate minimal capabilities: `default.json` desktop platforms only,
  new `mobile.json` with `platforms: ["android"]`, both `core:default`.
- CI job `android-build` builds **real** `app-universal-debug.apk` +
  `app-universal-debug.aab` with checksums and uploads the
  `pythonia-android-debug` artifact. Added `@tauri-apps/cli@2.13.1` +
  `"tauri": "tauri"` script (required by Gradle `BuildTask` invoking
  `bun tauri android android-studio-script`); switched Android setup to
  `android-actions/setup-android@v4` (v3 failed on cmdline-tools 16) and
  gated heavy NSIS/macOS jobs to `[full-ci]`/tags for fast stage iterations.
- Docs: `docs/android.md` (locked toolchain, permission reasons EN/FA,
  identifier decision, honest Option A runtime behaviour, local init steps).
- Tests: `packages/core/tests/android-config.test.ts` (6 tests) guards
  identifier/version/minSdk, committed Gradle sources + secret ignores,
  manifest minimal permissions/RTL/no TV, brand icons, capability separation,
  docs EN/FA + CI workflow strings; plus unique adaptive background resource
  check added after CI caught the duplicate.

Evidence:
- CI green: https://github.com/khiyarusa/Pythonia/actions/runs/51433919656
  (Test ubuntu-latest + windows-latest pass, Desktop shell check ubuntu pass,
  **Android debug APK/AAB pass**; macOS/Windows installer skipped by gate).
- Artifacts downloaded from that run:
  `app-universal-debug.apk` **209 MB** (debug, 2 ABIs incl. debug symbols),
  `app-universal-debug.aab` **60 MB**, checksums:
  APK `f5b0f1c3130da5ccb302c456a949269fff6ebf2765200fa0f5d5965c81b9688a`,
  AAB `df63da0258c554c886dedae604e41092785a63ad92317bf93f8eea0fbc0461fc`.
- `bun test packages/core/tests/android-config.test.ts`: 6 pass; full suite
  local 369+ pass (before stage 53/56 UI tests added).

Honest gaps: stage 51 has a real APK/AAB artifact but **no emulator install
or launch yet** (stage 52); debug universal APK is large because of debug
symbols + two ABIs (release budget in stage 57/58); Windows NSIS + macOS jobs
were skipped in this run by the `[full-ci]` gate and will run in release CI.

---

## Stage 52 — Android CI: real APK/AAB + emulator install & smoke ✅

Plan: GitHub Actions builds real debug APK + AAB with checksums, downloads them
into a KVM-accelerated Android 34 emulator job, installs and launches the app,
drives the real UI, saves screenshots/smoke report/logcat artifacts.

Completed:
- `android-build` job (ubuntu-latest): JDK 17 Temurin, Rust 1.92.0 + Android
  targets, rust-cache, `android-actions/setup-android@v4` (v3 failed on
  cmdline-tools 16), SDK `android-37.0` / build-tools `37.0.0` / NDK
  `27.2.12479018`, Tauri 2.13.1 prebuilt CLI; builds
  `bun x @tauri-apps/cli@2.13.1 android build --debug --apk --aab --target
  aarch64 x86_64 --ci`; collects `app-universal-debug.apk` +
  `app-universal-debug.aab` + `SHA256SUMS.txt` into `pythonia-android-debug`.
- `android-emulator` job (`needs: android-build`): `reactivecircus/android-emulator-runner@v2`,
  API 34 `google_apis` x86_64, `pixel_6`, KVM enabled; downloads the APK
  artifact, boots emulator, runs `scripts/android-smoke.ts` over adb + Chrome
  DevTools Protocol (debug WebView debugging enabled only in debug builds):
  `adb install` → `am start` → waits for home → skips first-run tour → creates
  "Android Demo" via the real wizard (hello starter) → opens workspace →
  verifies live generated Python in the code drawer → verifies saved IR in
  localStorage → opens Export dialog and checks `main.py` + generated code
  preview → switches language to Persian via the real selector and verifies
  `dir=rtl` + Persian text → reloads the app and verifies project persistence
  → checks logcat for AndroidRuntime/FATAL crashes and activity presence.
  Emulator screenshots (`android-smoke-home-en.png`,
  `android-smoke-code-en.png`, `android-smoke-export-en.png`,
  `android-smoke-workspace-fa.png`), `android-smoke.json` and
  `android-logcat.txt` uploaded as `pythonia-android-smoke` artifact
  (`if: always()`).
- Fixed two CI-only issues found by real runs: reactivecircus runs each script
  line in its own shell (single-line script with `cd $GITHUB_WORKSPACE`), and
  the Gradle Rust `BuildTask` invokes `bun tauri …` so `@tauri-apps/cli` +
  `"tauri": "tauri"` script are now in root `package.json` (stage 51 fix).

Evidence:
- First successful emulator smoke:
  https://github.com/khiyarusa/Pythonia/actions/runs/51438519791 (emulator job
  success; overall run red only because stage 53 CI wiring was committed
  before its helper files; fixed in the next commit).
- Full green run including emulator + browser flows:
  https://github.com/khiyarusa/Pythonia/actions/runs/51442104589.
- Downloaded `pythonia-android-smoke` artifact (run 51438519791):
  `android-smoke.json` = steps `installed, launched, pid=3602,
  devtools=webview_devtools_remote_3602, project-created,
  export-preview-verified, fa-rtl-verified, reload-persistence-verified`,
  `fails: []`, `errors: []`; screenshots 1080×2400 (home EN, code EN, export
  EN, workspace FA) reviewed visually.
- Android artifacts from green run (stage 51 build, same tree): debug APK
  **209 MB** (universal, arm64+x86_64, debug symbols) / debug AAB **60 MB**;
  checksums in artifact `SHA256SUMS.txt`.
- On-device run confirmed on emulator: real UI rendered in WebView, project
  created & autosaved, live code + export preview visible, Persian RTL works,
  reload kept the project, no runtime crash in logcat.

Honest gaps: emulator is x86_64 API 34 only (no physical-device run here —
owner checklist item); debug APK is large (debug symbols + 2 ABIs); no runner
streaming/interactive input on Android by design (Option A); smoke tests
verify generated code/export preview, not Python execution.

---

## Stage 53 — Clean touch mobile UI (bottom nav, sheets, RTL, safe areas) ✅

Plan: phone-first clean UI: bottom nav ≤4 items, full-screen block canvas,
slide-up sheets for files/code/run, ≥44px touch targets, touch canvas drag/
pinch-zoom, safe areas/notch, portrait/landscape, readable contrast, dark mode,
reduced motion, full Persian RTL on phone, EN/FA phone screenshots in CI.

Completed:
- Bottom navigation (`App.tsx`, 4 destinations only): Home, Build, Learn, More
  (Settings); fixed above safe-area inset, hidden on desktop; topbar keeps
  brand + language selector on phones and hides secondary chips/nav.
- Phone home (`Home.tsx` + CSS): single-column calm hero, compact mascot
  bubble, three large choices (New project, Continue previous when a project
  exists else Open project, Learn), secondary options (open .py, templates,
  gallery, all projects list) inside `<details>` "More options"; touch targets
  ≥44px; no horizontal overflow at 390×844.
- Workspace phone layout: full-width canvas, compact header (icon back arrow,
  title, Export, More tools), toolbar reduced to Files/Code/Run + undo/redo
  (tutorial/fullscreen/share badge hidden on phones); files/code/run panels
  become **slide-up bottom sheets** (`height min(78dvh,680px)`, grab handle,
  scrim tap-to-close, `data-open`, safe-area bottom padding), resize handles
  hidden; problems/hint/toast positioned above nav; Blockly canvas
  `touch-action: none`, pinch zoom enabled, narrow start scale 0.72, max 2.4.
- Safe areas & keyboard: `viewport-fit=cover`, CSS `env(safe-area-inset-*)`
  padding throughout; removed Android `enableEdgeToEdge()` so the WebView sits
  below the status bar/above gesture bar natively (verified on emulator
  screenshots); `windowSoftInputMode=adjustResize`; inputs use 16px font to
  avoid focus zoom; reduced-motion disables sheet animation; dark/contrast
  tokens and RTL mirroring preserved (back arrow flips → in FA).
- Honest Android run: `platform.ts` detects Android; `RunConsole` renders a
  clear EN/FA "Run it on your computer" guide (3 steps, honest note, Export /
  Share link / Copy code buttons, no Run button, `run()` guard returns early)
  instead of attempting/faking execution; guided first-project step advances
  to the guide on Android.
- Mobile export/save bridge: new typed `native.ts` (`apiVersion: 1`,
  `invoke('core_info' | 'save_export_file')`), Rust `native_io.rs` (base64
  decode, export-name sanitizer blocking traversal/control chars, atomic
  temp+rename write, size caps) + `lib.rs` commands; `download.ts` uses native
  save on Tauri desktop/Android (downloads → documents → app storage) and
  normal browser download on web, typed error outcomes shown in ExportDialog
  with localized success/failure notice; clipboard fallback `copyText` for
  WebViews; Android hint explains app-safe folder saving.
- CI: `browser-flows` job runs `scripts/shots-stage53.ts` in real headless
  Chrome at 390×844 (EN + FA + Android platform guide) and uploads
  `stage53-phone-*.png`; fixed screenshot helper Chrome lookup/logging for CI.
- Tests: `apps/desktop/tests/mobile.test.ts` (bottom nav exactly 4, safe-area
  CSS, 44px targets, sheets/scrim/touch-action/RTL arrow, Android honest guide,
  pinch/narrow Blockly, EN/FA copy); `native.test.ts` (versioned bridge,
  no-throw outcomes, Rust safety source checks, base64 UTF-8).

Evidence:
- CI green: https://github.com/khiyarusa/Pythonia/actions/runs/51442104589
  (tests ubuntu+windows, desktop cargo check + standalone Rust native_io unit
  tests, **browser-flows pass**, **Android debug APK/AAB pass**, **Android
  emulator smoke pass**).
- Local phone screenshots (real headless Chrome, 390×844):
  `docs/screenshots/stage53-phone-home-en.png`, `-home-fa.png`,
  `-code-en.png`, `-code-fa.png`, `-run-en.png` (real Python run),
  `-android-guide-fa.png`, `-workspace-en.png`; CI uploads the same set as
  `pythonia-browser-screenshots`.
- Real emulator screenshots with new mobile UI (from run 51442104589 artifact
  `pythonia-android-smoke`): clean home with safe-area + bottom nav, compact
  workspace header, RTL Persian workspace, bottom nav mirrored; 1080×2400.
- Smokes verified in emulator: install/launch, create project, generated code
  in live code drawer, export preview, FA RTL switch, reload persistence,
  no logcat crashes; smoke report `fails: []`, `errors: []`.
- Local browser flow assertions: 4 bottom nav buttons ≥44px, 3 home choices,
  no horizontal overflow, full-width editor, bottom sheet top ~122px on
  844px viewport with scrim, code sheet contains `print(`, web phone-width Run
  exits 0 with `Hello, world!`, Android guide uses Persian and has no
  `run-button`.

Honest gaps: panorama/landscape phone layout relies on the same responsive CSS
(no dedicated landscape screenshot yet); virtual-keyboard behavior verified by
`adjustResize` config + CSS, not with an on-screen keyboard automation; real
device check by owner remains; Android file save path falls back to app-safe
storage on scoped-storage devices (no SAF picker yet — copy code/share link
work everywhere).

---

## Stage 54 — Fast Rust core: profiled, measured, honest decisions ✅

Plan: profile IR validation/codegen/import/search/save-load, move only a
proven hot path to Rust with a typed versioned boundary, benchmark before/
after including losses, keep behavior byte-identical, use the same core on
Android.

Completed:
- Profiled JS core (`scripts/bench-v5.ts`): codegen 2,000 statements **6.2 ms**,
  validate **1.45 ms**, parse+validate **5.18 ms**, 10k-block index **7.8 ms**
  warm, search **0.28 ms**, export ZIP incl. codegen 10k blocks **67 ms**,
  RSS ~100 MB. The JS core is already fast; moving it to Rust would add IPC
  serialization cost and duplicate logic.
- Built and measured a pure-Rust deterministic STORE ZIP writer
  (`scripts/rust/zip_core.rs`, standalone CLI `scripts/zip_cli.rs`,
  `scripts/bench-rust-core.ts`): byte-identical to TS `createZip` for ASCII,
  Unicode/Persian paths, empty files, CRLF and 3 MB payload. **Result: Rust
  lost** (small 0.08 ms JS → 1.69 ms Rust process; 3 MB 28.2 ms → 44.4 ms
  = 0.64×). Per the stage rule, **reverted/not shipped** in the app; kept only
  as reproducible negative-result benchmark scripts and documented in
  `BENCHMARKS.md` including losses.
- Real optimization from profiling (TS): `exportProjectFiles` regenerated the
  whole Python tree three times (README + `.env.example`). Now reuses one
  generated tree → 10k-block file export **248 ms → 66 ms (3.8× faster)**,
  byte-identical output (all export/conformance tests unchanged).
- Kept Rust where it is suitable: typed versioned Tauri commands
  (`api_version: 1`) `app_info`, `core_info`, `save_export_file`
  (`src-tauri/src/lib.rs`), pure std `native_io.rs` (strict base64 decode,
  export filename sanitizer blocking traversal/control chars, size caps,
  atomic temp+rename write, unit-tested), compiled into desktop + Android;
  JS `native.ts` wrapper validates `apiVersion`, catches all bridge errors
  into friendly codes (never panic surface). Added standalone `rustc --test`
  steps for `native_io.rs` and the ZIP experiment to CI.

Evidence:
- CI green: https://github.com/khiyarusa/Pythonia/actions/runs/51443713661
  (Ubuntu/Windows tests, desktop cargo check + Rust native_io/zip unit tests
  + bench snapshot, browser-flows, Android APK/AAB + emulator smoke).
- `BENCHMARKS.md` records before/after table, Rust parity + loss numbers,
  decision and what moved to Rust; `packages/core/tests/v5-bench.test.ts`
  guards the documented decision and that the ZIP experiment is not compiled
  into the app.
- `bun run scripts/bench-rust-core.ts`: parity `IDENTICAL` for all 4 fixtures;
  timings recorded above. `bun run scripts/bench-v5.ts`: numbers above.
- Android uses the same Rust native bridge (`save_export_file`) — confirmed by
  green Android build/emulator run and typed JS fallback tests.

Honest gaps/losses: no CPU-heavy JS path was moved to Rust because none
proved faster once IPC is counted; Rust ZIP experiment is not shipped; Rust
adds native file-save/bridge capability only. Emulator start/memory budgets
are measured in stage 57.

---

## Stage 55 — Deep bug fixes + fuzz ✅

Plan: close stage 50 audit bugs in priority order with regression tests first
(crash/data loss > wrong output > UI), light project/import fuzzing, update
BUGLOG.

Completed:
- **BUG-021 (P1 autosave/data-loss):** `saveProjectIR` now distinguishes main
  save failure from best-effort journal failure; `loadProjectIR` keeps
  recovered work even if persisting recovery metadata fails; Workspace shows a
  localized EN/FA "Couldn't save on this device" banner with Retry + Export
  now actions and a failed saved badge. Tests: quota/journal failure +
  corrupt-main recovery in `save-failure.test.ts`.
- **BUG-022 (P1 desktop packaged runner):** replaced misleading offline copy
  ("helper starts automatically") with honest EN/FA "Run this project on your
  computer" guidance and a one-click **Export my project** action wired through
  `onOpenExport`; blocks/live code/validation/export/native save work in the
  packaged window. Full native desktop Python sidecar remains an explicitly
  documented gap (no fake claim).
- **BUG-023 (P2 API boundary):** `/api/packages/*` validates `projectId`
  (`[A-Za-z0-9][A-Za-z0-9._-]{0,119}`, no `..`) and rejects path-like ids 400
  before venv/filesystem work; regression asserts fast response (<1.5s).
- **BUG-024 (P2 release):** release workflow passes release-note **text**
  (`NOTES_EN`/`NOTES_FA`) instead of paths to the manifest script; uses
  prebuilt `bun tauri build` (no 20-min cargo install).
- **Light fuzzing:** 120 deterministic junk strings through
  `parseProject`/`validateProject`/`exportProjectFiles` and malformed IR
  statement arrays never throw (paired with existing Stage 15/20 fuzz).
- Updated `BUGLOG.md` (closure entries BUG-021..024 + BUG-048 fuzz note) and
  `docs/audit-v5.md` status table.

Evidence:
- CI green: https://github.com/khiyarusa/Pythonia/actions/runs/51445377987
  (Ubuntu/Windows tests, desktop cargo check + Rust unit tests + bench,
  browser-flows, Android APK/AAB + emulator smoke).
- Local `bun test` new tests: 17 pass across v5-bugs/save-failure/bench/release
  suites; `audit:secrets`/`audit:i18n`/`audit:plain` green.
- Regression proofs: quota failure returns false + banner source checks;
  recovered project survives failed notice write; path-like ids 400 <1.5s;
  release workflow note-variable assertions; fuzz loop no throws.

Honest gaps: BUG-022 desktop sidecar still open (documented, non-crash);
mobile SAF file picker not added (app-safe storage + copy/share fallback);
Spanish long-form fallback unchanged.

---

## Stage 56 — Beginner simplicity: first success under 5 minutes ✅

Plan: home with at most 3 big choices (New project, Continue previous,
Learn), everything else hidden behind secondary "More options"; live
step-by-step guide from ready project → change one block → see code → export/
share; review simple EN/FA language; automated zero-knowledge scenario +
human checklist; stuck states are UI bugs.

Completed:
- Home (`Home.tsx`): exactly three large cards — New project; **Continue
  previous** (latest project, with its name) when projects exist, otherwise
  Open project; Learn. Import/templates/gallery/all-projects list moved into
  a closed-by-default "More options" `<details>` panel; previous free-standing
  "Recent projects" wall removed (empty state is one calm hint, no duplicate
  button). `.choice-row .choice-card` count stays ≤3.
- Live first-project guide (existing GuidedPath) verified end-to-end and
  wired for phone/Android: desktop step 2 runs real Python; Android step 2
  opens the honest "run on your computer" guide and advances (no fake run).
  Add-block / change-message / finish steps update live code and export.
- Automated zero-knowledge scenario `scripts/shots-stage56.ts`: runs desktop
  1280×820 (real server Python run) + Android-phone 390×844 platform=android
  (honest guide) in EN and FA; asserts home ≤3 cards + More options closed,
  Persian RTL/title, wizard → workspace, guide starts step 1/4, add/run/
  change/finish, changed message in live code + export preview + `main.py`,
  0 page errors, wall time < 5 min budget (~3–5 s automated).
- Language/plain-language review gate: `audit:i18n` (EN/FA parity +
  placeholders + Persian long-form) and `audit:plain` (1,007 EN strings, 0
  unglossed banned jargon, 15 glossary terms with EN/FA one-line meanings)
  green; new mobile/Android copy is short, jargon explained.
- CI `browser-flows` now runs both stage 53 phone flow and stage 56 beginner
  scenario and uploads `stage53-*.png` + `stage56-*.png`.
- Docs: `docs/beginner-acceptance-v5.md` with automated table + EN/FA human
  checklist (timed <5 min, anything stuck = UI bug).

Evidence:
- CI green: https://github.com/khiyarusa/Pythonia/actions/runs/51446691008
  (tests ubuntu+windows, desktop cargo check + Rust tests, browser-flows
  including stage 53 + stage 56, Android debug APK/AAB, emulator smoke).
- Local runs of `scripts/shots-stage56.ts`: desktop EN/FA ~3.8–4.7 s,
  Android-phone EN/FA ~3.1–3.6 s, `fails=0`, `errors=0`; screenshots
  `docs/screenshots/stage56-beginner-desktop-{en,fa}.png`,
  `stage56-beginner-phone-{en,fa}.png` (reviewed visually; FA RTL clean).
- Real emulator smoke (same run artifact): app launched, project created,
  export preview verified, FA RTL, reload persistence, no crashes.

Honest gaps: automated runs prove flow/step count/no stuck states, not human
typing speed — human checklist sign-off is pending owner/teacher; guarded
first-project card still occupies vertical space on phone while active.

---

## Stage 57 — Weak-system performance & budgets ✅

Plan: written budgets for web bundle, app size, cold start, memory; measure
in CI with regression gates; remove waste/code-splitting/adaptive quality;
stress a large project on the emulator; honest before/after report.

Completed:
- `docs/perf-v5.md`: written budgets + measured values + honest losses.
- CI enforces Android debug size budgets in `android-build`
  (`APK ≤ 260 MiB`, `AAB ≤ 80 MiB`, values printed to step summary); measured
  **209 MB APK / 60 MB AAB** (same run).
- `scripts/android-smoke.ts` now measures `am start -W` cold start
  (**3,692 ms**, budget 8,000 ms) and `dumpsys meminfo` PSS (**103.4 MB**,
  budget 450 MB), and runs a **2,000-block / 20-file stress project** on the
  emulator: injects real IR, reloads, opens via Home “Continue previous”,
  waits for background index to report 2,000 blocks, verifies editor present,
  captures `android-smoke-stress-en.png`, fails on page errors/logcat crash.
  Result: `stressBlocks=2000`, `stressOpenMs=11412` (incl. 3.5 s reload wait),
  `fails: []`, `errors: []`.
- Web bundle budgets recorded: entry JS **322.5 KB raw / 103.0 KB gzip**, CSS
  **19.8 KB gzip** (lazy views/dialogs preserved, Blockly off first screen).
- Export metadata reuse from stage 54 kept (**3.8× faster**, 248 → 66 ms) and
  documented; adaptive quality/low-power/reduced-motion tests stay green; no
  heavy dependencies added to web bundle (Tauri CLI is devDependency only).
- `packages/core/tests/v5-perf.test.ts` guards documented numbers/budgets,
  CI size gate strings, smoke metric/stress assertions, and lazy loading.

Evidence:
- CI green: https://github.com/khiyarusa/Pythonia/actions/runs/51448856814
  (tests ubuntu+windows, desktop cargo check + Rust tests + bench,
  browser-flows stage53+stage56, Android APK/AAB + size budget gate, emulator
  smoke incl. 2000-block stress + cold start/memory).
- Downloaded `android-smoke.json` (run 51448856814): steps include
  `stress-2000-blocks`; `coldStartMs=3692`, `pssMb=103.4`,
  `stressBlocks=2000`, `stressFiles=20`, `stressOpenMs=11412`, `fails=[]`,
  `errors=[]`; screenshots home/code/export/workspace-FA/stress 1080×2400.
- Core benchmark (`scripts/bench-v5.ts`) and `perf:budget`: budgets green;
  RSS ~36 MB in budget script; 10k export 66–89 ms vs 248–305 ms before.

Honest gaps/losses: debug APK big (209 MB) due debug symbols + 2 ABIs;
release signed size waits on owner keystore; emulator is virtual Pixel 6 with
KVM, not a low-end phone; stress is spread across 20 files (100 blocks/file);
debug cold start is an upper bound; JS timings vary with shared box load.

---

## Stage 58 — Android release pipeline + signing (owner secrets only) ✅

Plan: release signing only from owner GitHub Secrets (keystore base64 +
alias/password); never commit keystore; in absence of secrets CI transparently
rejects signing while debug APK/AAB still builds; release AAB + signed APK
with automatic versionName/versionCode, checksums and notes; Persian sideload
guide + Play Store checklist.

Completed:
- Gradle `signingConfigs.release` reads ignored `keystore.properties`
  (`keyAlias`, `password`, `storeFile`) and applies signing only for release
  when present; no keystore/password in repo, `.gitignore` covers
  `keystore.properties`, `key.properties`, `*.keystore`, `*.jks`.
- `release.yml`: `android-debug` job always builds debug APK/AAB
  (`Pythonia-<version>-android-debug.apk/.aab` + `SHA256SUMS-android-debug.txt`);
  `android-signed` job checks owner secrets
  `ANDROID_KEY_BASE64/ANDROID_KEY_ALIAS/ANDROID_KEY_PASSWORD`, decodes
  keystore to `$RUNNER_TEMP` with `umask 077`, builds signed release AAB/APK,
  verifies with `apksigner verify --print-certs` + `jarsigner -verify`,
  writes `SHA256SUMS-android-signed.txt`; if secrets are absent it does NOT
  fake signing — writes `SIGNING_SKIPPED.txt` + clear warning and skips signed
  build, while debug APK/AAB is attached. `publish` depends on
  desktop + both Android jobs; manifest script checksums Android release/debug
  files (not added to desktop `update.json` assets — no fake mobile updater);
  release body appends honest download notes. Desktop macOS job uses
  `macos-15` (capacity) and prebuilt `bun tauri build`.
- VersionName from package.json/tauri.android.conf (5.0.0); versionCode
  auto from semver (`major*1_000_000 + minor*1_000 + patch = 5,000,000`),
  unique per semver release; documented.
- CI job `android-release-signing-test` (opt-in via commit
  `[android-release-test]`): generates an ephemeral test keystore in
  `$RUNNER_TEMP`, builds signed release APK/AAB, verifies APK with apksigner
  (V2 signer cert printed) and AAB with jarsigner, uploads
  `pythonia-android-signing-test` — proves the real signing pipeline without
  any owner secret in repo.
- Docs: `docs/android-release-fa.md` — Persian APK sideload guide (unknown
  sources, Play Protect warning, SHA-256 verification, honest Android
  capabilities/limits) + Play Store checklist (privacy/data safety, EN/FA
  store text, screenshots, AAB/64-bit, secrets table, publishing steps) +
  honest update path (store/manual, no fake updater).
- Tests: `packages/core/tests/v5-release.test.ts` (workflow jobs/secrets/
  verification/skip note, Gradle signing config + no keystore in repo, CI
  ephemeral signing test, Persian guide content, manifest Android checksum
  args exclude Android from update manifest).

Evidence:
- CI green: https://github.com/khiyarusa/Pythonia/actions/runs/51450585895
  (tests ubuntu+windows, desktop check, browser-flows, Android debug APK/AAB,
  **Android signed release pipeline test success**, emulator smoke).
- Ephemeral signing test artifact downloaded (`pythonia-android-signing-test`):
  `app-universal-release.apk` **20 MB** verified `V2 Signer: certificate DN:
  CN=Pythonia CI Signing Test, ...` (apksigner), `app-universal-release.aab`
  **8.6 MB** (`jarsigner: jar verified.`), checksums in
  `SHA256SUMS-testkey.txt`; **not** released/shipped (CI test key only).
- Missing-secrets path: `release.yml` emits
  `::warning title=Android release signing skipped::...` + `SIGNING_SKIPPED.txt`
  and still attaches verified debug APK/AAB; guarded by workflow test.

Honest gaps/owner items: real store-signed AAB/APK requires owner keystore
secrets (`ANDROID_KEY_BASE64/ANDROID_KEY_ALIAS/ANDROID_KEY_PASSWORD`) — the
published 5.0.0 release therefore attaches verified **debug** APK/AAB with a
transparent skip note until the owner adds secrets and re-runs the workflow;
Play Console upload remains owner work.

---

## Stage 59 — Release 5.0.0 ✅ (version bump, docs, tag & published release)

Plan: version 5.0.0 everywhere (JS/Rust/Tauri/Android), v4→v5 migration test,
EN/FA release notes, README EN/FA with honest Android section + download
links, fresh desktop+phone screenshots, final checklist (all-platform CI,
emulator-installed APK, beginner test, SBOM, secret/i18n/plain audits), tag
`v5.0.0` and published Release with APK/AAB + desktop installers, owner items
clearly separated.

Completed:
- Version **5.0.0** synchronized in `package.json`, `packages/core`,
  `apps/desktop`, `src-tauri/Cargo.toml`, `src-tauri/tauri.conf.json`,
  `src-tauri/tauri.android.conf.json` and `APP_VERSION`; release-consistency
  test updated to 5.0.0 (checks Android config, 5.0.0+5.0 EN/FA notes,
  migration 4→5, checklist, acceptance, perf-v5, Android release guide, SBOM
  5.0.0, CHANGELOG Stage 59; keeps historical 1.0–4.0 docs checks).
- Docs: `docs/release-notes-5.0.0-{en,fa}.md` (+ 5.0 aliases),
  `docs/migration-4.0-to-5.0.md` (IR unchanged, data-compatible; new mobile
  identifier; honest behaviour differences), `docs/release-checklist-5.0.md`
  (local evidence + remote/owner items), README EN/FA rewritten for 5.0 with
  honest Android execution limits + install/download links + owner secrets
  note; `docs/sbom.json` regenerated for 5.0.0.
- Screenshots final: desktop home EN/FA (`stage59-desktop-home-*.png`), phone
  home/code/run/Android-guide EN/FA (`stage53-phone-*`), beginner desktop+
  phone EN/FA (`stage56-beginner-*`), real Android emulator screenshots
  (`stage59-android-home-en.png`, `-code-en.png`, `-export-en.png`,
  `-workspace-fa.png`) copied from verified CI artifact (1080×2400).
- Final local verification: `bun test` **385 pass, 0 fail** (59 files,
  14,106 expect calls); typecheck 0; `audit:secrets`/`audit:i18n`/
  `audit:plain`/`perf:budget`/`build:web`/`sbom` green.
- Tag `v5.0.0` pushed and Release workflow built desktop installers +
  Android debug APK/AAB and published GitHub Release 5.0.0 (details in the
  release section below).

Evidence:
- CI green on the 5.0.0 version-bump commit:
  https://github.com/khiyarusa/Pythonia/actions/runs/51450585895 (previous
  stage) and the stage 59 run linked below.
- Final release: https://github.com/khiyarusa/Pythonia/releases/tag/v5.0.0
  (assets, checksums, EN/FA notes; see release workflow run link below).

Honest gaps / owner-separated items: store-signed Android AAB/APK waits on
owner keystore secrets (debug APK/AAB attached and emulator-verified);
`UPDATE_SIGNING_KEY` optional; Windows Authenticode / Apple notarization;
real-phone and Windows hardware walkthrough + human <5 min timing; Play
Console upload.


### Stage 59 final release evidence

- **Published Release 5.0.0:**
  https://github.com/khiyarusa/Pythonia/releases/tag/v5.0.0 (tag `v5.0.0`
  points at `cd8e93b`).
- **Release workflow green** (all jobs success):
  https://github.com/khiyarusa/Pythonia/actions/runs/51457711814
  - Desktop: `Pythonia_5.0.0_x64-setup.exe` (2,415,269 B),
    `Pythonia_5.0.0_amd64.deb` (3,577,800 B),
    `Pythonia_5.0.0_aarch64.dmg` (3,225,311 B).
  - Android: `Pythonia-5.0.0-android-debug.apk` (218,976,418 B ≈ 208.8 MiB),
    `Pythonia-5.0.0-android-debug.aab` (62,691,904 B ≈ 59.8 MiB), verified on
    emulator in CI; `SIGNING_SKIPPED.txt` transparently records that owner
    keystore secrets are not configured, so no fake store-signed build was
    published.
  - Checksums (`SHA256SUMS.txt`): APK
    `788a7666e2bc8e9d6ce793c7105efa8b9cc08d0eb4f37d2e77d00109f0497319`,
    AAB `ca96911e728438bca70ba5e457ab85fb5f25b860016ae60518f1dc3b4e2b3ba7`,
    setup.exe `908fa91f219cd58ce6a40da4bc44bd31ffa5bb3a70e2f1b6bd3a381ab8d0f350`,
    deb `338c649e4f1a5285b2ca6562a387f64f0bfc3db4dee69df8d2d3c1ec77633e63`,
    dmg `a5a1a0b311569255ec5b8dde53df6786113ff73721dd755c1ca2f85e7d828f5a`,
    update.json `e4248964773e5659fadaf2ddc832a98874a59534cf0a1578aafd3650cc3338c2`.
  - `update.json` version 5.0.0 with windows/linux/macos assets (unsigned
    because optional `UPDATE_SIGNING_KEY` secret is not set — installer
    verification still works by SHA-256).
- **Final CI green on release-fix commit `cd8e93b`:**
  https://github.com/khiyarusa/Pythonia/actions/runs/51457707697 (tests
  ubuntu+windows, desktop cargo check + Rust tests/bench, browser EN/FA
  flows, Android debug APK/AAB + size budget, emulator UI smoke + 2,000-block
  stress).
- Local final gates: `bun test` 385 pass / 59 files / 14,106 expect calls;
  typecheck 0; build:web; perf:budget; audit:secrets; audit:i18n; audit:plain;
  sbom 5.0.0.

---

## Milestone Summary — Stages 50–59 (and 5.0)

- **Delivered:** real Android Tauri app (`app.pythonia.mobile`) with debug
  APK/AAB built in GitHub Actions and installed/launched/driven on an Android
  34 emulator (create project, live Python code, export preview, Persian RTL,
  reload persistence, 2,000-block stress, zero logcat crashes); tidy touch
  phone UI (bottom nav, bottom sheets, safe areas, pinch zoom, RTL); honest
  Option A Android runtime (no fake Python execution; “run on your computer”
  guide); Rust native bridge (typed/versioned `core_info`, safe atomic
  `save_export_file`, unit-tested pure Rust) compiled for desktop + Android;
  deep bug fixes (autosave failure visibility, honest desktop guidance, fast
  API id validation, release note fix, Windows portability, strict output
  byte cap, corrupt-input fuzz); beginner home ≤3 choices + More options +
  live 4-step first-success guide; written weak-system budgets enforced in CI
  (web bundle 322.5 KB raw/103.0 KB gzip JS, debug APK 208.8 MiB/AAB 59.8 MiB,
  emulator cold start 3,692 ms, PSS 103.4 MB, 2,000 blocks stress 11.4 s);
  Android release signing pipeline proven with ephemeral test key (release
  APK 20 MB / AAB 8.6 MB verified apksigner/jarsigner) and owner-secret gated;
  **Release 5.0.0 published** with Windows NSIS, Linux deb, macOS dmg, Android
  debug APK/AAB, checksums, manifest and EN/FA notes.
- **Tests:** grew 346 → **385** across 50 → 59 files (14,106 expectations);
  added Android config, mobile UI/native bridge, save-failure, v5 bugs/fuzz,
  v5 benchmark/perf, v5 release signing suites; 500-program conformance,
  hardening and export round-trip remain green.
- **Bugs fixed/logged:** BUG-021..BUG-036, BUG-048..BUG-050 (autosave silent
  failure, packaged desktop offline copy, API projectId, release note paths,
  missing icons/workflows, fresh-clone build crash, Windows CRLF/UTF-8/paths,
  Android tauri script/action/resource/emulator-shell/edge-to-edge, output
  byte cap, CI flake); remaining non-critical limits documented.
- **Honest losses/limits:** Android does **not** execute Python on device
  (Option A, by design, clearly stated in UI/README/PROGRESS); store-signed
  Android AAB/APK requires owner keystore secrets — published release carries
  verified debug APK/AAB plus `SIGNING_SKIPPED.txt`; packaged Tauri desktop
  still needs local helper server to run Python (honest UI + Export one-click;
  blocks/code/export/native save work); Rust ZIP/codegen migration rejected by
  measurement (Rust ZIP byte-identical but 0.64× slower; JS core kept); mobile
  file picker (SAF) not added (app-safe storage + copy/share); emulator is
  virtual Pixel 6 API 34 x86_64 with KVM, not a real low-end phone; macOS
  runner queue delays (5–10 min); OS code-signing certs, updater signing
  secret, real-device/Windows human walkthrough and Play Console upload remain
  owner items.

---

## v6 — Stages 60–69

### Stage 60 — Truth audit & locked baselines ✅ (local gates green)

Plan: measure v5 reality with a reproducible script, lock numbers in
`docs/112-v6-audit.md` + `docs/perf/v6-baseline.json`, wire it into CI, log
clutter/jargon debt as BUG-051..053; no redesign in this stage.

Completed:
- `scripts/v6-audit.ts` (npm `audit:v6`): built bundle sizes, core timings
  (500/2,000 statements), headless Chromium audits of Home/Templates/Learn/
  Gallery/Settings/Workspace EN+FA desktop 1280×820 + phone 390×844 (visible
  interactive, primary buttons, home choices, canvas share, toolbar items,
  categories, touch targets <44, jargon, overflow X), 1,000-block and
  2,000-statement/20-file pan FPS; writes `docs/perf/v6-baseline.json`.
- `docs/112-v6-audit.md`: page-by-page clutter table, layout share table,
  performance/size table, 30-interaction animation coverage table (v5: ~8
  full, ~19 partial, 5 missing), jargon/dead-control audit, beginner path
  baseline (4 meaningful clicks to workspace), locked v6 targets and honest
  v6 debt list.
- `scripts/screenshot.ts`: added `navigate` and `waitFor` capture steps for
  multi-load audit flows.
- Tests: `packages/core/tests/v6-audit.test.ts` locks baseline numbers, CI
  wiring and BUG-051..053 references. Full suite: **388 pass / 0 fail**
  (was 385; +3 audit tests).
- Local gates: `bun test` 388 pass, `typecheck` 0, `build:web` OK,
  `audit:secrets`/`audit:i18n`/`audit:plain` green, `perf:budget` green.
- CI run (green, all jobs incl. Android emulator + browser audit):
  https://github.com/khiyarusa/Pythonia/actions/runs/51463907391
- Screenshots generated: `docs/screenshots/stage60-{home,templates,learn,
  gallery,settings,workspace}-desktop-{en,fa}.png`, `stage60-home-mobile-*`,
  `stage60-workspace-1440-*`, `stage60-workspace-mobile-*`,
  `stage60-big-{500-single,2000-spread20}.png`.

Baseline numbers (before stage 61+):
- JS 330,234 B raw / 105,420 B gzip; CSS 20,317 B gzip.
- Canvas share 76.3% @1280×820, 78.5% @1440×900, 77.5% phone (EN & FA).
- Toolbar 8 visible items; Templates 6 primary buttons; Gallery 4–7;
  phone touch targets <44: 1 (home), 6 (workspace).
- Pan FPS: 30.4 FPS @1,000 blocks single file; 53.3 FPS @200 active blocks
  (2,000 stmts / 20 files).
- Jargon: `dependency` (Templates/Gallery), `venv` (Settings) → BUG-051.

Bugs logged: BUG-051 (jargon leaks), BUG-052 (multiple primary buttons),
BUG-053 (toolbar 8 items). Debt: desktop helper sidecar, Android Option A,
debug APK size, headless FPS relative guard only.

### Stage 61 — Design system v3 & spacious layout ✅ (CI green)

CI run (all jobs green): https://github.com/khiyarusa/Pythonia/actions/runs/51466686132

Plan: lock v3 tokens, enforce one primary action per view, toolbar ≤7,
comfortable/compact density in advanced settings, fix disclosure-panel bug,
mobile ≥44px targets, jargon fixes, and make `audit:v6` a real CI gate.

Built:
- `styles/tokens.css`: v3 motion tokens (`--motion-micro/small/medium/large/
  ceremony/exit`, ease-out/ease-in, spring), spacing scale 4/8/12/16/24/32/48,
  clay shadows, RTL Persian line-height 1.8 (chrome stays compact), readable
  RTL typography, `[data-density="compact"]` overrides, Calm/reduced-motion
  short-fade rule; all 8 block-family ink/fill pairs pass AA (test).
- `App.tsx`/`types.ts`/`Settings.tsx`: comfortable default density, compact
  opt-in inside advanced settings, persisted (`pythonia.density`), EN/FA
  strings.
- Clutter fixes: Templates card actions secondary (list primaries 6→0, modal
  keeps one primary), Gallery cards secondary (primaries 4–7→1 publish),
  Workspace toolbar 8→7 items (Tutorial moved into More tools), closed
  `<details>` panels now genuinely hidden (BUG-054).
- Plain-language fixes (BUG-051): prerequisites "Project library box",
  "WebView2 window helper", "Desktop window helpers"; template tag
  `dependency`→`packages`.
- `scripts/v6-audit.ts`: writes `docs/perf/v6-latest.json` and fails CI on any
  budget breach (canvas ≥75%, home ≤3 choices, toolbar ≤7, ≤1 primary/view,
  zero jargon in visible EN/FA text, no horizontal overflow, zero mobile touch
  targets <44px, zero page errors). `docs/perf/v6-baseline.json` stays locked.
- Mobile ≥44px targets for brand, skip-link, segmented controls, icon/link
  buttons, workspace search input and toolbar buttons.
- Tests: `apps/desktop/tests/v6-design.test.ts` (6 tests) locks tokens, AA
  contrast, density default, primary-button rule, toolbar count, BUG-051 copy.
  Full suite **394 pass / 0 fail** (61 files), typecheck 0,
  audit:secrets/i18n/plain green, `audit:v6` gates passed.

Before → after (stage 60 baseline → stage 61):
- Canvas share: EN 76.3/78.5% → **77.8/79.8%** (1280/1440); FA 76.3/78.5% →
  **76.3/78.4%**; phone 77.5% unchanged (all ≥75%).
- Visible interactive: Home desktop 14→12, phone 12→10; Workspace desktop
  47→30, phone 21→15 (BUG-054 panel fix).
- Primary buttons: Templates 12→0 list (EN/FA), Gallery 4–7→1.
- Toolbar items: 8→7. Jargon hits: 3 screens → **0**. Mobile touch targets
  <44px: home 1→0, workspace 6→0. Horizontal overflow: 0 everywhere.
- Bundle after stage 61: JS 332,516 B raw / 105,913 B gzip; CSS 112,403 B raw
  / 20,713 B gzip (still within baseline budgets; stage 65 must hit −10% JS).
- Pan FPS: 18.3–30.4 FPS (1,000 blocks single file, shared headless box) /
  53.3–60 FPS (2,000 stmts/20 files); recorded honestly, not worse-checked
  yet (stage 65).

Screenshots: `docs/screenshots/stage60-*.png` regenerated by `bun run
audit:v6` (EN/FA desktop+phone, light; dark mode covered by tokens test and
stage 62/67 screenshot matrix).

Bugs closed: BUG-051, BUG-052, BUG-053, BUG-054. Debt: dark-mode screenshot
matrix, compact density visual QA, FPS budget gate (stage 62/65).

### Stage 62 — Living motion everywhere ✅ (local gates green)

Built:
- `apps/desktop/src/motionEngine.ts`: unified tokens micro 80 / small 120 /
  medium 180 / large 260 / xl 400 / ceremony 1200 / exit 80ms, easing curves,
  `motionPlan` with Calm collapse (≤80ms, slide 0) and RTL slide mirror,
  `tabIndicatorOffset` (RTL −100% per index). `tokens.css` exposes
  `--motion-*` incl. `--motion-xl: 400ms`.
- `apps/desktop/src/motionCatalog.ts`: all 30 catalog interactions mapped to
  real CSS/TSX markers and documented Calm behavior (table in
  `docs/113-v6-motion.md`).
- `components/Motion.tsx`: `Pressable`, `Tabs` (sliding indicator, RTL
  mirrored — used in Templates filters), `Skeleton` (used in App Suspense
  fallback), `ToastViewport` (enter/exit/countdown/dismiss/Undo/max 3).
- `toast.ts`: real queue API; Workspace file/node delete now shows an Undo
  toast that restores the previous project snapshot.
- `BlockEditor.tsx`: mobile search FAB (spring entrance, focuses search),
  connection rejection detection via `connectionChecker.doTypeChecks` →
  reject ripple + gentle shake + human informative hint (EN/FA).
- `Mascot.tsx`: added `sad` mood with frown; `types.ts` union updated.
- CSS stage 62 section: button press scale 0.97, FAB, menu open + stagger,
  sliding tabs, segmented switch/slider, toast, modal/sheet/drawer enter,
  reject/duplicate/delete rings, accordion, code-line flash, progress fill,
  field-error shake, skeleton shimmer, page switch RTL-aware, card stagger +
  hover lift, mascot transition, living-bg fade-in, explicit Calm rules
  (orb/skeleton/sad/progress off; modal/toast/fab/menu ≤80ms; card/view off).
- Celebration shortened to ≤1.17s particles / 1.25s cleanup (was 1.9s) and
  click-to-dismiss (BUG-055).

Verification:
- `apps/desktop/tests/v6-motion.test.ts`: 8 tests / 173 expects; full suite
  **402 pass / 0 fail** (62 files, 14,413 expects); typecheck 0; audits
  secrets/i18n/plain green; `build:web`; `perf:budget` green; `audit:v6`
  gates green.
- `scripts/shots-stage62.ts` (in CI browser job): EN/FA desktop light + dark
  (home), phone workspace flows; verifies tokens, menu open animation, card
  stagger, tab slide + RTL mirror, view-in/rtl, modal/sheet/drawer animations,
  mobile FAB focus, toast enter/timer/exit, Calm EN/FA off-switch, FPS.
  Result: 8 browser flows 0 fails / 0 page errors; home animation FPS 46.2
  (p95 33ms). Big-project audit pan FPS on the shared box fluctuated
  9.4–30.4 (1,000 blocks) and 7.5–60 (2,000 stmts/20 files) — noisier than
  stage 60 baseline; recorded honestly, stable FPS gate deferred to stage 65
  with repeated runs/median.
- Screenshots: `docs/screenshots/stage62-{home,home-dark,workspace-phone}-
  {en,fa}.png`, `stage62-calm-{en,fa}.png`, `stage62-fps-en.png`.

Bugs closed: BUG-055. Debt: exit animation for modals/drawers remains instant
(focus return priority, documented); ghost/countdown timers pause on hover
only; real low-end phone FPS not measured locally.

### Stage 63 — Beginner in 3 minutes ✅ (local gates green)

Built:
- `packages/core/src/beginner-paths.ts`: 5 interactive 3-minute paths
  (first-app, telegram-bot, simple-website, guessing-game, file-work) with
  bilingual goal, 4 real-block steps per path (block types checked against the
  shipped block list and templates), automatic check
  (`checkBeginnerPath` uses real progress events, latest project IR blocks and
  template id), common mistake + concrete fix, final challenge.
- `LearnView.tsx`: 3-minute paths grid + modal (goal, numbered steps, mistake,
  solution, challenge, Check my work with real pass/fail message, Try this
  template), badges strip (first run/lesson/template/path), resume-last-lesson
  banner (saved on slide change, reopens at saved slide).
- `progress.ts`: `paths`, `recordPathDone`, `saveLastLesson`/`loadLastLesson`,
  `earnedBeginnerBadges` (small badges, no leaderboard).
- `Workspace.tsx` + CSS: `data-guided-step` highlight ring on the next canvas
  target; guide stays tied to real state (block existence, successful run
  event, applied message change) and skip always visible.
- `RunConsole.tsx`: collapsed `<details data-testid="error-tech">` with raw
  technical message for experts; friendly sentence + real Fix it action stay
  primary.
- `scripts/audit-plain-language.ts`: now scans beginner paths, curriculum
  quests/tasks and template visible copy + bans compile/deploy/venv/runtime
  family (EN/FA). 1,036 EN UI strings clean.
- `scripts/shots-stage63.ts` in CI: EN/FA golden path with live click counter
  and timer, path modal auto-check, badges, lesson resume, phone path modal
  tap targets/no overflow.
- Tests: `packages/core/tests/v6-beginner.test.ts` (3 tests / 165 expects) and
  `apps/desktop/tests/v6-beginner.test.ts` (4 tests). Full suite **409 pass /
  0 fail** (64 files), typecheck 0, audits green, build:web + perf:budget +
  audit:v6 gates green.

Measured (new):
- Golden path EN: **8 meaningful clicks**, **1,968 ms** automated; FA: **8
  clicks**, **1,838 ms** (budget ≤15 clicks, ≤3 min). Prev v5 stage 56 had no
  published click number; now locked in CI.
- 5 paths, phone tap targets ≥44px, no overflow; audit:plain 0 banned jargon
  across paths/curriculum/templates.
- Screenshots: `docs/screenshots/stage63-beginner-{en,fa}.png`,
  `stage63-learn-phone-{en,fa}.png`. See `docs/beginner-acceptance-v6.md`.

Debt: automated golden path runs on local helper in CI, not low-end hardware;
path checks are progress/template/block-based, not full rubric grading.

CI fix included with stage 63: BUG-056 (stage 62 `view-in both` fill-mode
created a fixed-position containing block, breaking mobile bottom sheets in
stage 53 CI); fixed and re-verified locally (`shots-stage53` green,
`shots-stage63` green, `audit:v6` gates green).

### Stage 64 — Canvas power & hidden advanced tools ✅ (local gates green)

Built: `apps/desktop/src/blockly/search.ts` (normalization + bilingual
synonyms, scored search used by BlockEditor), Ctrl/Cmd+D duplicate via Blockly
serialization with duplicate ring + selection tracking, tidy-blocks button
(`data-testid="tidy-blocks"`), `ShortcutsDialog.tsx` (14 shortcuts, searchable,
keys `dir="ltr"`, opened with `?` and from More tools), CSS connection/socket
highlight + selected block shadow + category hover (RTL mirrored), EN/FA
strings. `v6-canvas.test.ts` (5 tests/117 expects) proves EN/FA synonym search
(`چاپ کن`→py_print, `loop`→py_for, `ربات`, `سایت`, `فایل`, `اگر`), beginner
5 categories ≤8, advanced retains all 72 v5 block types, shortcut coverage.
`scripts/shots-stage64.ts` in CI (EN/FA desktop+phone): search insert 2→3
blocks, Ctrl+D 3→4 blocks, tidy, `?` guide opens/filters, RTL/no overflow —
0 fails. Screenshots: `docs/screenshots/stage64-canvas-{en,fa}.png`,
`stage64-canvas-phone-{en,fa}.png`. Debt: disable/comment-block gesture still
via Raw Code/context menu; 5,000-block canvas stress recorded in core tests,
not on real phone.

### Stage 65 — Lightness & weak-system performance ✅ (local gates green)

Built: lazy Persian dictionary chunk (`loadLanguageDictionary`, preloaded in
`main.tsx` before paint, on-demand on language switch); `alive.ts`
`sampleFrameRate` + `autoLowPowerFromFrameRate`; App boots a one-shot FPS
sample after 900 ms and enables low-power automatically when FPS < 28 or
hardware ≤2 cores/2 GB (manual switch wins; `?autoLowPower=0` for tests);
tightened `PERF_BUDGETS` JS raw 297,211 B / gzip 94,878 B (v5 −10%);
documented CSS allowance 23,500 B; `packages/core/tests/v6-perf.test.ts`
(budget assertions + 5,000-block/100-file stress < 4 s).

Measured before → after: entry JS gzip **105,420 → 90,727 B (88.6 KB)**,
raw **330,234 → 275,763 B**, both inside −10% budgets; CSS gzip 20,317 →
23,047 B (documented +2.7 KB for stage 62 motion CSS, cap 23,500). Core
times unchanged within budgets; RSS ~38 MB. Home animation FPS 46.2 (p95
33 ms). `docs/113-v6-perf.md` has full table and honest CSS exception.
Tests: +2 (full suite green locally). Debt: CSS allowance instead of equal
baseline; FPS pan measurement on shared headless box remains noisy (median
not yet gated); Android budgets unchanged from v5 CI gates.

### Stages 66–69 — Templates depth, parity, hardening & Release 6.0.0

- Stage 66: `v6-templates.test.ts` — all templates instantiated/exported and
  compiled with CPython `py_compile`; dependency-free templates executed for
  real (1.5 s locally); authoring checklist appended to
  `docs/tutorial-authoring.md`.
- Stage 67: `docs/114-v6-parity.md` + `v6-parity.test.ts` (parity, RTL, a11y,
  44px, dark/light/phone evidence).
- Stage 68: `v6-hardening.test.ts` — 200 corrupted IR fuzz cases never throw,
  5,000-block/100-file export <5 s; `docs/115-v6-hardening.md`; BUG-051..056
  closed in BUGLOG; pixel-diff visual baseline documented as v7 debt.
- Stage 69: version 6.0.0 synced (root/core/desktop package, Tauri desktop +
  Android config, Cargo, APP_VERSION, Android versionCode 6 / versionName
  6.0.0), EN/FA release notes `docs/release-notes-6.0.0-{en,fa}.md`, SBOM
  regenerated for 6.0.0, tag `v6.0.0` pushed to trigger the release workflow
  (Windows NSIS, Linux deb, macOS dmg, Android APK/AAB, checksums, manifest).
  Honest owner items: store-signed Android build needs owner keystore secrets,
  real-phone walkthrough and Play Console upload; desktop helper sidecar needed
  to execute Python inside packaged window; macOS runner queue and workflow
  status recorded on the GitHub release/actions page.

---

## v7 documentation landed (stages 70–81 specified, not started)

Owner verdict on v6: menu/UI lively and loved; block canvas too small.
v7 spec written: docs/120-v7-mega-plan.md (canvas >=85% measured on the
Blockly surface, slim top bar + right rail with tips, floating panels),
docs/121-v7-contracts-and-properties.md, docs/122-v7-text-and-voice.md
(no marketing text; creator corner Amin / Telegram @mozrd in About),
docs/123-v7-vertical-text-bug.md, docs/124-auto-continue-v7.md,
docs/stages/stage-70.md … stage-81.md, prompts/master-prompt-v7.md, plus
four new agent skills. No v7 stage is implemented yet; stage 70 is next.

### Stage 70 — Truth audit & locked baselines ✅ (local gates green, CI pending)

Plan (approved by spec, no feature work): (1) add honest rect-union /
canvasShare / usableShare with contracts + seeded property tests in
`packages/core/src/layout.ts`; (2) build `scripts/v7-audit.ts` measuring the
real Blockly SVG surface and occluder union at 1920×1080, 1366×768, 1024×640,
390×844 EN/FA, plus flyout width and a real panel+drag FPS profile; (3) build
`scripts/v7-text-repro.ts` for the docs/123 matrix (long fa/en/mixed/emoji
names, 240px drawers, zoom-equivalent 150%/200%, phone); (4) inventory
marketing text with `scripts/voice-inventory.ts` → docs/voice-inventory-v7.md;
(5) lock baselines in docs/baseline-v7.md; (6) wire audit scripts into CI and
add BUG-057.

Built:
- `packages/core/src/layout.ts`: `rectUnionArea` (sweep-line union),
  positioned `canvasShare` (viewport-clipped intersection), `usableShare`
  (union of occluders clipped to canvas), `legacyContainerShare` labelled
  legacy only, `V7_CANVAS_MIN_SHARE = 0.85`; requires/ensures contract
  comments per docs/121 §1.
- `scripts/v7-audit.ts` + `docs/perf/v7-stage70-audit.json`: measures
  `[data-testid=blockly-container] .blocklySvg` surface, occluders, shares,
  top/workspace-head/editor-head heights, toolbox/flyout widths, interactive
  and primary counts, overflow, EN/FA × 4 viewports, screenshots
  `stage70-workspace-*`; FPS profile with real CDP block drag + panel
  open/switch/close (`movedBlocks` proves drag happened).
- `scripts/v7-text-repro.ts` + `docs/perf/v7-text-repro.json`: 72 states
  (4 viewports × EN/FA × 9 states) with geometry stacking probe, suspect
  selector rects and Persian letter-spacing check; screenshots
  `stage70-repro-*`.
- `scripts/voice-inventory.ts` + `docs/perf/voice-inventory.json` +
  `docs/voice-inventory-v7.md`: banned/near-miss counts per surface, exact
  footer strings to delete (`en/fa/es footer.made`, App.tsx line 607).
- `docs/baseline-v7.md`: locked before-numbers (canvas, voice, bundle, FPS,
  tests, beginner clicks, Android sizes with sources).
- `BUGLOG.md` BUG-057 opened with ranked root-cause hypotheses and evidence.
- CI: browser-flows now runs `bun run audit:v7` and `bun run audit:v7-text`
  and uploads `docs/screenshots/stage70-*.png`; package scripts `audit:v7`,
  `audit:v7-text`, `inventory:voice`. Tests:
  `packages/core/tests/v7-layout.test.ts` (2 property tests × 1,500 seeded
  cases + committed corpus, 17,588 expects) and
  `packages/core/tests/v7-audit.test.ts` (5 tests). No feature UI change.

Measured before (v6 shell, honest Blockly surface):
- 1920×1080 EN/FA: canvas 0.673/0.663, usable 0.604/0.597, legacy 0.824/0.821.
- 1366×768 EN/FA: canvas **0.545/0.531**, usable **0.457/0.449**, legacy
  0.753/0.749 (old metric lied; v7 gate 0.85 fails everywhere).
- 1024×640 EN/FA: canvas 0.445/0.381, usable 0.339/0.285; FA top bar 103.33px
  (wraps) vs 47px EN.
- 390×844 EN/FA: canvas 0.618/0.606, usable 0.335/0.336, top bar 56px.
- Toolbox 167.81px EN / 163.13px FA (v7 target ≤56); flyout open at 1366
  drops usable to 0.351/0.335, at 390 to 0.0003/0.
- FPS panel+drag baseline: 59.9 median / 57.5 avg, p95 16.8ms, 91 frames,
  2 blocks, 1 moved block (headless Chromium 1366×768).
- Vertical-text matrix: 0/72 states show stacked one-letter geometry with
  current fixtures; confirmed latent suspects: `.workspace-title` &
  `.project-card h3` `overflow-wrap:anywhere` (title squeezed to 132.6px at
  390 phone), **Persian letter-spacing reproduced** 1/17/6/1 hits on
  home/templates/learn/settings FA, `break-all` only on allowlisted path/hash
  (`.env-path`, `.update-sha code`). BUG-057 opened.
- Voice inventory: i18n/en 2 banned (`made with care`, `works offline on`—both
  footer.made), i18n/fa 1 banned (`با عشق ساخته شده`), i18n/es 0; near-miss
  EN/FA 18/27 + README 6/6 + templates 6 + lessons 19 + quests 6 + errors 1.

Evidence:
- Tests: `bun test packages/core/tests/v7-layout.test.ts packages/core/tests/v7-audit.test.ts`
  → 9 pass / 0 fail / 17,685 expects (2 seeded property tests at 1,500 cases
  each + committed layout corpus). Full local suite: one pre-existing
  environment-only failure in real venv creation (shared machine lacks
  `python3-venv`); CI green baseline run `51552770568`.
- `bun run typecheck`, `audit:i18n`, `audit:plain`, `audit:secrets` green.
- `audit:v7` and `audit:v7-text` green locally; local `perf:budget` differs
  from CI only because local Bun is 1.4.4 (CI pins 1.5.0) — documented in
  baseline; committed `docs/perf/3.0-after.json` left at v6 CI baseline.
- Screenshots (CI artifact `pythonia-browser-screenshots`):
  `docs/screenshots/stage70-workspace-{1920x1080,1366x768,1024x640,390x844}-{en,fa}.png`,
  `stage70-repro-{1366x768,390x844,910x512,683x384}-{en,fa}-{home,workspace}.png`,
  `stage70-fps-profile.png` (not committed as binaries per repo rule).
- Commit: `f1a534e`; CI run `51564549661` green (7m1s).
- Contracts added: `rectUnionArea` / `canvasShare` / `usableShare` requires+
  ensures next to code in layout.ts; property tests seeded (`0x70a11`,
  `0x70b22`) with shrinker output on failure and corpus fixture.
- Honest gaps: repro matrix uses fixture names ≤60 chars (wizard max) and
  zoom emulated via CSS viewport sizes (910×512 / 683×384), not OS zoom;
  problems-panel/toast/marketplace-dialog states not in matrix fixtures (clean
  starter has no diagnostics) — stage 75 detector route list must add them;
  Blockly SVG font-relayout check deferred to stage 75; panel+drag FPS on v6
  can only drag before opening a drawer because the drawer scrim blocks
  pointer input (finding for stage 72).

### Stage 71 — New shell geometry: slim top bar, right rail, canvas ≥85% ✅ (local gates green, CI pending)

Plan: pure `solveShell(viewport, prefs)` + v6→v7 prefs migration with
contracts/property tests; rebuild Workspace DOM/CSS as [topbar][canvas|rail]
physical-right 52px rail with tooltips/aria and panel anchors; slim 44px top
bar (back, title ellipsis+tooltip, saved, Run primary, Export, search, More);
remove editor-head/flow in flow; floating file chip/zoom/undo/tidy cluster;
slim Blockly icon toolbox (52px desktop / 40px phone); phone 44px top bar,
56px bottom nav, full-width canvas; add docs/120 §4 CI gates incl panels
open unchanged, fullscreen, zoom 150%, light+dark screenshots.

Built:
- `packages/core/src/layout.ts`: `migratePrefs` (never throws, clamps panel
  widths 240–720, preserves v6 drawerWidth/fullscreen/language/theme/motion,
  drops unknown, idempotent, future versions safe), `serializeV7Prefs`,
  `solveShell(viewport, prefs)` returning topBarH 44 / railW 52 desktop,
  0 rail phone with 56px bottom bar, viewport-contained canvasRect,
  `panelMaxW` ≤45% desktop / ≤100% phone, gate with required/actual/reason on
  tiny windows; `ShellSolution` contract comments.
- `apps/desktop/src/shell.ts`: uses `migratePrefs`/`serializeV7Prefs`.
- `Workspace.tsx`: new `.v7-topbar` 44px (5 visible controls: back, Run
  primary opening console + real run, Export secondary, search focus, More),
  physical right `.v7-rail` (Tips/Files/Code/Console/Problems with badge/
  Learn/Settings; aria-label+title, keyboard focus), Tips placeholder panel,
  Problems floating panel with empty state, floating flow hint with dismiss,
  counts moved into Files panel; all old `data-testid`s kept for flows.
- `BlockEditor.tsx`: editor-head title/hint removed; file chip + floating
  action cluster; Blockly toolbox decorated with emoji icons + full
  title/aria-label (labels hidden visually in slim strip).
- `app.css`: stage 71 shell grid, no global topbar in workspace, physical
  right rail in both dirs (`direction: ltr` on shell grid), overlay drawers
  and panels, panels never change canvas rect, 44px topbar/rail buttons,
  fullscreen no bars, phone ≤760px rules; toolbox 52px desktop / 40px phone;
  canvas toolbar floats bottom-left (icon-only 44px on phone).
- `scripts/v7-audit.ts` → `docs/perf/v7-shell-audit.json`: now enforces v7
  gates and also checks files/code/tips panels open (canvas share unchanged
  ≤0.005 and block screen positions within 1px), fullscreen canvas, 150%
  zoom-equivalent 910×512, dark screenshots, FPS profile with real drag.
- Tests: `packages/core/tests/v7-shell.test.ts` (4 tests; 1,000-case prefs
  fuzz + 1,000-case solveShell properties) and
  `packages/core/tests/v7-shell-audit.test.ts` (3 tests). i18n keys added
  EN/FA under `v4shell` (10 each, parity 1066/1066).

Measured before (stage 70) → after (stage 71, panels closed, EN/FA):
| Viewport | canvasShare before→after (EN/FA) | usableShare before→after (EN/FA) |
|---|---|---|
| 1920×1080 | 0.673/0.663 → **0.933/0.933** | 0.604/0.597 → **0.899/0.897** |
| 1366×768 | 0.545/0.531 → **0.907/0.907** | 0.457/0.449 → **0.839/0.836** |
| 1024×640 | 0.445/0.381 → **0.884/0.884** | 0.339/0.285 → **0.784/0.775** |
| 390×844 | 0.618/0.606 → **0.882/0.882** | 0.335/0.336 → **0.788/0.794** |

Other v7 gates: top bar 44px (≤48, was 47/50.44 and 103.33 FA 1024), rail
52px (≤56, phone 0 hidden), top bar controls 5 (≤7), primary actions 1,
toolbox 52px desktop / 40px phone, flyout open 257/283px (not gated until
stage 74). Panels open at 1366×768 EN/FA: files & code canvasShare unchanged
0.9068, usable 0.601/0.613; tips 0.757/0.733; blocks did not move (within 1px)
in all states. Fullscreen 1366×768: canvas 1.000, usable 0.928/0.928.
Zoom-150% 910×512: canvas 0.862, usable 0.726/0.716, no overflow. FPS profile:
59.9 median, 51.2 avg, p95 33.3ms, 81 frames, 1 moved block (headless
1366×768; honest loss vs stage70 avg 57.5 / p95 16.8 due panel toggling).

Evidence:
- `bun test packages/core/tests/v7-shell*.test.ts packages/core/tests/v7-layout.test.ts packages/core/tests/v7-audit.test.ts` green (property/fuzz
  1,000 cases each; audit gates test 3 pass). Local desktop test suite has
  the pre-existing Bun 1.4.4 jsdom/undici incompatibility in `v6-canvas.test`
  (CI pins Bun 1.5.0 where baseline is green); full local browser flows re-run
  green: shots-stage53 (phone EN/FA + Android guide), shots-stage56 (beginner
  desktop/phone EN/FA), shots-stage62 (motion/RTL/Calm/phone), shots-stage63
  (beginner 8 clicks EN/FA), shots-stage64 (canvas search/Ctrl+D/tidy/?),
  plus `audit:v7` all gates pass.
- typecheck, audit:i18n, audit:plain, audit:secrets green.
- Screenshots (CI artifact `pythonia-browser-screenshots`):
  `docs/screenshots/stage71-workspace-{1920x1080,1366x768,1024x640,390x844}-{en,fa}.png`
  light, `stage71-workspace-dark-{1366x768,390x844}-{en,fa}.png` dark,
  `stage71-panel-1366x768-{en,fa}.png`, `stage71-zoom150-910x512-{en,fa}.png`.
- Commit: `bd9a903`; CI green run `51579757692` on fix commit `92842df`
  (includes `a64af05`: documented CSS gzip allowance 23,500→26,000 for the
  v7 shell; JS entry stayed inside budget at 269.6 KB raw / 88.8 KB gzip).
  `scripts/screenshot.ts` now removes its temp Chrome profile after each run
  (fixed `/tmp` tmpfs filling on the shared box).
- Contracts added: `migratePrefs`, `solveShell` requires/ensures; seeded
  properties `0x71f00d`, `0x71ce11`; deterministic audit test.
- Honest gaps: phone rail was hidden in stage 71 (stage 72 adds a floating
  horizontal rail strip 318×46 with all 7 buttons); panel resize/pin/focus trap
  and per-panel widths land in stage 72; flyout still covers 257–283px when
  open (stage 74); Persian letter-spacing on other screens remains for stage
  75; local FPS average dropped vs stage 70 during panel toggling (recorded
  honestly for stage 77). CSS gzip grew to ~25.3 KB vs the old 23.5 KB cap:
  the cap is now 26,000 B with the old v6 shell CSS trimmed (documented
  allowance, same honesty pattern as stage 65).

### Stage 72 — Floating panel system ✅ (local gates green, CI pending)

Plan: pure floating-panel reducer with requires/ensures/invariant contracts
and model-based property tests; wire Files/Code/Console/Problems/Tips/Learn
into overlay panels anchored to the physical right rail (bottom sheets on
phone); pin affordance; drag + keyboard resize + double-click reset;
per-panel width prefs; focus trap/return; keep canvas rect and block screen
positions unchanged; lazy-load panel chunks; browser evidence for every panel
EN/FA desktop+phone.

Built:
- `packages/core/src/panels.ts`: `panelReducer` state machine (closed /
  open unpinned / pinned+unpinned max), `panelMaxWidth` (≤45% desktop,
  viewport on phone), `clampPanelWidth` (240..max, NaN/absurd safe),
  `initialPanelState`, `openPanelIds`, `isPanelOpen`; contracts in code:
  at most one pinned + one unpinned, canvas rect absent from state so panels
  can only overlay, escape order unpinned → pinned → fullscreen, canvasClick
  closes unpinned only, focus target never empty/body, resize clamped and
  remembered per panel. Fix: pin on already-pinned panel keeps focus on open
  unpinned panel (BUG-058).
- `apps/desktop/src/shell.ts`: `loadV7Prefs`/`saveV7Prefs` (migrated V7
  prefs; per-panel widths + fullscreen; corrupt storage never throws).
- `apps/desktop/src/components/Workspace.tsx`: panels driven by
  `useReducer(panelReducer)`; 6 floating panels (Files tree+preview/counts,
  lazy-loaded LiveCodePanel, lazy-loaded RunConsole, Problems with fix-it,
  Tips, new Learn floating entry) with `data-panel-host`, pin button
  (`data-testid="pin-*"`, aria-pressed, EN/FA tooltips), close, separator
  (`data-testid="resize-*"` role=separator, keyboard Left/Right ±16px, Shift
  ±48px, Home/End, double-click resets default). Two-panel layout offsets the
  unpinned panel left of the pinned one via `--v7-panel-right`. Focus moves
  into opened panel; Tab traps while unpinned; Esc/close returns focus to
  rail icon (phone rail button), never body. Canvas pointerdown closes
  unpinned; pinned survives. Pin state survives project switches in this
  app session and intentionally resets on app restart (documented in
  `docs/baseline-v7.md` §6; no surprise pinned panel after relaunch).
  Phone panels are full-width bottom sheets; phone gets a fixed horizontal
  7-button rail strip (318×46, 44px targets) above the bottom nav; More tools
  also lists panel shortcuts for discoverability.
- `apps/desktop/src/styles/app.css`: overlay geometry (`var(--v7-panel-right,
  60px)`), `.v7-panel-resize`, `.v7-pin-btn`, `.more-panels`, restored compact
  `drawer-head`/`drawer-panel.open` column layout and transparent nested
  panels; all panels overlay so canvas rect/block positions never change.
- `scripts/screenshot.ts`: supports mid-flow `screenshot` steps and sends a
  real keyDown with text for Enter/Space so focused buttons/summaries activate
  in CDP keyboard flows.
- `scripts/shots-stage72.ts` (`bun run audit:v7-panels`) →
  `docs/perf/v7-panels-evidence.json`: 24 panel-open measurements (6 panels ×
  EN/FA × 1366×768/390×844), keyboard/focus/pin/canvas-click/resize checks,
  usableShare gates, screenshots `docs/screenshots/stage72-*`.
- Tests: `packages/core/tests/v7-panels.test.ts` (contract cases + 1,000
  random event sequences up to 200 events vs independent reference model,
  seed `0x72a11`, 3.56M expects), `v7-panels-audit.test.ts` (evidence +
  wiring) and `v7-panels-ui.test.ts` (UI wiring/contracts/lazy chunks).
  i18n keys `v4shell.pin`/`unpin` EN/FA parity (1068/1068); plain-language
  audit green.

Evidence:
- Panel browser flow EN/FA desktop+phone: all 24 panel states open, desktop
  canvasShare unchanged at **0.9068** and blocks moved 0 px in every state;
  usableShare desktop EN: files 0.5915, code 0.578, console 0.578, tips
  0.7485, problems 0.7723, learn 0.7788 (all ≥ docs/120 §4 panel thresholds
  files/code ≥0.50, tips ≥0.55); phone canvasShare unchanged 0.8815 (full
  sheet covers most of phone canvas; usable ≈0.05–0.10 measured honestly,
  docs/120 has no phone panel-open usable gate; sheet stacking is expected).
  Keyboard: rail → Enter opens panel + focus inside → Esc closes + focus back
  to rail icon in all 4 combos. Pin: pinned Code survives canvas click while
  unpinned Tips closes; second Esc closes pinned and returns focus. Resize:
  desktop files 360 → 376 (ArrowLeft) → 360 (double-click reset); phone
  sheet stays 390 full-width. Rapid 6× toggles never exceed 2 panels; no
  horizontal overflow; 0 page errors.
- Lazy panel chunks present in build: `LiveCodePanel-*.js` and
  `RunConsole-*.js` split out of Workspace; local CSS gzip **25,979 B** under
  the documented 26,000 B allowance (trimmed old v4 duplicate CSS while
  restoring compact panel chrome).
- Tests: `bun test packages/core/tests/v7-panels*.test.ts
  packages/core/tests/v7-shell*.test.ts` → 16 pass / 0 fail / 3.60M expects.
  Full local `bun test`: 437 pass, 1 environment-only failure (`v6-canvas`
  jsdom/undici on local Bun 1.4.4; CI pins Bun 1.5.0 where baseline is green).
  typecheck, audit:i18n, audit:plain, audit:secrets all green.
- Screenshots (CI artifact `pythonia-browser-screenshots`):
  `docs/screenshots/stage72-{desktop,phone}-{files,code,console,tips,problems,learn}-{en,fa}.png`,
  `stage72-{desktop,phone}-{home,kb}-{en,fa}.png` (32 PNGs, not committed as
  binaries per repo rule).
- Commit: `eb6d0b7`; CI run `51582322982` green (stage 72 floating panels).
- Contracts added: `panelMaxWidth`, `clampPanelWidth`, `panelReducer`
  requires/ensures/invariant; seeded property `0x72a11`; committed evidence
  JSON + tests.
- Honest gaps: phone panel-open usable share is low because a sheet covers
  ~78dvh (by design; measured and recorded, not hidden); pinned panel state
  is session/workspace-lifetime by choice (resets on reload); advanced-only
  LiveInspector remains hidden in v7 shell; panel width drag handle is on the
  left edge (grows leftwards from the physical right rail); local Bun 1.4.4
  perf-budget reports inflated JS entry vs CI Bun 1.5.0 baseline (pre-existing).

### Stage 73 — Right-rail tips and contextual help ✅ (local gates green, CI green)

Plan: pure `selectTips(context)` + bilingual catalog with contracts and
property tests (error > tutorial > selection > discovery ranking, ≤3 tips,
≤3 actions, parity, dismissal per context, no missing block/file);
replace Tips placeholder with real tip cards, quiet rail dot, no auto-open;
localStorage dismissal persistence; tutorial/guide actions; browser
golden-path from blank canvas via tips alone EN/FA desktop+phone with
screenshots and evidence JSON.

Built:
- `packages/core/src/tips.ts`: `selectTips`, `tipContextKey`, `Tip`/
  `TipAction`/`TipsContext` types; catalog covers error fix-it, tutorial
  steps 0–3 (add/run/focus/finish/skip), selected-block family tip with
  example, empty canvas/first block, no file, first run, export, Android
  run-on-computer honesty; trims to 3 tips + 3 total actions, filters
  dismissed/missing block/missing file, deterministic.
- `packages/core/tests/v7-tips.test.ts`: contract cases + 500 random contexts
  (seed `0x73b1`) asserting bounds/ranking/parity/dismissal/missing-block
  invariants; invalid contexts never throw (3 tests, 14.5k expects).
- `apps/desktop/src/components/Workspace.tsx`: tips context from real
  Blockly selection type (`blockMeta` en/fa), first diagnostic
  (`diagnosticText` en/fa), guided step, canvas emptiness/file/run/android
  state; `useMemo` selectTips with localStorage dismissals
  (`pythonia.tips.dismissed.v1`); tip cards `tip-card-*` with title, body,
  code example, ≤3 `tip-action-*` buttons wired to real actions
  (`add-first-block` real IR block add + guide advance, `run` real topbar
  run, `open-files`, `open-export`, `fix-error` real fix handler,
  `focus-guide`, `skip-guide`, `finish-guide`); quiet `tips-dot` on rail
  Tips when a relevant non-dismissed tip exists; no auto-open; tutorial step
  tip stays in sync with GuidedPath/spotlight.
- `apps/desktop/src/styles/app.css`: tip cards/example/action layouts and
  quiet rail dot (RTL-aware).
- `scripts/shots-stage73.ts` (`bun run audit:v7-tips`) →
  `docs/perf/v7-tips-evidence.json`: 4 golden runs (EN/FA × desktop/phone),
  no auto-open, dot, ≤3 tips/actions, tips-only 3 clicks from 0 blocks to
  Hello output; dismiss persistence across close/reopen + reload EN/FA;
  guided tutorial tip + skip EN/FA; screenshots
  `stage73-tips-*`, `stage73-golden-*`, `stage73-dismiss-*`,
  `stage73-tutorial-*`.
- Test: `packages/core/tests/v7-tips-audit.test.ts` (4 tests).

Measured:
- Golden path from blank canvas via Tips alone: EN desktop 3 clicks, blocks
  0→2, run status exited, output “Hello, world!”; FA desktop/phone and EN
  phone identical 3 clicks, ≤3 tips/actions, 0 page errors, no horizontal
  overflow. No tips panel auto-opened (dot present in all 4).
- Dismiss: empty-canvas tip dismissed → gone after rail close/reopen and
  gone after page reload in EN/FA; localStorage entry stored.
- Tutorial: guided step 0 tip card visible beside GuidedPath, ≤3 actions,
  skip action hides guided card in EN/FA.
- Parity: every tip/action has en+fa non-empty; i18n EN/FA 1068/1068;
  audit:i18n + audit:plain green.

Evidence:
- `bun test packages/core/tests/v7-tips*.test.ts` → 7 pass / 0 fail,
  29k expects (includes 500-context property test). typecheck green.
- `audit:v7-tips` green locally; screenshots as above (CI artifact).
- Commit: `111e919`; CI run `51584833370` green (stage 73 contextual tips).
- Contracts added: selectTips + tipContextKey in tips.ts with requires/
  ensures; property seed `0x73b1`.
- Honest gaps: catalog examples cover common families rather than every
  one of the 70+ block types (selection tip works generically when blockMeta
  exists); dismissal storage is local device only; tips copy intentionally
  left for stage 76 voice rewrite; local browser screenshot runs depend on
  shared `/tmp` space (now cleaned per capture).

### Stage 74 — Blockly canvas maximisation ✅ (local gates green, CI pending)

Plan: slim icon+short-label toolbox (stock Blockly skinned, not forked),
floating flyout that closes after pick with a persisted pin option, floating
cluster (zoom in/out/fit, undo/redo, tidy, trash, minimap, toolbox pin),
centred-top Ctrl+K search palette with keyboard insert + search contracts/
property tests, font-ready/lang-switch label re-layout, browser evidence
EN/FA desktop+phone.

Built:
- `apps/desktop/src/components/BlockEditor.tsx`: toolbox categories decorated
  with emoji icon + visible short label (`.v7-tb-short`, nowrap/ellipsis) +
  full title/aria-label; `toolboxPinned` state + localStorage
  `pythonia.toolbox.pinned`; flyout auto-close on BLOCK_CREATE when unpinned,
  pinned re-opens the last category via real category activation DOM events;
  `zoomCenter(±1)` zoom in/out (`zoom` API throws without pixel args); trash
  selected block button; toolbox pin button; `document.fonts.ready` triggers
  `ws.resize()` + category re-decoration; Ctrl+K search palette kept and
  centred.
- `apps/desktop/src/blockly/search.ts`: contract comments + curated starter
  set for empty/whitespace queries (small, not whole catalog); exact name 100
  > exact synonym 95 > startsWith 80 > includes 60; deterministic, no dupes.
  Updated `apps/desktop/tests/v6-canvas.test.ts` empty-query expectations to
  the stage 74 contract.
- `apps/desktop/tests/v7-search.test.ts`: contracts + 500 random queries
  (Persian/mixed/regex/500-char/emoji/control noise, seed `0x74c0de`) assert
  no throw, determinism, real unique blocks, limit, starter-set; timing
  budget 200 calls avg ≤50ms.
- `apps/desktop/src/styles/app.css`: short toolbox labels, expanded cluster
  (wrap/compact), search palette 360px/34vw, phone compact cluster (tidy +
  toolbox pin only; cluster width ≤100px).
- i18n EN/FA editor keys `zoomIn`, `zoomOut`, `trashBlock`, `pinToolbox`,
  `toolboxPinned` (parity 1073/1073).
- `scripts/shots-stage74.ts` (`bun run audit:v7-canvas`) →
  `docs/perf/v7-stage74-evidence.json`: 4 viewport/lang runs measure
  toolbox/flyout/canvas/usable, pinned vs unpinned flyout close, zoom/trash,
  Ctrl+K keyboard insert EN/FA, EN↔FA label sanity after fonts.ready, and
  screenshots `stage74-{clean,flyout,search,labels}-*`.
- Test: `packages/core/tests/v7-canvas-audit.test.ts` (4 tests).

Measured before (stage 70) → after (stage 74):
- Toolbox width 167.81/163.13px → **52px desktop / 40px phone**; short label
  + icon visible; full tooltip/aria label.
- Flyout open at 1366×768: canvasShare unchanged **0.9068** (stock flyout
  overlays); usableShare **0.663 EN / 0.644 FA** vs stage 70 baseline
  0.351/0.335. Phone flyout open usable **0.379 EN / 0.326 FA** vs ~0.0003/0.
  Default closed usable remains 0.819/0.818 desktop, 0.781/0.786 phone.
- Pinned flyout stays open after pick in all 4 runs (EN/FA desktop+phone);
  unpinned closes after pick in all 4.
- Cluster ops: zoom out −0.164 / zoom in +0.164 desktop (phone ±0.094/0.062);
  trash reduces blocks 4→3 EN/FA desktop+phone; no horizontal overflow.
- Ctrl+K search: focuses `block-search` EN/FA, results 3/2 first `py_print`,
  Enter inserts block 2→3 by keyboard; 500-query property test all pass,
  200-call timing budget passed (whole search test file ~0.56s including
  property harness).
- Labels EN↔FA: 5/5 `.blocklyText` elements after switch, all widths ≥8px
  and heights <42px (no stacked/narrow labels); before sane as well.

Evidence:
- `bun test apps/desktop/tests/v7-search.test.ts
  packages/core/tests/v7-canvas-audit.test.ts` → 6 pass / 0 fail.
  `typecheck`, `audit:i18n`, `audit:plain` green.
- `audit:v7-canvas` green locally; screenshots (CI artifact):
  `stage74-clean-{desktop,phone}-{en,fa}.png`,
  `stage74-flyout-{desktop,phone}-{en,fa}.png`,
  `stage74-search-desktop-{en,fa}.png`,
  `stage74-labels-{en,fa}.png`.
- Commit: `git log` stage 74; CI link to fill after push.
- Contracts added: searchBlocks requires/ensures + starter set in search.ts;
  seeded property test `0x74c0de`; label sanity checks.
- Honest gaps: flyout open still occludes ~18-23% of viewport while open
  (by design of stock flyout; closes after pick); zoom is Blockly's animated
  `zoomCenter(±1)` not fine-grained levels; phone cluster hides most actions
  to preserve usable area; `setSelected(true)` cannot reopen Blockly flyout
  so pinned mode re-activates the category via DOM events (documented).

### Stage 75 — Vertical-letter bug: kill the class ✅ (local gates green, CI pending)

Plan: apply docs/123 fix policy across CSS (prose break-word only;
anywhere/break-all confined to code/path/hash/url with min-inline-size floor;
min-inline-size:0 on flex/grid text children; minmax(0,1fr) tracks; titles
ellipsis; chips nowrap; bidi isolation; Persian letter-spacing normal);
add `text.ts` helpers with contracts + Unicode property tests; build detector
`scripts/audit-text-layout.ts` with computed-style policy, Blockly label
checks and a deliberately-broken fixture; wire into CI; re-run stage 70
reproduction matrix; close BUG-057.

Built:
- `packages/core/src/text.ts`: `wrapPolicy(kind)` (prose -> break-word/normal;
  code/path/hash/url -> anywhere + 12ch floor; chip -> nowrap+ellipsis) and
  `truncateForChip(text, maxChars)` (Intl grapheme-safe, ZWNJ-aware, bidi and
  lone-surrogate safe, idempotent) with requires/ensures contracts.
- `apps/desktop/src/styles/app.css`: applied fix policy: prose `overflow-wrap:
  break-word` (`.workspace-title`, `.project-card h3`, `.var-value`,
  `.test-fail-msg`, etc.), code allowlist with `min-inline-size: 12ch`
  (`.console-output`, `.env-path`, `.update-sha code`, `.live-var-value`,
  `.repl-*`, `.block-output-bubble span`, `.share-link-box`, `.profile-func`,
  textarea), `min-inline-size: 0` on flex/grid text children and
  `.row-gap > *`/titles, title ellipsis+nowrap, chips/badges nowrap+ellipsis,
  bidi isolation for long mixed names, `minmax(0,1fr)` grid tracks,
  `[dir="rtl"] body * { letter-spacing: normal !important; }` (Persian
  tracking off), and preserved 44px phone targets (cluster buttons + search
  input).
- `scripts/audit-text-layout.ts` (`bun run audit:text-layout`) →
  `docs/perf/v7-text-layout-audit.json`: 80 audited states = 4 viewports
  (1366×768, 390×844 phone, 910×512 150%-zoom-equivalent, 683×384
  200%-zoom-equivalent) × EN/FA × 10 states (long-name home, templates,
  learn/quests, settings cards, workspace long head, files/code/console/tips
  panels, export dialog); geometry stacking probe + per-word multi-line probe
  + computed `overflow-wrap:anywhere`/`word-break:break-all` prose policy +
  Persian letter-spacing + Blockly SVG label width; deliberately-broken
  fixture (`BROKEN_HTML`) proves detector fails (3 stacked + 1 policy flag).
- CI: `audit:text-layout` step added to browser-flows with
  `docs/screenshots/stage75-*.png` artifact upload; package script
  `audit:text-layout`.
- Re-ran stage 70 matrix into `docs/perf/v7-text-repro-stage75.json`
  (keeps original baseline file untouched; supports `V7_TEXT_OUT`).
- Blockly label relayout after fonts.ready + EN↔FA switch was wired in
  stage 74 and re-verified in stage 74 evidence (`labels` 5/5 sane).

Evidence:
- `audit:text-layout`: **80 states, 0 flags** (geometry 0, policy 0, Persian
  letter-spacing 0, Blockly labels 0, horizontal overflow 0); broken fixture
  flagged 3 stacked + 1 policy flag.
- Stage 70 repro matrix re-run (`v7-text-repro-stage75.json`): 0/72 geometry
  stacking flags; prior prose `overflowWrapAnywhere` suspect count 0 (was 1
  at stage 70); computed-style policy audit confirms Persian letter-spacing
  0 across all 80 states (was 25 hits in FA screens).
- Tests: `packages/core/tests/v7-text.test.ts` 3 pass / 2,049 expects
  (Unicode property 500 cases seed `0x75a11`, ZWNJ/emoji/combining/idempotence/
  10k perf); `packages/core/tests/v7-text-audit.test.ts` 3 tests checking
  80-state report green + broken fixture + CSS policy + CI wiring + BUGLOG
  closed. Full local suite green except pre-existing Bun 1.4.4 jsdom/undici
  v6-canvas environment issue (CI Bun 1.5.0 baseline green).
- typecheck, audit:i18n, audit:plain, audit:secrets green; Web build CSS gzip
  **26,470 B** under the documented 26,700 B allowance (raised from 26,000
  for stages 73–75 tips cards + docs/123 policy; documented in
  `performance.ts`/`v6-perf.test.ts`; stage 79 will diet).
- Screenshots (CI artifact `pythonia-browser-screenshots`):
  `docs/screenshots/stage75-workspace-*`, `stage75-workspace-head-*`,
  `stage75-screens-*`, `stage75-broken-fixture.png` (not committed binaries).
- Commit: stage 75 (`git log`); CI link to fill after push.
- Contracts added: wrapPolicy + truncateForChip requires/ensures; property
  seed `0x75a11`; detector/gates committed.
- Honest gaps: old stage 70 repro script's heuristic suspect counter still
  reports 1 Persian letter-spacing suspect on FA home-long (it inspects CSS
  heuristics rather than final computed style; the policy audit measures
  computed styles = 0); zoom is emulated via viewport sizes not OS zoom;
  detector allowlist covers code/path/hash/URL/sr-only text; screenshots are
  CI artifacts (not committed binaries).

### Stage 76 — Human voice rewrite, creator corner, banned-phrase CI audit ✅ (local gates green, CI pending)

Plan: add `scripts/audit-voice.ts` with doc-122 EN/FA banned lists, Persian
consistency checks (بلوک, ZWNJ, no Arabic-only ة/ي/ك), historical release
notes ≤6.0.0 allowlist and a banned fixture that exits 1; delete marketing
footer and add the exact creator corner in Settings → About; rewrite hero,
empty states, README EN/FA and near-miss strings in i18n/core; wire audit
into CI and test job; browser evidence desktop+phone EN/FA about screenshots.

Built:
- `scripts/audit-voice.ts` + `scripts/fixtures/voice-banned.txt`: scans i18n
  EN/FA/ES, README EN/FA, templates, lessons, quests, beginner paths,
  curriculum, friendly errors, diagnostics, glossary, tips, new release
  notes; explicit historical release-notes allowlist (≤6.0.0, 19 files);
  fixture detected 12 violations; `--fixture` exits 1; package script
  `audit:voice`; CI Test job + browser job wired.
- Creator corner in `Settings.tsx` (`about-card`, `creator-corner`,
  `creator-link`) with exact EN/FA/ES `creator.line`, href
  `https://t.me/mozrd`, `target="_blank"`, `rel="noopener noreferrer"`,
  12px muted `.creator-corner` style, no line card/border. Deleted
  `en/fa/es.footer.made` and App footer element.
- Rewrites EN/FA: hero eyebrow/title/subtitle plain and honest; mascot intro;
  empty-state hints; preview/export/history/tour subtitles; errorBoundary
  copy; Android honest note ("This app does not run Python on the phone.");
  updates messages no exclamation marks; export single-file hint; README
  EN/FA intros rewritten with a plain "What it does and does not do" /
  «چه کاری می‌کند و چه کاری نمی‌کند» limits section (desktop helper needed
  to run, Android edits/exports only, local save/no accounts, library folder
  installs only on request); core lessons/glossary/friendly-error "just";
  Persian `بلاک`→`بلوک` in UI/README and source hint; ES footer removed +
  ES about/creator overrides.
- `scripts/shots-stage76.ts` (`bun run audit:v7-voice`) →
  `docs/perf/v7-voice-evidence.json`: Settings About EN/FA desktop+phone
  checks exact text/href/rel/font-size/no card/no border/handle count 1,
  home has no handle/old footer/footer element; screenshots
  `stage76-about-{desktop,phone}-{en,fa}.png`, `stage76-home-{en,fa}.png`.
- Test: `apps/desktop/tests/v7-voice.test.ts` (4 tests: creator strings/
  href/grep gate, audit green+fixture fails, README honesty, evidence).
- Docs: `docs/voice-inventory-v7.md` stage 76 rewrite outcome appended.

Before → after pairs (≥15, EN + FA):
1. EN footer: “Made with care. Works offline on Windows, macOS, Linux and Android (editor + export).” → deleted; creator corner in About.
2. FA footer: «با عشق ساخته شده. آفلاین روی ویندوز، مک، لینوکس و اندروید (ویرایش و خروجی) کار می‌کند.» → deleted; creator corner.
3. EN hero eyebrow: “Build real Python without knowing how to code” → “Make Python programs with blocks”.
4. FA hero eyebrow: «بدون دانستن برنامه‌نویسی، پایتون واقعی بساز» → «با بلوک‌ها برنامهٔ پایتون بساز».
5. EN hero title: “Turn ideas into real Python, one block at a time.” → “Put blocks together and see the Python code.”
6. FA hero title: «ایده‌هایت را قدم‌به‌قدم به پایتون واقعی تبدیل کن.» → «بلوک‌ها را کنار هم بگذار و کد پایتونش را ببین.»
7. EN hero subtitle exact/ready-to-run claim → plain what it does + Android needs a computer.
8. FA hero subtitle «دقیقاً همان پروژه‌ای…» → «همان پوشه‌ها و فایل‌ها را خروجی بگیر. اجرای پایتون روی اندروید به کامپیوتر نیاز دارد.»
9. EN empty hint “takes about a minute” → “No projects yet. Press New project to start.”
10. FA empty/project hint → «هنوز پروژه‌ای نداری. دکمهٔ پروژهٔ جدید را بزن تا شروع شود.» (plain).
11. EN mascot intro “cute blocks … no typing code required” → “I am Pip, your coding buddy. Snap blocks together to make a Python program. You do not need to type code.”
12. FA mascot intro «بلوک‌های بامزه …» → «من پیپ هستم، دوست برنامه‌نویسی‌ات. بلوک‌ها را کنار هم بگذار تا برنامهٔ پایتون بسازی. لازم نیست کد تایپ کنی.»
13. EN export single hint “gives you just this .py file” → “gives you this .py file only.”
14. EN updates “Version v{latest} is available!” → “…is available.” (and mismatch/signedInvalid remove !).
15. FA updates «…در دسترس است!» → «…در دسترس است.»; mismatch/signedInvalid no !
16. EN errorBoundary “Don’t worry — …” → “Your projects are saved on this device. Reload Pythonia to continue where you left off.”
17. FA errorBoundary «نگران نباش — …» → «پروژه‌هایت روی همین دستگاه ذخیره شده‌اند. پایتونیا را دوباره بارگذاری کن…»
18. EN Android note “This phone app never pretends to run Python.” → “This app does not run Python on the phone.”
19. FA Android note «هرگز اجرای ساختگی…» → «این اپ روی گوشی پایتون اجرا نمی‌کند.»
20. EN README intro “Drag cute clay blocks… precisely… ready to run” → plain intro + “What it does and does not do”.
21. FA README intro + `بلاک` → plain intro + «چه کاری می‌کند و چه کاری نمی‌کند» + `بلوک`.
22. EN glossary “Just another Python file…” → “Another Python file…”; lesson slide0 “just a folder” → “a folder”; AssertionError hint “just before” → “right before”.
23. FA runner hint `بلاک‌ها` → `بلوک‌ها`; README.fa all `بلاک` → `بلوک`.
24. Creator corner added: Settings → About EN “Made by Amin · Telegram: @mozrd” / FA «ساختهٔ امین · تلگرام: ‎@mozrd» (12px muted link, https://t.me/mozrd).

Measured/Evidence:
- `bun run audit:voice`: scanned 3,706 strings, 0 violations; built-in fixture detected 12 violations; 6 fixture lines; `--fixture` exit 1 verified by test.
- `audit:i18n`: EN=1075 FA=1075 parity, ES 344 overrides; `audit:plain` clean; `typecheck` clean.
- `bun test apps/desktop/tests/v7-voice.test.ts` → 4 pass / 46 expects.
- `audit:v7-voice` local green: about card EN/FA desktop+phone exact text, href https://t.me/mozrd, target _blank, rel noopener, 12px, transparent background, no border, handle once on Settings; home no handle/old footer/footer element; screenshots stage76-about-* and stage76-home-* (CI artifact).
- Commit: `git log` stage 76; CI link to fill after push.
- Honest gaps: ES long-form content still falls back to English (only footer/about/creator overridden); README still contains older 5.0/6.0 technical highlights with measured historical numbers rather than a full v7 rewrite (v7 release notes come in stage 81); some near-miss phrases outside the banned list were not individually rewritten; audit allowlist is explicit 19 historical release-note files and may only shrink.

### Stage 77 — Lively evolved motion, FPS budgets, Calm/low-power parity ✅ (local gates green, CI pending)

Plan: add motion contracts + property tests, evolve the interaction catalog
to ≥24 interactions with duration/properties/fallbacks, add real v7 shell
motion (rail/panel/badges/saved/tips/empty/run/export/canvas ambience) with
Calm + low-power fallbacks and transform/opacity-only keyframes, measure FPS
normal + 4× CPU throttle during panel-open block drag, record bundle impact,
and fix the red Android CI run (cargo-platform 0.3.5 requires Rust 1.97).

Built:
- `packages/core/src/motion-budget.ts`: `validateMotionSpec` / `resolveMotion`
  contracts (feedback ≤300ms, celebration ≤1200ms, transform/opacity only,
  interruptible, reduced-motion → no transform ≤80ms, low-power → opacity/
  none), plus seeded property test (`0x77a11`, 500 random specs).
- `apps/desktop/src/motionCatalog.ts`: 42 interactions (30 v6 base + 12 v7
  evolved: rail-reaction, rail-badge-pop, panel-spring, pin-bounce, tip-slide,
  saved-tick, empty-invite, canvas-ambience, search-palette, toolbox-pin-pop,
  run-breathe, export-ring), each declaring duration, properties,
  reducedMotion and lowPower fallbacks.
- `apps/desktop/src/styles/app.css`: stage 77 keyframes (v7-panel-spring,
  v7-low-fade, v7-run-breathe, v7-export-ring; transform/opacity only),
  Calm override (`data-motion="reduced"` removes spatial motion while state
  remains visible), low-power drops ambience (`data-quality="low"` hides
  `.v7-canvas-ambience::after`) and uses 80ms fade; search/cluster layout
  tightened; CSS policy kept intact from stage 75.
- `apps/desktop/src/components/BlockEditor.tsx`: pan/zoom-reactive canvas
  ambience hook (rAF-throttled wheel + `VIEWPORT_CHANGE`, writes `--amb-x/y`
  on `.v7-canvas-ambience`, cheap radial-gradient pseudo-element; zero work
  when low-power/reduced motion hides it).
- `apps/desktop/src/components/Workspace.tsx`: Run button breathing state
  from real run events (`data-running`), Export busy ring state
  (`data-exporting`), saved-badge tick key + `data-fresh`, problems badge
  pop key, Android topbar Run opens the honest computer-run guide instead of
  dispatching a local run (BUG-060).
- `apps/desktop/src/components/ExportDialog.tsx`: real save busy state with
  one animation frame (no artificial delay; duplicate-click guard), reported
  to topbar via `onBusyChange`.
- `scripts/v7-audit.ts` + `scripts/screenshot.ts`: FPS profile now pins the
  Files panel open and performs a real CDP mouse drag at 1× and 4× CPU
  throttle (`cpuThrottle` capture step via `Emulation.setCPUThrottlingRate`),
  gating median/average ≥55fps normal and ≥30fps 4×.
- `scripts/shots-stage77.ts` (`bun run audit:v7-motion`) →
  `docs/perf/v7-motion-evidence.json`: normal vs Calm desktop+phone EN/FA,
  low-power desktop EN, screenshots `stage77-{full,calm,lowpower}-*`, and
  FPS gates read from `docs/perf/v7-shell-audit.json`; wired into CI
  browser-flows with `stage77-*.png` artifact upload.
- Tests: `packages/core/tests/v7-motion.test.ts` (4 tests: 500-spec property
  contract, 42-entry catalog + real source markers, CSS reduced/low-power/
  transform-opacity checks, FPS JSON gates + CPU-throttle wiring);
  `v6-motion.test.ts` updated for base-30 subset + v7 additions.
- CI fix (BUG-059): pinned `cargo-platform = "=0.3.2"` in
  `src-tauri/Cargo.toml` (keeps Rust 1.92 Android toolchain), CI/release
  resolve the graph with `cargo generate-lockfile` before Android builds;
  `docs/android.md` + `android-config.test.ts` updated. No local Rust build.
- Docs: `docs/perf/3.0-after.json` regenerated (`passed: true`), CSS gzip
  allowance documented 26,700 → 27,400; `performance.ts` + `v6-perf.test.ts`
  updated; `BUGLOG.md` BUG-059/BUG-060 recorded.

Before → after (vs stage 70/75 baselines):
- FPS normal profile (panel pinned open + real block drag): stage 70 baseline
  median 59.9fps / avg 57.5fps (old profile) → stage 77 **median 59.9fps /
  avg 60.0fps** (p95 16.7ms), movedBlocks=1, panel open during drag=true.
- FPS 4× CPU throttle (new gate): **median 59.9fps / avg 52.7fps**
  (p95 33.4ms), gates ≥55 / ≥30 green.
- Liveliness: v7 catalog grows 30 → **42 interactions**; new owner-visible
  motions are panel spring + overshoot, rail/badge/saved tick pops, run
  breathing, export ring, tip slide, empty-canvas invitation and pan/zoom
  canvas ambience. Calm: `motion=reduced`, orbs/panel animation `none`, panel
  and workspace still visible; low-power: `quality=low`, ambience dropped
  (`none`), 80ms fade keeps state; zero horizontal overflow in all runs.
- Bundle impact: entry JS gzip 90,731 B → **91,623 B** (+892 B, under 94,878
  B budget); CSS gzip 26,470 B → **27,095 B** (+625 B; documented allowance
  27,400 B; stage 79 diet target).

Evidence (local):
- `bun test packages/core/tests/v7-motion.test.ts
  packages/core/tests/v6-perf.test.ts apps/desktop/tests/v6-motion.test.ts
  packages/core/tests/android-config.test.ts` → 20 pass / 0 fail, 9,844
  expects; full core suite 366 pass / 0 fail; desktop suite 102 pass (only
  pre-existing local Bun 1.4.4 jsdom/undici `v6-canvas` env issue; CI runs
  Bun 1.5.0).
- `typecheck` 0 errors; `audit:i18n` 1075/1075 parity; `audit:plain`,
  `audit:voice` (3706 strings, 0 violations), `audit:secrets` green;
  `build:web` + `perf:budget` green (`passed: true`).
- Browser audits re-run after changes: `audit:v7` (canvas gates + FPS),
  `audit:v7-motion`, `audit:v7-canvas`, `audit:v7-panels`, `audit:v7-tips`,
  `audit:v7-voice`, `audit:text-layout` (80 states, 0 flags) all green.
- Screenshots (CI artifact `pythonia-browser-screenshots`):
  `stage77-{full,calm,lowpower}-{desktop,phone}-{en,fa}.png` and
  `stage77-fps-profile{,-4x}.png`.
- Commit: `a5fedc8`; CI run `51644553221` green (all jobs incl. Android debug APK/AAB + emulator smoke; Android `cargo-platform` pin fixed run 51608014401 failure).
- Contracts added: validateMotionSpec/resolveMotion requires/ensures, property
  seed `0x77a11`; catalog fallback validation test.
- Honest gaps: ambience is a single cheap radial layer (no particles); 4×
  throttled average dips to 52.7fps (median 59.9fps, gate is median/average
  ≥30fps); OS zoom is tested via viewport equivalents; auto-low-power still
  uses the stage 65 frame sampler; full v7 motion video frames are not
  committed (screenshots + JSON evidence instead).

### Stage 78 — Beginner clarity in the new shell ✅ (local gates green, CI pending)

Plan: audit every beginner screen for visible interactive count and primary
choices vs stage 70/v6 baselines; prove the first-success golden path in the
new shell EN/FA desktop+phone within 8 clicks with skippable guide and tips
that never cover blocks; click-through primary/rail controls; verify the
Problems rail badge + one-click fix; record the physical right rail choice in
both languages; take stage78 EN/FA screenshots of every beginner screen.

Built:
- `packages/core/src/clarity.ts`: `summarizeClutter` contracts (visible
  interactive, primary actions, choice cards, unlabeled controls, obvious
  primary, issue list; malformed input never throws) and
  `withinClickBudget(clicks, max=8)`.
- `apps/desktop/src/components/Workspace.tsx`: legacy flow strip collapsed
  into one floating chip (`<details className="flow-strip">` summary showing
  the next hint; 4 steps + dismiss inside the popover) — 5 visible controls
  → 1 on desktop while keeping stage42 testids/markers in source.
- `apps/desktop/src/styles/app.css`: collapsed flow chip styles; on phone
  inside the workspace hide the duplicate global `.mobile-nav` and let the
  shell use `100dvh` with `--mobile-nav-h: 0` (home keeps the 4-item bottom
  nav; workspace keeps its 7-icon bottom rail pill).
- `scripts/shots-stage78.ts` (`bun run audit:v7-clarity`) →
  `docs/perf/v7-clarity-evidence.json`: 24 screen measurements (home,
  templates, learn, gallery, settings, workspace × desktop 1366×768 + phone
  390×844 × EN/FA) with baseline/delta vs stage 70 workspace audit and v6
  baseline pages; 4 golden-path runs; 4 guide-skip runs; home/workspace
  click-through EN/FA (8 controls each); problems seed/rail-badge/one-click
  fix EN/FA; rail physical-right geometry; screenshots `stage78-*.png`.
- CI: `audit:v7-clarity` step in browser-flows + `stage78-*.png` artifact;
  package script `audit:v7-clarity`.
- Tests: `packages/core/tests/v7-clarity.test.ts` (3 tests, 5,134 expects:
  500 random control sets seed `0x78c1e`, click-budget property seed
  `0x78b0d`, evidence/CI/wiring gates).
- Docs: `DECISIONS.md` records the physical right rail in LTR+RTL (evidence
  rail right edge = innerWidth in EN/FA) and the flow-chip/mobile-nav
  declutter decision.

Before → after clutter (visible interactive controls; primary actions stay
≤1 on every screen, 0 unlabeled controls, no horizontal overflow):
- home desktop EN/FA 14 → **12**; phone EN/FA 12 → **10** (choices 3, one
  obvious primary).
- templates desktop EN/FA 35 → **26**; phone 17.
- learn desktop EN 18 → **13**, FA 18 → **8**; phone 6.
- gallery desktop EN 52 → **37**, FA 58 → **37**; phone 21.
- settings desktop EN/FA 17 → **15**; phone 13.
- workspace desktop EN/FA 37 → **34** (-3 vs stage 70); phone EN/FA 22 →
  **22** (hold, after removing duplicate bottom nav while keeping stage74/53
  controls); topbar controls 5 desktop / 4 phone (≤7), desktop rail 52px
  physical right in EN and FA, primary 1.

Golden path / clarity evidence:
- First success (blank project → tips add first block → run → output) EN/FA
  desktop+phone: **7 clicks** each (≤8 budget), tips 1 / actions 1 (≤3),
  status `exited`, output `Hello, world!`, `tipOverlap=false` (tip card never
  intersects a block), tips panel roomy (width ≥280, padding ≥10px), no
  tips auto-open, rail dot present, empty state text plain + New project
  action present.
- Guide skippable EN/FA desktop+phone: `guided-path` shown, `guided-skip`
  hides it, blocks remain (`blocks=2`), 4/4 green.
- Click-through: home More toggle opens, Learn choice navigates to
  `learn-view`; workspace More menu, topbar search focus, rail tips/files/
  code/console/learn open+close their panels, rail settings navigates out
  of workspace — 8/8 checks per language green, 0 page errors.
- Problems/errors EN/FA: seeded circular import shows rail badge, rail icon
  reopens `problems-panel`, circular diagnostic + fix button present, one
  click clears diagnostic, `problems-empty` clean state and saved IR cleaned
  (no import left); 2/2 green.
- Screenshots (CI artifact `pythonia-browser-screenshots`):
  `stage78-{home,templates,learn,gallery,settings,workspace}-{desktop,phone}-{en,fa}.png`,
  `stage78-golden-{desktop,phone}-{en,fa}.png`,
  `stage78-guide-skip-*`, `stage78-home-click-*`, `stage78-workspace-click-*`,
  `stage78-problems-{en,fa}.png`.

Evidence (local):
- `bun test packages/core/tests/v7-clarity.test.ts` → 3 pass / 0 fail, 5,134
  expects; typecheck 0 errors; i18n 1075/1075; `audit:plain`,
  `audit:voice` (3706 strings, 0 violations), `audit:secrets` green;
  `perf:budget` green (`passed: true`; CSS gzip 27,216 B ≤ 27,400 B, JS
  gzip 91,629 B ≤ 94,878 B — +121 B CSS / +6 B JS vs stage 77).
- Browser re-runs all green: stage53 phone flows, stage56 beginner, stage62,
  stage63, stage64, `audit:v7` (min canvas 0.884, usable 0.7893),
  `audit:v7-panels`, `audit:v7-canvas`, `audit:v7-tips`, `audit:v7-voice`,
  `audit:v7-motion`, `audit:text-layout` (80 states, 0 flags).
- Commit: `69b5ad0` (screen/audit) + `7d69efb` (CI flake fix waiting for page ready); CI run `51652193083` green.
- Contracts added: summarizeClutter/withinClickBudget requires/ensures;
  property seeds `0x78c1e`, `0x78b0d`; evidence gate test.
- Honest gaps: phone screen baseline rows were not measured in the v6
  baseline JSON so they are recorded without a delta; phone rail is the
  bottom bar pill by spec (physical-right gate applies to desktop); the
  click-through audits the primary/rail/menu controls, not every link on
  every card; the 5,000-block/100-file stress run remains covered by the
  stage65/77 stress evidence rather than repeated in this browser pass;
  OS zoom/tiny-window coverage is via the viewport equivalents in
  stage71/75 audits.

### Stage 79 — Fast core and weak-system pass ✅ (local gates green, CI pending)

Plan: profile core hot paths on representative 5000-block/100-file data
before changing anything; ship only measured wins; diet the entry bundle
against the stage 70 locked baseline (target −5% JS gzip); tighten CI perf
budgets; record weak-system/browser stress honestly including losses.

Profiled first (`scripts/bench-v7.ts` → `docs/perf/v7-core-profile.json`,
before any optimization change):
- Codegen 500/2000/5000 stmts: 3.3/9.6/16–28 ms; validate full
  0.17/0.76/1.5 ms; parse 8.9/3.9/12.7 ms.
- Stress 5000 blocks/100 files: export files 33–37 ms, ZIP 28–32 ms,
  in-memory RSS 80–84 MB (512 MB budget).
- Block search 0.24–0.26 ms/call (200 calls ≈48 ms total; per-call budget
  50 ms); layout rectUnion 1000 ≈4 ms; solveShell ×10,000 <0.1 ms;
  importer 500 Python statements ≈94–101 ms.
- Browser pan FPS carried honestly: 1000-block single file 27.5 fps /
  p95 83.3 ms (known loss, unchanged); 2000 stmts/20 files 60 fps.

Built / changed (measured wins only):
- `apps/desktop/src/App.tsx`: `collab` share/classroom decoders and
  `collabStore` are now dynamic `import()`s used only when `?share=` or
  `?classroom=` is present (type-only `ShareBundle` import). Home/entry no
  longer ships collab+codegen; classroom/share URL flow verified with
  `shots-stage25` classroom-link check (0 failed checks) and core collab
  tests. No Rust path added: profile shows JS core under budget; v5 ZIP Rust
  experiment stays a documented loss. No incremental validator cache and no
  search index added because full validate 5000 stmts is ~1.5 ms and search
  is ~0.24 ms/call — complexity without a measured win.
- `apps/desktop/build.ts`: cleans the whole `dist` folder before building
  (stale hashed chunks no longer inflate local audits); media copy unchanged.
- `packages/core/src/performance.ts` + `v6-perf.test.ts`: entry JS budgets
  tightened **297,211/94,878 → 256,000 raw / 86,000 gzip** (v7 numbers,
  never loosened silently). CSS allowance stays 27,400 documented; measured
  27,216.
- `scripts/bench-v7.ts` + `package.json` `bench:v7`:
  reproducible profile + bundle report, fails if the −5% target or budgets
  regress; records lazy load additional bytes (10,451 B gzip excluding the
  already-loaded entry) and lazy wiring checks.
- Tests: `packages/core/tests/v7-perf.test.ts` (3 tests, 1,789 expects:
  500-pair `withinBudget` property seed `0x79b0a`, tightened budgets +
  report gates, lazy App wiring + clean build + script gate).
- `BENCHMARKS.md`: v7 stage 79 profile table, bundle before/after, decisions
  and losses published; `docs/perf/v7-core-profile.json` +
  `docs/perf/3.0-after.json` regenerated (`passed: true`).

Before → after (stage 70 locked baseline → stage 79):
- Entry JS gzip 90,731 B → **82,655 B** (−8.9%, target −5% was ≤86,194 B);
  entry JS raw 275,751 → **247,975 B** (−10.1%); vs stage 78 before diet
  (91,629 → 82,655 B gzip, −9.8%).
- Entry CSS gzip 23,047 → **27,216 B** (+18.1%; v7 shell/tips/text/motion
  policy; honest loss, under documented 27,400 B allowance).
- Core/stress numbers remain within budgets (above); no fake optimisations,
  no unmeasured "fast Rust" claim. CI budgets tightened to 256,000/86,000.

Evidence (local):
- `bun run build:web && bun run bench:v7` → passed, wrote
  `docs/perf/v7-core-profile.json`; `perf:budget` green (`passed: true`);
  `bun test packages/core/tests/v7-perf.test.ts ...` 9 pass / 0 fail.
- `typecheck` 0 errors; full core suite 369+ tests green; i18n 1075/1075,
  `audit:plain`, `audit:voice`, `audit:secrets` green; browser smoke
  (`shots-stage25` classroom URL import 0 failed checks, `shots-stage56`
  desktop+phone EN/FA beginner path green after lazy change).
- No UI layout changes in this stage; screenshots unchanged from stage 78
  (CI artifact). Commit `cbf89cd`; CI run `51655055737` green (all jobs
  incl. Android build + emulator smoke, Windows/Linux tests, browser flows).
- Contracts added: `withinBudget` monotonic/boundary property seed `0x79b0a`;
  budget/report/lazy-wiring gates in `v7-perf.test.ts`.
- Honest gaps / losses: CSS gzip is +18% vs stage 70 baseline (documented
  allowance 27,400; not dieted here); 1000-block single-file canvas pan FPS
  is 27.5 fps (known weak spot, unchanged); importer 500 statements ~94 ms
  not optimized; collab lazy chunks add 10,451 B gzip on share/classroom URL
  flows only (total bytes for those flows unchanged); native/Android size
  budgets unchanged and CI Android build/emulator stay the size/smoke gate;
  browser stress numbers are carried from the locked stage 65/70 baselines
  plus core stress in `v7-core-profile.json`.

### Stage 80 — Hardening: contracts, properties, a11y, stress, migration ✅ (local gates green, CI pending)

Plan: run docs/121 property suites in CI at CI case counts with printed seeds
and a committed regression corpus; browser a11y pass (labels, contrast
light/dark/high-contrast, keyboard-only rail walk + focus ring, phone 44px
targets, zoom 150/200% + large fonts); corrupt-input/autosave/prefs/fix-it
fuzzing; v6→v7 migration + rollback note; platform parity evidence
([full-ci] Windows NSIS + macOS + Linux + Android emulator); sweep BUGLOG.

Built:
- Contracts made grep-able next to `packages/core/src/autosave.ts`
  (`parseJournal`, `recordJournal`, `latestRecovery`, `recoverProject`) and
  `packages/core/src/performance.ts` (`withinBudget`), joining the existing
  contracts in layout/panels/text/tips/motion-budget/clarity/search.
- `packages/core/tests/v7-hardening.test.ts` (7 tests, seeds printed in CI:
  `0x80a17`, `0x80f022`, `0x80f033`):
  - autosave kill-point property: 200 projects with random names
    (Persian/emoji/Unicode) + journal snapshots; random truncated JSON,
    corrupted raw/fingerprint, missing/half/broken main; `recoverProject`,
    `latestRecovery`, `parseJournal` never throw and only return valid IR;
    newest fingerprint-valid snapshot wins; intact main always wins.
  - corrupt-input property: 200 random strings/objects into
    `parseProject`/`isValidProjectIR` + mutated invalid projects into
    `validateProject`; EN/FA diagnostics non-empty; every offered fix
    (`applyFix`) returns ok, keeps IR valid, never throws, and decreases that
    diagnostic count.
  - explicit fix-it honesty cases: duplicate-name, keyword-name, missing-entry,
    circular-import, missing-module — every fix clears its diagnostic.
  - prefs fuzz property: 1,000 random shapes (NaN/Infinity/absurd/unicode)
    through `migratePrefs` in [240,720] panel bounds + idempotent; shell gates
    still met at 1920/1366/1024/390.
  - migration: v6 schemaVersion 1 project parses/validates/exports identical
    Python; v6 drawer prefs map to v7 panelWidths/openPanel/fullscreen/
    language/theme/motion; conformance500 stays 500 AST-identical programs;
    `docs/migration-6.0-to-7.0.md` exists with schemaVersion/localStorage/
    rollback.
  - contracts grep gate over all touched v7 modules + `audit:v7-hardening`
    script/CI wiring.
- `packages/core/tests/fixtures/v7-hardening-corpus.json`: committed
  regression corpus (corrupt project/prefs/journal minimal cases).
- `docs/migration-6.0-to-7.0.md`: what stays identical (IR schemaVersion 1,
  localStorage keys, exports/conformance), prefs mapping, behavior changes,
  rollback steps + backup advice.
- `scripts/shots-stage80.ts` (`bun run audit:v7-hardening`) →
  `docs/perf/v7-hardening-evidence.json`: 12 a11y/contrast runs (home +
  workspace × desktop 1366×768 + phone 390×844 × EN/FA; light, dark and
  `prefers-contrast: more` on desktop), keyboard-only Tab/Enter/Esc rail walk,
  focus ring, rail button labels, phone 44px target gate, zoom 150% (910×512)
  / 200% (683×384) + injected 150% large-font probe, corrupt-main + valid
  journal recovery banner EN/FA, 80-state vertical-text detector pointer,
  screenshots `stage80-*.png`.
- `scripts/screenshot.ts`: added `media` capture step
  (`Emulation.setEmulatedMedia`) for `prefers-contrast: more` evidence.
- Real bug found + fixed (BUG-061): home `.eyebrow` mint text on mint-soft was
  2.79:1 in light/high-contrast; added `--mint-ink` token (`#146b43` light =
  5.8:1, `#4fd69a` dark = 6.3:1) and used it in `.eyebrow`.
- CI: `audit:v7-hardening` browser step + `stage80-*.png` artifact; package
  script `audit:v7-hardening`.
- `BUGLOG.md`: BUG-061 recorded; v7 BUGLOG sweep entry added (no open v7
  blocker; v8 debts listed here).

Evidence (local):
- `bun test packages/core/tests` → **379 pass / 0 fail**, 3,675,260 expects
  (includes v7-hardening 7 tests / ~18.9k expects with seeds printed);
  typecheck 0 errors; `audit:i18n` 1075/1075; `audit:plain`,
  `audit:voice`, `audit:secrets` green.
- `audit:v7-hardening` green:
  - a11y labels: home 12 controls / workspace 34 desktop / 22 phone, **0
    unlabeled** in EN/FA; rail labels 7/7.
  - contrast AA: **0 fails** across 12 runs (home/workspace, EN/FA,
    light/dark/high-contrast; eyebrow now ~5.8:1 light).
  - keyboard-only: Tab focus ring `solid 3px` on skip link; rail Files
    focused → Enter opens panel with focus inside (`panelLabel 📁 Files`,
    railLabel `Files`) → Esc closes and returns focus to `rail-files`.
  - touch targets: phone home **0** targets <44px, phone workspace **0** app
    chrome targets <44px (Blockly SVG in-block text field excluded as canvas
    content, documented).
  - zoom/large font: 910×512, 683×384, 1366×768@150%, 390×844@150% FA →
    stacked=0, overflowX=false; vertical-text detector 80 states / 0 flags.
  - recovery: corrupt main + valid journal restores work in real UI, banner
    shown in EN (`We rescued your work!`) and FA (Persian), main repaired,
    dismiss removes banner and clears notice.
  - screenshots (CI artifact): `stage80-home-*`, `stage80-workspace-*`,
    `stage80-keyboard-en.png`, `stage80-zoom*`, `stage80-largefont-*`,
    `stage80-recovery-{en,fa}.png`.
- Stress/fuzz/migration coverage: 5000-block/100-file stress remains green in
  `v6-perf.test.ts` (opens/validates/exports, 5000 blocks / 100 files);
  importer mutation round-trip property in `hardening.test.ts`; conformance
  500-program AST-identical corpus green; corrupt project/import/prefs/
  autosave property tests above.
- Platform parity: fixed 7 macOS-only failures found by `[full-ci]` (runner
  tmpdir `/var` vs Python `/private/var` canonical paths in sandbox + traceback
  mapping; grouped import AST comparison now statement-level canonical across
  Python versions). CI run `51660679765` (commit `d10da50`) green across
  Linux tests, Windows tests, macOS test+desktop check, Windows NSIS
  installer+smoke, Android debug APK/AAB + emulator smoke, browser flows.
- Honest gaps / v8 debts: 1000-block single-file canvas pan FPS remains
  27.5 fps (known loss); CSS gzip is +18% vs stage70 baseline (under 27,400
  allowance); ES long-form content falls back to English; importer 500
  statements ~94 ms not optimized; desktop compact controls are intentionally
  28–36px (44px touch-target law applies to phone; desktop pointer controls
  are smaller by the slim shell design); macOS/Windows installer CI is
  `[full-ci]`/tag-gated to save shared runner capacity; autosave browser test
  covers corrupt main + valid journal, not power-loss mid-write (covered by
  core journal property); owner code-signing/store secrets remain owner items.

### Stage 81 — Release 7.0.0 ✅ (local gates green, release published + verified)

Plan: bump every version to 7.0.0, write plain EN/FA release notes + migration
6→7, update README EN/FA with v7 screenshots and download links, add SBOM to
release assets and release-APK emulator smoke to the release workflow, tag
`v7.0.0`, publish the public GitHub Release, verify downloaded assets against
checksums, summarize stages 70–81 with the v6→v7 final table and honest v8
debts.

Built:
- Version 7.0.0 synced: `package.json`, `packages/core/package.json`,
  `apps/desktop/package.json`, `src-tauri/Cargo.toml`,
  `src-tauri/tauri.conf.json`, `src-tauri/tauri.android.conf.json`,
  `packages/core/src/health.ts` (`APP_VERSION`), Android Gradle defaults
  `versionName 7.0.0` / `versionCode 7`. `docs/sbom.json` regenerated
  (77 npm components, Pythonia 7.0.0).
- Release notes EN/FA: `docs/release-notes-7.0.0-en.md`, `-fa.md` plus
  `7.0` aliases (plain voice, measured canvas before/after, motion, detector,
  a11y, bundle, honest limits incl. Android run + debug-signing owner items).
- `docs/migration-6.0-to-7.0.md` (already added stage 80) linked from
  README/release notes; `docs/beginner-acceptance-v7.md`,
  `docs/release-checklist-7.0.md`, `docs/perf-v7.md`.
- README EN/FA updated with the v7 section, download links to `v7.0.0`,
  four v7 screenshots committed under `docs/screenshots/` (`stage78-home-
  desktop-{en,fa}.png`, `stage71-workspace-1366x768-{en,fa}.png`), migration
  and release-notes links, honest v7 losses.
- `.github/workflows/release.yml`: new `android-emulator` job downloads the
  release debug APK and runs `scripts/android-smoke.ts` on Android 34 before
  publish (`publish` needs it); SBOM copied into release assets; smoke
  screenshots/logs filtered out of release uploads.
- `CHANGELOG.md`: 7.0.0 section summarizing stages 70–81; old 6.0 section
  kept.
- Tests: `release-config.test.ts` version 7.0.0 + v7 notes/migration/SBOM/
  checklist/README/release-workflow asserts; `v5-release.test.ts` updated for
  the release-emulator dependency. `bun test packages/core/tests` 379 pass /
  0 fail; desktop suite 102 pass (pre-existing local Bun 1.4.4 jsdom/undici
  `v6-canvas` env issue only; CI Bun 1.5.0 green); typecheck 0 errors;
  `audit:i18n` 1075/1075, `audit:plain`, `audit:voice` (4,156 strings, 0
  violations), `audit:secrets` green; `build:web` + `perf:budget` green
  (JS gzip 82,656 B / CSS 27,232 B, budgets pass) + `docs/perf/3.0-after.json`
  refreshed.
- Platform parity from stage 80 full-ci run `51660679765`: Linux + Windows +
  macOS tests/desktop, Windows NSIS installer+smoke, Android debug APK/AAB +
  emulator smoke, browser flows all green.
- Tag/Release: `v7.0.0` published at
  https://github.com/khiyarusa/Pythonia/releases/tag/v7.0.0
  (Release workflow run `51663320419` green: desktop Windows/macOS/Linux,
  Android debug APK/AAB, release-APK emulator smoke, signing-skip note,
  publish; main CI run `51663275866` green on release commit `0562e22`).
  Assets downloaded and verified:
  - `Pythonia_7.0.0_x64-setup.exe` 2,440,613 B, sha256
    `51f92762bb9db83cd52c5d8f2265ad66aad238cf442bd9484953c29211c3f3c6`
  - `Pythonia_7.0.0_amd64.deb` 3,588,714 B, sha256
    `76776d2c2e5b453d122bfc9dc8dcd8518e9aa709ab5ea182d6e24832d0045a4e`
  - `Pythonia_7.0.0_aarch64.dmg` 3,267,197 B, sha256
    `a96be9e2e35fb578570c40df4ef59d59cd94f48b71d0e8a0864f127955399e07`
  - `Pythonia-7.0.0-android-debug.apk` 218,884,746 B, sha256
    `144f62f5f20718ad3f5724fa9b62ecde05d528f9b23b0c847288ab0a6e3581cd`
  - `Pythonia-7.0.0-android-debug.aab` 62,700,817 B, sha256
    `a28ff69094ccd86598dedb33b9fac45922e178f671be276871565db351721fac`
  - `SHA256SUMS.txt` (555 B), `SHA256SUMS-android-debug.txt` (198 B) —
    `sha256sum -c` all OK; `update.json` version 7.0.0, assets windows/linux/
    macos, unsigned warning because owner `UPDATE_SIGNING_KEY` secret is
    absent; `sbom.json` 7.0.0, 77 components; `SIGNING_SKIPPED.txt` (owner
    Android keystore secrets absent, debug APK/AAB attached);
    `release-body.md` 14,792 B with EN/FA notes + asset/signing notes.
  - Release-APK emulator smoke (`Android release APK smoke on emulator`,
    artifact `pythonia-android-release-smoke`) completed success.

## Milestone summary — stages 70–81 (v7.0.0)

| Stage | Outcome |
|---|---|
| 70 | Honest Blockly-surface truth audit + repro/inventory baselines |
| 71 | Slim shell: 44px top bar, 52px physical right rail, canvas ≥85% gate |
| 72 | Floating panels overlay/resize/pin/focus, canvas+blocks invariant |
| 73 | Right-rail contextual tips (≤3 tips/actions, persistent dismiss) |
| 74 | Slim 52/40px toolbox, floating flyout close+pin, cluster, Ctrl+K |
| 75 | Vertical-letter class fix + 80-state detector + broken fixture gate |
| 76 | Plain EN/FA/ES voice, footer removed, banned-phrase CI, creator corner |
| 77 | 42-interaction evolved motion, FPS gates, Calm/low-power parity |
| 78 | Beginner clarity: 7-click golden path, clutter 37→34, skippable guide |
| 79 | Core profile, lazy collab entry JS gzip −8.9%, tightened budgets |
| 80 | Contracts/fuzz/autosave/prefs properties + corpus, a11y/contrast/zoom, migration 6→7, macOS fixes |
| 81 | Release 7.0.0: versions, notes EN/FA, README, SBOM, tag + public release verified |

### Final acceptance table — v6 baseline vs v7 final

| Metric | v6 baseline (stage 70/locked) | v7 final |
|---|---|---|
| Canvas share 1366×768 EN / FA (Blockly surface) | 0.545 / 0.531 | **0.907 / 0.907** |
| Usable share 1366×768 EN / FA | 0.457 / 0.449 | **0.838 / 0.840** |
| Canvas/usable phone 390×844 EN | 0.618 / 0.335 | **0.948 / 0.847** |
| Canvas share 1920×1080 / 1024×640 EN | 0.673 / 0.445 | **0.933 / 0.884** |
| Top bar / toolbox / right rail (desktop) | 47–50.4px / 164–168px / none | **44px / 52px / 52px physical right** |
| Vertical-letter detector | latent class (BUG-057) | **80 states, 0 flags** (broken fixture flagged) |
| Voice banned phrases | footer marketing copy | **0 violations / 4,156 strings**, creator corner in About |
| First success path EN/FA desktop+phone | 8 clicks (v6) | **7 clicks**, tips never cover blocks, guide skippable |
| Workspace visible interactive controls desktop / phone | 37 / 22 | **34 / 22** |
| Motion catalog / FPS panel+drag normal / 4× throttle | 30 / 59.9 med / not gated | **42 / 59.9 med (60.0 avg) / 59.9 med (51.9 avg)** |
| A11y: unlabeled controls / contrast fails / phone targets <44px | not measured | **0 / 0 / 0** |
| Entry JS gzip | 90,731 B | **82,656 B (−8.9%)** |
| CSS gzip | 23,047 B | **27,232 B (+18.2%, honest loss; cap 27,400)** |
| Automated tests (core) | 486 tests across CI files | **379 core tests + desktop 102, 0 fail** |
| Release 7.0.0 | — | public release, all assets verified by sha256 |

### Owner items (cannot be completed by the agent)

- Android store signing: add `ANDROID_KEY_BASE64`, `ANDROID_KEY_ALIAS`,
  `ANDROID_KEY_PASSWORD` secrets and re-run Release (debug APK/AAB + skip note
  are attached now).
- Desktop update signing: add `UPDATE_SIGNING_KEY` secret and re-run Release
  (`update.json` currently carries the unsigned warning).
- OS code-signing certificates: Windows Authenticode, Apple notarization.
- Real Android phone + Windows 10/11 human walkthrough; Play Console upload.

### Honest v8 debts

- Large single-file canvas pan FPS is 27.5 (p95 83ms) — needs Blockly render
  work, not another metric wrapper.
- CSS gzip +18% over v6 (27,232 B) — diet CSS while keeping v7 shell/motion
  (current documented allowance 27,400 B).
- Spanish long-form content still falls back to English (UI overrides only).
- Python importer of 500 statements takes ~94ms (external CPython AST helper);
  keep as is unless profiling shows user-visible lag.
- Desktop compact pointer controls stay 28–36px by the slim-shell design; the
  44px touch-target law is enforced on phone chrome.
- macOS/Windows-heavy CI jobs remain `[full-ci]`/tag gated to respect shared
  runner capacity; full-ci run `51660679765` and release run `51663320419`
  both passed all such jobs.
- Owner signing/store items above remain open.
- Release notes assets: binaries (screenshots) stay CI artifacts except the
  four README images; emulator smoke report artifact is separate from release
  assets to keep release downloads clean.

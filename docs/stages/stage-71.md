# Stage 71 — New shell geometry: slim top bar, right rail, canvas >=85%

Read first: `docs/120-v7-mega-plan.md`, `docs/121-v7-contracts-and-properties.md`,
`docs/122-v7-text-and-voice.md`, `docs/123-v7-vertical-text-bug.md`,
`docs/124-auto-continue-v7.md`, and the previous stage's PROGRESS evidence.
Skills/tools for this stage: canvas-layout-guardian, cute-ux-guardian, accessibility-checker, i18n-rtl-checker; tools: layout property tests, browser audit.

## Goal
Rebuild the editing shell so blocks own the screen: top bar <=48px, physical right rail <=56px, canvasShare >=0.85 at 1366x768 with panels closed, EN and FA.

## Exact work
1. Layout solver solveShell(viewport,prefs) as a pure function with contracts/property tests (docs/121 §1); shell uses CSS grid areas [topbar][canvas rail]; no other in-flow rows while editing.
2. Slim top bar: back, project name (ellipsis+tooltip), saved state, Run, Export, search, More menu; <=7 visible controls, one row at every tested width, never wraps; workspace-head card and flow strip removed from flow (counts -> Files panel, step hint -> dismissible floating chip).
3. Right rail (physical right, both directions; document the choice): icon buttons Tips/Files/Code/Console/Problems/Learn/Settings with tooltips, aria-labels, badges; keyboard navigable; panels themselves may be minimal placeholders wired to existing drawers in this stage — geometry first, panel system is stage 72.
4. Editor panel chrome removed: no editor-head title/hint above canvas, no panel padding eating canvas; file name becomes a floating chip; canvas toolbar row leaves flow (floating cluster or rail).
5. Prefs migration v6->v7 for shell state with contracts/property tests (docs/121 §3); corrupt prefs degrade to defaults, never crash.
6. Phone: top bar <=48px, bottom nav <=56px+safe area, canvas >=0.82 share; touch targets >=44px.

## Acceptance gates
- CI audit gates from docs/120 §4 pass at 1920/1366/1024/390, EN+FA, light+dark screenshots.
- No horizontal scrollbar; top bar one row; rail <=56px; beginner primary actions <=3.
- Existing flows still work: open project, edit blocks, run, export (browser flow green).
- Tests + typecheck + i18n parity + plain-language + voice audit (from stage 76; before that, do not add banned phrases) + perf budgets green; EN/FA screenshots for UI work; commit + push; CI green.

## Edge cases to cover in this stage
- Empty project and 5,000-block/100-file project; Persian/emoji/very long names; mixed RTL/LTR text; ZWNJ.
- Tiny window (800×600), split-screen, zoom 150%/200%, large accessibility fonts, phone 320px wide, notch/safe areas.
- Offline, interrupted save/install, full disk, locked files, corrupt import/prefs.
- Impatient user: rapid clicks, fast drag, undo/redo spam, closing panels mid-animation, Esc spam.
- Weak system: low RAM/CPU, throttled profile; low-power mode must engage and stay usable.

## Hard rules (all stages 70–81)
- Done = pushed commit on `main` + green CI (run link in PROGRESS.md) + real evidence in PROGRESS.md. Your own claim is never evidence.
- Canvas percentages come from the Blockly surface (docs/120 §4), never a wrapper. Panels overlay; opening one never resizes the canvas or moves blocks.
- Beginner law: ≤3 primary choices, plain fa/en, Persian tested first, every error has a working Fix-it / «درستش کن».
- No marketing voice (docs/122). Creator corner only as specified. Vertical-text detector at zero (docs/123).
- Contracts + property tests for touched logic (docs/121). No fake numbers, stub buttons, or unmeasured "optimisations".
- Round-trip/export-mirror laws, Raw Code verbatim, secrets only in `.env.example`/owner Secrets, autosave journal + atomic writes.
- Motion never blocks input; Calm/reduced-motion win; weak-system mode degrades decoration before function.
- Heavy builds on GitHub Actions; local machine light; do not disturb other projects/agents; never change server auto-pause/keep-awake.
- Anti-overthinking: short reasoning, small steps, act immediately; stuck >a few minutes → BUGLOG note + smallest next step. Auto-continue when gates+CI green; stop only for real blocker / irreversible choice / needed secret / direction change / completion.

## Evidence required in PROGRESS.md
- What was built (file/component names), test counts, CI run link, commit hash.
- EN/FA screenshots (desktop + phone where UI changed) with paths/artifact links.
- Before/after numbers for this stage's metric vs the stage 70 baseline.
- Bugs found/closed (BUGLOG refs) and honest remaining gaps. No evidence = not done.

# Stage 74 — Blockly canvas maximisation

Read first: `docs/120-v7-mega-plan.md`, `docs/121-v7-contracts-and-properties.md`,
`docs/122-v7-text-and-voice.md`, `docs/123-v7-vertical-text-bug.md`,
`docs/124-auto-continue-v7.md`, and the previous stage's PROGRESS evidence.
Skills/tools for this stage: canvas-layout-guardian, performance-optimizer, accessibility-checker; tools: browser audit, search tests.

## Goal
Slim toolbox strip, floating flyout/search/zoom: the usable block area grows, not just the measured rect.

## Exact work
1. Toolbox becomes a slim icon strip <=56px on the canvas edge opposite the rail: category icon + short label, tooltips, keyboard access; flyout floats over canvas, closes after pick (pin option), never pushes canvas.
2. If stock Blockly toolbox cannot meet geometry, implement custom toolbox rendering against Blockly APIs; do not fork Blockly silently — document the approach and upstream constraints in PROGRESS.
3. Floating clusters: zoom in/out/fit, undo/redo, tidy, trash, minimap toggle; semi-transparent until hover/focus; positions avoid the rail and top bar; usableShare occluders updated honestly.
4. Ctrl+K search palette floats centred-top, synonym fa/en search preserved, results insertable by keyboard; search contracts/property tests (docs/121 §6), <=50ms budget.
5. Resize behaviour: window/panel/rail changes never lose block positions; Blockly resize debounced; DPR/zoom changes re-measure; 5000-block project pan/zoom stays responsive (record FPS).
6. Block label sanity after language switch and font load (feeds stage 75): re-layout on fonts.ready and fa<->en switch.

## Acceptance gates
- usableShare gates docs/120 §4 green with flyout closed and open; screenshots EN+FA.
- Search property tests + budget green; keyboard insert flow works.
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

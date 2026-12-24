# Stage 70 — Truth audit and locked baselines

Read first: `docs/120-v7-mega-plan.md`, `docs/121-v7-contracts-and-properties.md`,
`docs/122-v7-text-and-voice.md`, `docs/123-v7-vertical-text-bug.md`,
`docs/124-auto-continue-v7.md`, and the previous stage's PROGRESS evidence.
Skills/tools for this stage: canvas-layout-guardian, bug-hunter, i18n-rtl-checker, performance-optimizer; tools: headless Chrome audit scripts, bun test.

## Goal
Measure the real canvas, reproduce the vertical-letter bug, inventory marketing text, and lock v6 baselines so every later claim is checkable.

## Exact work
1. Replace the canvas metric: implement canvasShare/usableShare per docs/120 §4 (Blockly surface rect, occluder union) in the layout module with contracts + property tests (docs/121 §1); keep the old container metric only as a labelled legacy number in the audit output, never as a gate.
2. Audit script reports, for EN+FA at 1920x1080, 1366x768, 1024x640, 390x844: canvasShare, usableShare, top-bar height, workspace-head height, toolbox width, flyout width when open, visible interactive count, primary actions. Publish the v6 numbers in PROGRESS.md even though they will look worse than the old >=75% claim — that honesty is the stage.
3. Vertical-text reproduction matrix per docs/123 §2: fixtures with long fa/en/mixed names, narrow drawers, zoom 150/200%; table of reproduced cells with screenshot paths; BUGLOG entry opened with root-cause hypotheses ranked.
4. Marketing-text inventory: grep i18n/README/templates/quests/errors for docs/122 banned phrases and near-misses; count per surface; list the exact footer/about strings to delete. No rewriting yet except the inventory file docs/voice-inventory-v7.md.
5. Lock baselines: entry JS/CSS gzip, test count, FPS profile (panel open + drag), beginner click count, bundle and Android sizes from CI. Record in docs/baseline-v7.md; later stages compare against this file.
6. Confirm no feature work sneaks in: stage 70 changes measurement, fixtures, and docs only.

## Acceptance gates
- Audit runs in CI (or a documented CI job step) and prints both shares per viewport/language; numbers in PROGRESS match a re-run.
- Reproduction table exists; at least the known suspect selectors from docs/123 §1A are confirmed or cleared with evidence.
- Baseline file committed; banned-phrase inventory counts recorded.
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

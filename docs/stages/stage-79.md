# Stage 79 — Fast core and weak-system pass

Read first: `docs/120-v7-mega-plan.md`, `docs/121-v7-contracts-and-properties.md`,
`docs/122-v7-text-and-voice.md`, `docs/123-v7-vertical-text-bug.md`,
`docs/124-auto-continue-v7.md`, and the previous stage's PROGRESS evidence.
Skills/tools for this stage: performance-optimizer, architecture-guardian, test-engineer; tools: benchmarks, perf budgets, CI artifacts.

## Goal
Profile first; ship only measured wins (Rust where it honestly wins); bundle and memory budgets enforced.

## Exact work
1. Profile hot paths on representative data: validation (incremental vs full), block search, codegen, export ZIP, importer, layout math, 5000-block open/edit; publish profile table before changing anything.
2. Implement the top measured wins: incremental validation, search index, lazy panels/dialogs, virtualisation where needed; Rust native path only where benchmark shows real win with correct JS fallback (v5 ZIP lesson); honest BENCHMARKS.md update including losses.
3. Bundle diet: entry JS/CSS gzip vs stage 70 baseline, target -5% JS; lazy FA chunk preserved; Android APK/AAB size budgets held; CI perf budgets updated to v7 numbers, never loosened silently.
4. Weak-system behaviour: auto low-power, memory ceiling on stress project, cold-start time recorded; local build stays light, heavy builds CI only.

## Acceptance gates
- Before/after numbers for every claimed win; perf:budget green in CI; stress project opens/edits/exports.
- No correctness regression: full test suite + conformance corpus green.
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

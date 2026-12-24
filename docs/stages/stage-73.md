# Stage 73 — Right-rail tips and contextual help

Read first: `docs/120-v7-mega-plan.md`, `docs/121-v7-contracts-and-properties.md`,
`docs/122-v7-text-and-voice.md`, `docs/123-v7-vertical-text-bug.md`,
`docs/124-auto-continue-v7.md`, and the previous stage's PROGRESS evidence.
Skills/tools for this stage: cute-ux-guardian, docs-tutorial-writer, i18n-rtl-checker; tools: tips property tests, golden-path flow.

## Goal
Help lives in the rail: contextual tips for the selected block, current error, tutorial step, or empty canvas — at most 3 actions, plain fa/en.

## Exact work
1. Tips engine selectTips(context) with contracts/property tests (docs/121 §5): ranking error > tutorial > discovery, dismissed tips stay dismissed per context, fa/en parity for every tip.
2. Tip catalog: empty canvas first steps, selected block family tips (what it does, one example), common errors with fix-it, run/export guidance, Android run-on-computer honesty. Each tip: title, one-two sentence body, <=3 actions total shown.
3. Rail Tips icon shows a quiet dot when a new relevant tip exists; no popups, no auto-opening panel, no covering the block the tip describes; mascot may appear small inside the panel, never floating over blocks by default.
4. Tutorial/guide integration: current step card can live in the Tips panel; spotlight still points at the real control; pause/replay/skip preserved from v6.
5. Beginner test: from empty canvas, tips alone lead to first block + run in the golden-path browser flow, EN+FA.

## Acceptance gates
- Property tests + parity audit green; screenshots fa/en desktop+phone.
- No tip auto-opens; dismiss persists; <=3 actions asserted in UI test.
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

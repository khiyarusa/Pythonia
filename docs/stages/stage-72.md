# Stage 72 — Floating panel system

Read first: `docs/120-v7-mega-plan.md`, `docs/121-v7-contracts-and-properties.md`,
`docs/122-v7-text-and-voice.md`, `docs/123-v7-vertical-text-bug.md`,
`docs/124-auto-continue-v7.md`, and the previous stage's PROGRESS evidence.
Skills/tools for this stage: canvas-layout-guardian, contract-property-tester, accessibility-checker; tools: reducer property tests, browser flows.

## Goal
Files/Code/Console/Problems/Learn float over the canvas, resize, pin, collapse — and never move a single block.

## Exact work
1. Panel state machine as a pure reducer with contracts + model-based property tests (docs/121 §2): closed / open unpinned / pinned+unpinned max; toggle, escape order, canvas-click rules exactly as specified.
2. Panels anchored to the rail, overlay only: opening/closing/resizing a panel must not change canvasRect or block screen positions (asserted in browser test, <=1px).
3. Resize by drag and by keyboard on the separator; per-panel width remembered (clamped 240..45% viewport desktop, sheet on phone); double-click separator resets width.
4. Focus management: open moves focus into panel, Esc/close returns focus to the rail icon, focus trap while unpinned panel open on phone sheets; aria roles/labels; reduced-motion: instant, no slide.
5. Panel content migrated from v6 drawers without losing function: files tree+preview, live code, run console, problems with fix-it, learn entry. Lazy-load panel code so entry bundle does not grow.
6. Pin affordance discoverable: pin button in panel head with fa/en tooltip; pinned state survives project switch, not app restart confusion (document choice).

## Acceptance gates
- State-machine property tests green (>=1000 sequences); canvas-invariance browser test green EN+FA.
- Screenshots: each panel open desktop+phone fa/en; usableShare with panel open meets docs/120 §4.
- Keyboard-only walkthrough recorded: rail -> panel -> Esc -> focus back.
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

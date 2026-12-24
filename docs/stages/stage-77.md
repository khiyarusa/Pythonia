# Stage 77 — Lively evolved motion

Read first: `docs/120-v7-mega-plan.md`, `docs/121-v7-contracts-and-properties.md`,
`docs/122-v7-text-and-voice.md`, `docs/123-v7-vertical-text-bug.md`,
`docs/124-auto-continue-v7.md`, and the previous stage's PROGRESS evidence.
Skills/tools for this stage: cute-ux-guardian, performance-optimizer, accessibility-checker; tools: motion catalog audit, FPS audit.

## Goal
Motion at least at v6 level, visibly evolved for the new shell, inside strict FPS and reduced-motion budgets.

## Exact work
1. Interaction catalog >=24 entries (rail reactions, panel springs, snap ripple, socket glow, run/export progress, saved tick, tip slide, empty-canvas invitation, badge pops, mascot moods in rail/panel): each declares duration, properties, reduced-motion and low-power fallbacks (docs/121 §9).
2. Transform/opacity only for UI feedback; <=300ms feedback, celebrations <=1.2s; interruptible; never moves canvas/text or delays input; Calm + prefers-reduced-motion remove spatial movement with state still visible.
3. Canvas ambience cheap and reactive (zoom/pan) with adaptive quality: weak-system mode drops blur/particles/shadows/ambience before function; auto low-power from measured FPS preserved from v6.
4. FPS measurement in browser audit: panel open + block drag median >=55fps normal profile, >=30fps at 4x CPU throttle; numbers in PROGRESS including losses; bundle impact recorded.

## Acceptance gates
- Catalog audit green (every animation has fallbacks); FPS gates green; reduced-motion screenshots parity.
- Owner-visible liveliness: before/after description + screenshots/video frames in PROGRESS; nothing flattened vs v6.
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

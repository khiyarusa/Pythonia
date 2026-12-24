# Stage 80 — Hardening: contracts, properties, a11y, stress

Read first: `docs/120-v7-mega-plan.md`, `docs/121-v7-contracts-and-properties.md`,
`docs/122-v7-text-and-voice.md`, `docs/123-v7-vertical-text-bug.md`,
`docs/124-auto-continue-v7.md`, and the previous stage's PROGRESS evidence.
Skills/tools for this stage: contract-property-tester, accessibility-checker, security-auditor, bug-hunter; tools: property suites, emulator smoke.

## Goal
Prove v7 under abuse: property tests in CI at scale, accessibility/RTL/zoom, fuzz, migration, crash recovery.

## Exact work
1. Property suites from docs/121 run in CI at CI case counts with seeds printed; regression corpus committed; contracts present next to touched modules (grep-able requires/ensures).
2. A11y pass: keyboard-only full walkthrough, focus order/visibility, screen-reader labels for rail/panels/canvas actions, contrast AA light/dark/high-contrast, touch targets >=44px, zoom 150/200% + large fonts clean (detector zero).
3. Stress/fuzz: 5000 blocks/100 files, corrupt project/import fuzz, autosave kill-point recovery, prefs fuzz, long/Persian/emoji names, circular imports; diagnostics never panics; fix-it honesty property holds.
4. Migration: v6 projects and prefs open in v7 unchanged in meaning; exported Python identical for the conformance corpus; rollback note documented.
5. Platform parity evidence: Windows/macOS/Linux CI, Android emulator smoke with new shell (create, edit, export, FA RTL, persistence); honest gaps listed.

## Acceptance gates
- All gates green in one CI run linked in PROGRESS; a11y/zoom/detector evidence attached.
- BUGLOG swept: no open v7 blocker; debts listed honestly for v8.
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

# Stage 75 — Vertical-letter bug: kill the class

Read first: `docs/120-v7-mega-plan.md`, `docs/121-v7-contracts-and-properties.md`,
`docs/122-v7-text-and-voice.md`, `docs/123-v7-vertical-text-bug.md`,
`docs/124-auto-continue-v7.md`, and the previous stage's PROGRESS evidence.
Skills/tools for this stage: text-layout-bug-hunter, i18n-rtl-checker, bug-hunter; tools: detector script, screenshot flows.

## Goal
Apply docs/123 fix policy everywhere and wire the detector + screenshot checks into CI so one-letter-per-line can never return silently.

## Exact work
1. Fix policy sweep: prose overflow-wrap break-word only; anywhere/break-all only on code/path/hash/url with min-inline-size floors; min-inline-size:0 on flex/grid text children; minmax(0,1fr) tracks; titles ellipsis+tooltip; chips nowrap+ellipsis; bidi isolation for names/handles/versions; letter-spacing normal for Persian.
2. Detector scripts/audit-text-layout.ts per docs/123 §3 incl. computed-style assertions (no anywhere/break-all on prose, no Persian letter-spacing) and a deliberately-broken fixture proving it flags stacking.
3. CI wiring: detector over audited routes/states EN+FA, desktop+phone, zoom 100/150/200%, long-name fixtures; screenshots uploaded as artifacts; zero flags required.
4. Blockly label fix: font-load + language-switch re-measure; test asserts label widths sane after fa<->en switch with blocks present.
5. Re-run stage 70 reproduction matrix: every previously reproducing cell clean, table updated in PROGRESS; BUGLOG closed with root cause(s) and evidence.

## Acceptance gates
- Detector green in CI and red on the broken fixture; reproduction table all-clean with screenshots.
- No visual regression: home/workspace/settings screenshots reviewed EN+FA light/dark.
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

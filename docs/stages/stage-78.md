# Stage 78 — Beginner clarity in the new shell

Read first: `docs/120-v7-mega-plan.md`, `docs/121-v7-contracts-and-properties.md`,
`docs/122-v7-text-and-voice.md`, `docs/123-v7-vertical-text-bug.md`,
`docs/124-auto-continue-v7.md`, and the previous stage's PROGRESS evidence.
Skills/tools for this stage: cute-ux-guardian, docs-tutorial-writer, accessibility-checker; tools: clutter audit, golden-path flow.

## Goal
Re-audit every beginner surface in the v7 shell: <=3 primary choices, spacious, tidy, first success fast.

## Exact work
1. Clutter audit per screen (home, workspace, learn, templates, settings, dialogs): visible interactive count, primary actions <=3, one obvious primary; move/merge/hide the rest behind More/rail/advanced; publish before/after counts vs stage 70.
2. First-success golden path in new shell EN+FA desktop+phone: new project -> blocks -> run -> output; click budget <=8, guide skippable, tips help without covering blocks; automated flow + human checklist updated.
3. Empty states and errors: one clear next action, plain fa/en, fix-it works; problems panel reachable from rail badge; no dead buttons (click-through audit of visible controls).
4. Spacious/tidy pass: spacing tokens consistent, panels roomy inside despite slim shell, no crowded walls; Persian layout reviewed first, RTL rail choice evidence recorded (docs/120 §14).

## Acceptance gates
- Clutter numbers improve or hold vs baseline with canvas gates still green; golden path green EN+FA.
- Screenshots of every beginner screen fa/en; <=3 choices asserted where mechanical.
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

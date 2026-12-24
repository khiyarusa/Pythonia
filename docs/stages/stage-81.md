# Stage 81 — Release 7.0.0

Read first: `docs/120-v7-mega-plan.md`, `docs/121-v7-contracts-and-properties.md`,
`docs/122-v7-text-and-voice.md`, `docs/123-v7-vertical-text-bug.md`,
`docs/124-auto-continue-v7.md`, and the previous stage's PROGRESS evidence.
Skills/tools for this stage: release-manager, human-voice-editor, performance-optimizer; tools: release workflow, SBOM, checksum verify.

## Goal
Ship v7 cleanly: versions everywhere, human release notes fa/en, real assets with checksums, acceptance evidence.

## Exact work
1. Version 7.0.0 synchronised: package.json files, Tauri config/Cargo, Android versionName/versionCode, APP_VERSION; release-consistency test updated; migration note 6->7.
2. Release notes fa/en written per docs/122 (plain, specific, canvas before/after numbers from stage 70 vs final, vertical-text fix, voice rewrite, creator corner, honest limitations incl. Android run + signing owner items). README EN/FA updated with v7 screenshots and download links.
3. Tag v7.0.0; GitHub Release with Windows NSIS, macOS dmg, Linux deb, Android APK/AAB, SHA256SUMS, SBOM; verify assets exist and checksums match; emulator smoke on the release APK.
4. Final acceptance: canvas gates, detector, voice audit, golden path, clutter, FPS, perf budgets — one table v6 baseline vs v7 final in PROGRESS; owner items listed (signing certs, store keystore, real-device walkthrough).
5. Milestone summary stages 70-81 in PROGRESS + CHANGELOG 7.0.0; honest v8 debts.

## Acceptance gates
- Public Release v7.0.0 with complete assets + checksums, link in PROGRESS; final CI green on release commit.
- Before/after table published; no banned phrases in notes/README (voice audit green).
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

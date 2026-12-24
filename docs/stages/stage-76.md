# Stage 76 — Human voice rewrite and creator corner

Read first: `docs/120-v7-mega-plan.md`, `docs/121-v7-contracts-and-properties.md`,
`docs/122-v7-text-and-voice.md`, `docs/123-v7-vertical-text-bug.md`,
`docs/124-auto-continue-v7.md`, and the previous stage's PROGRESS evidence.
Skills/tools for this stage: human-voice-editor, i18n-rtl-checker, docs-tutorial-writer; tools: voice audit, i18n parity audit.

## Goal
Remove AI/marketing text everywhere (docs/122), rewrite plain fa/en, add the discreet creator corner, gate it in CI.

## Exact work
1. Rewrite surfaces in docs/122 §4 order: i18n fa/en (+es footer/about), README EN/FA, template/quest/glossary/error text, About/Settings/empty states/tooltips, user docs; meaning changes logged in CHANGELOG.
2. Delete footer.made marketing line both languages; add creator corner exactly per docs/122 §5 (About bottom corner, optional home footer once): fa/en strings, https://t.me/mozrd, LTR-isolated handle, small muted style.
3. Banned-phrase audit scripts/audit-voice.ts with EN+FA lists, explicit shrinking allowlist for historical notes; wire into CI and package scripts; fixture with banned phrases proves it fails.
4. Persian consistency pass: بلوک terminology, ZWNJ, no ة/ي/ك in fa strings, digit policy per surface; audit checks added where mechanical.
5. Human read-through of both dictionaries top to bottom; >=15 before/after pairs in PROGRESS; parity + plain-language audits green.

## Acceptance gates
- Voice audit green in CI, red on fixture; creator-corner UI test (exact strings+href, handle nowhere else).
- README EN/FA read like a person wrote them; limitations stated plainly.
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

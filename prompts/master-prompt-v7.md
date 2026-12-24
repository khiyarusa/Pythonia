# Master prompt — Pythonia v7 (stages 70–81)

Read AGENTS.md, docs/120-v7-mega-plan.md, docs/121-v7-contracts-and-properties.md,
docs/122-v7-text-and-voice.md, docs/123-v7-vertical-text-bug.md and
docs/124-auto-continue-v7.md completely. Then build Pythonia v7 stage by stage
(docs/stages/stage-70.md … stage-81.md), in order, auto-continuing when gates
and CI are green.

Headline: the block canvas owns nearly the whole screen (>=85% of viewport
area measured on the Blockly surface at 1366x768, panels closed), slim top
bar <=48px, slim physical right rail <=56px where tips/contextual help live,
all panels float/collapse over the canvas and never resize it. Keep the UI
lively and animated at least at v6 level, evolved not copied. Fix the
vertical-letter text bug as a class with detector + screenshot regression
gates. Remove all AI/marketing-sounding text, rewrite plain human fa/en.
Discreet creator corner in About only: Amin, Telegram @mozrd. Beginner max 3
primary choices, fa/en RTL/LTR, a11y + reduced-motion, weak-system budgets,
contracts + property-based tests, measured Rust/fast-core wins only.

Small steps, short reasoning, act immediately, never overthink, never wait
for approval except real blockers/secrets. Each stage: tests green, EN/FA
screenshots, commit+push to main, CI green, evidence in PROGRESS.md — only
then is it done. Heavy builds on GitHub Actions; keep this machine light and
do not disturb other projects. Finish at stage 81 with Release 7.0.0 assets
and checksums verified.

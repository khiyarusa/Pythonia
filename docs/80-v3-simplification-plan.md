# Pythonia v3 — Radical Simplification, Debugging & Optimization

## Why (owner tested v2, 2026-12-23)
Pages are cluttered and confusing; using the app feels harder than coding itself;
a beginner's brain hangs. v3 fixes exactly that. No new feature breadth.
Theme: optimization, stronger debugging, and above all SIMPLIFICATION.
UI must be very professional, clean, tidy, user-friendly.

## North-star acceptance (every stage judged against this)
A total beginner with zero programming knowledge, unaided, no docs:
1. Opens app, understands the first screen in <10 seconds.
2. Creates and runs a first working Python project in <5 minutes.
3. Never sees a word they cannot understand without an in-place plain explanation.
4. When something breaks, the app says what happened, why, and the one fix button.
If any screen fails this, it is a bug, not a design opinion.

## Hard rules
- Beginner mode is the DEFAULT for everyone; advanced is opt-in, never default.
- Max 3 primary choices on any beginner screen. One obvious next action per screen.
- Progressive disclosure: advanced panels/blocks/settings hidden until requested
  (collapsed "More" / settings), never deleted — power stays, clutter goes.
- Plain language everywhere (EN + FA, full parity, RTL correct): no jargon
  (venv, traceback, module, dependency, runtime...) without plain-words gloss.
- Every error: human sentence + cause + exact fix action + copy-details for experts.
- Performance budgets are gates, not goals (stage 36 numbers must pass in CI).
- No regressions: all existing tests green; features reachable in advanced mode.
- Anti-overthinking: short reasoning, small steps, commit+push per stage,
  stuck on a bug >few minutes -> note in PROGRESS.md, move on.

## Stages
30 UX audit & declutter inventory — walk every screen as a beginner, list every
   confusing element, remove/merge/hide; clutter budget per screen enforced.
31 One-screen beginner home — max 3 choices (New project / Open / Learn),
   recent projects, nothing else competing; first-run in one glance.
32 Progressive disclosure — advanced blocks/panels/settings behind "More";
   beginner palette = small curated set; search still finds everything.
33 Guided first project — interactive 5-minute path: build, run, change, save;
   skippable, resumable, celebrates success; no wall of text.
34 Plain language everything — rewrite all UI strings EN+FA, glossary tooltips,
   rename scary concepts; string audit test (no banned jargon unglossed).
35 Stronger debugging, human errors — friendly tracebacks mapped to blocks,
   one-click fixes, "what changed" hints, safe undo; error catalog tested.
36 Optimization & lightness — startup, bundle, memory, interaction budgets;
   lazy-load advanced; measure before/after in PROGRESS.md; CI budget gates.
37 Bug sweep — full regression, edge cases, empty/loading/error states,
   keyboard/RTL/a11y pass; fix, don't feature-creep.
38 Beginner usability scenarios — scripted zero-knowledge tasks (first run,
   fix an error, add a library, export) must pass unaided; fix failures.
39 Release 3.0 — version bump, EN/FA notes, migration note, checklist,
   installer artifacts; honest gaps listed (signing/workflow owner items).

## Quality gates per stage
Tests green, build green, screenshots EN+FA of changed screens, PROGRESS.md
updated, commit + push to khiyarusa/Pythonia (no binaries, no .github/workflows).

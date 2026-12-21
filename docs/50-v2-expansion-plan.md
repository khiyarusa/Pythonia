# Pythonia v2 Expansion Plan (stages 20-29)

v1 (stages 00-19) shipped 1.0.0. v2 makes Pythonia dramatically stronger:
more Python coverage, a living studio feel, real-world project power
(web, data, bots, games, automation), collaboration, and a trustworthy
published 2.0 release. Same rules as v1: continuous autonomous mode,
never merge/skip/rush stages, quality gates + CI green before advancing,
EN/FA parity, beginner-first, round-trip is law, honest numbers.

## Stages
- 20 Deep audit & bug management: full-codebase audit, fuzz/property
  expansion, crash safety, BUGLOG triage to zero P0/P1, perf budgets.
- 21 Scratch-true studio feel: spring-physics blocks, snap magnetism,
  sound design (mutable), mascot reactions, living background, 60fps
  budget, reduced-motion parity, EN/FA screenshots + video-less proof.
- 22 Full Python coverage: pattern matching, descriptors, metaclasses,
  contextlib, functools, itertools, dataclasses advanced, typing
  (Protocol, TypedDict, Literal, Self), walrus, f-string specs, star
  args, decorators with args, properties, slots, ABCs. Round-trip for
  every new construct; conformance corpus grows to 500 programs.
- 23 Real-world packs: web (FastAPI/Flask blocks), data (pandas/plots),
  Telegram/Discord bots, games (pygame), automation (files/web/http),
  AI (OpenAI-compatible client blocks, keys only via .env). Each pack:
  blocks, templates, quests, export parity, tests.
- 24 Live everything: hot-reload runner, live variable inspector,
  time-travel debugger (step back), REPL block playground, inline
  output bubbles on blocks, profiling flame view for beginners.
- 25 Collaboration & cloud-ready: project sharing links (export/import
  bundles), comments on blocks, version history with visual diff,
  multi-cursor-ready architecture (no server required), classroom mode.
- 26 Scale & data: huge projects (10k blocks) virtualization, incremental
  codegen, background indexing, SQLite/Postgres visual designer blocks,
  migrations, seed data, backup/restore.
- 27 Accessibility & i18n deep: screen-reader block narration, keyboard-
  only building, colorblind-safe palettes, dyslexia font option, full
  FA/EN parity audit, RTL mirroring proof, locale number/date handling.
- 28 Marketplace & trust: signed pack format, review checklist, sandbox
  permissions for packs, ratings, offline cache, update channels,
  security audit doc, dependency SBOM.
- 29 Release 2.0: installers Win/macOS/Linux via GitHub Actions,
  auto-updater with signed manifests, release notes EN/FA, migration
  guide from 1.0, final conformance + clean-install evidence.

## Risks & mitigations
- Scope creep: each stage ships end-to-end or does not advance.
- Perf regressions: budgets enforced in CI from stage 20.
- Round-trip breakage: conformance corpus is a merge gate.
- Beginner confusion: every new surface gets a quest + plain-language
  EN/FA copy review.
- Secrets: packs never embed keys; .env.example only, scanner in CI.
- Small server: heavy builds only on GitHub Actions; local stays light.

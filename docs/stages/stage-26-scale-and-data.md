# Stage 26 — Scale And Data

Part of the v2 expansion (docs/50-v2-expansion-plan.md). Continuous
autonomous mode: do not skip or rush; advance only when quality gates
and CI are green; stop only on real blockers, irreversible choices,
needed secrets/accounts, direction changes, or completion.

## Scope
10k-block virtualization, incremental codegen, background indexing, visual SQLite/Postgres designer, migrations, seeds, backup/restore.

## Rules for this stage
- Beginner-first EN/FA parity; every new surface gets plain-language
  copy and a quest/tutorial update.
- Round-trip is law; conformance corpus must stay green and grow.
- Tests first for new logic; bug-hunter review before closing.
- EN/FA screenshots as evidence; honest gaps recorded in PROGRESS.md.
- Heavy builds on GitHub Actions only; keep local builds light.
- Commit locally at stage end; update PROGRESS.md, BUGLOG.md,
  DECISIONS.md, CHANGELOG.md.

# Stage 02 — Project Tree Blocks

## Goal
Folder/package/file blocks, tree canvas, rename validation, live file-tree preview.

## Execution rules
Read AGENTS.md, docs/10-roadmap.md and the docs this stage touches first.
Plan in PROGRESS.md. Smallest end-to-end slice first, then full scope.
Beginner success and expert power are both acceptance criteria.
Exported Python must mirror block structure exactly and always run.
No silent feature drops; unsupported Python becomes a Raw Code block.
EN/FA screenshots for every changed screen. Bug-hunter review before done.

## Acceptance gates
- [ ] Feature works end-to-end for a total beginner (walkthrough documented)
- [ ] Tests added and green; conformance/round-trip where relevant
- [ ] Full CI green (Linux + Windows build/install)
- [ ] PROGRESS.md updated with evidence; docs/README/CHANGELOG updated
- [ ] Auto-continue to next stage when gates are green

## Task breakdown
1. Read the docs this stage touches; write the plan in PROGRESS.md.
2. Smallest end-to-end slice first (one happy path, fully working).
3. Full scope, including empty/error/edge states in EN and FA.
4. Tests: unit, integration, conformance/round-trip where relevant, UI flow.
5. Docs, examples, EN/FA screenshots updated.
6. Bug-hunter review pass; fix root causes, add regression tests.
7. Windows CI green; record evidence in PROGRESS.md; auto-continue.

## Quality bar
Beginner succeeds without help and expert finds real power. Exported Python
is clean, formatted, typed where blocks carry types, and runnable as-is.

# AGENTS.md — Pythonia

You are building Pythonia in continuous autonomous mode, stage by stage
(docs/stages/stage-00 .. stage-19). Read README.md, docs/00-vision.md and
docs/10-roadmap.md first. Follow the skills in .opencode/skills.

Rules:
- Never merge, skip, or rush stages. Proceed automatically when every quality
  gate and CI are green. Stop and ask only on a real blocker, an irreversible
  choice, a needed secret/account, a direction change, or completion.
- The user has NO programming knowledge: every screen, error and tutorial
  must work for a total beginner, in English and Persian.
- The block project is the source of truth (versioned Project IR). Exported
  Python must mirror the block structure exactly: folders, files, names.
- Generated Python is always valid, formatted (ruff/black style), typed where
  the blocks carry types, and runnable. A crash in the studio is always a bug.
- Round-trip: import Python -> blocks -> export must preserve behavior and
  structure for the supported subset; unsupported code becomes a clearly
  labeled Raw Code block, never silently dropped or mangled.
- Secrets never live in blocks or project files; only .env.example.
- Heavy builds run on GitHub Actions (Windows). Local server is small:
  keep local builds light, cache aggressively, never OOM the machine.
- Every stage: plan in PROGRESS.md, smallest end-to-end slice first, tests,
  EN/FA screenshots, bug-hunter review, CI evidence, then auto-continue.
- Milestone summary every 5 stages. Honest numbers, including losses.

## Hard-won rules (read before every stage)
- Exported Python mirrors the block tree exactly: same folders, same files,
  same names. Any divergence is a release-blocking bug.
- Round-trip is law: import -> blocks -> export preserves behavior/structure
  for the supported subset; unsupported code is a Raw Code block, verbatim.
- A studio crash is always a bug; user input produces diagnostics, never panics.
- Circular imports, invalid identifiers and type mismatches are prevented or
  explained in plain EN/FA with one-click fixes.
- Persian RTL screenshots are part of CI, not an afterthought.
- Autosave journal + atomic writes: losing user work is the worst bug class.
- Sandbox first: running/importing untrusted code gets permissions, not trust.
- Benchmarks published honestly, including losses.

## Platform & aliveness rules
- Cross-platform is mandatory: Windows, macOS, Linux build and smoke-test in
  CI every stage. No Windows-only assumptions in paths, shells, or keychains.
- The app installs its own prerequisites (bundled Python fallback, pip, venv,
  WebView2) with verified, resumable downloads; beginners never touch a terminal.
- The UI must feel alive: spring motion, mascot states, animated transitions,
  living background, ceremonies — with a reduced-motion mode and 60fps budget.
  Dry static pages fail review.
- Libraries: curated packs, per-project venv, lockfiles, offline cache,
  compatibility matrix, plain-language security warnings, rollback updates.

## GitHub sync (v2)
- The GitHub MCP server is connected in OpenCode. After each stage,
  push changed files yourself via the GitHub MCP tools to
  khiyarusa/Pythonia main. Never wait for human approval to commit/push.
  Exclude binary screenshots and .github/workflows/* (App restriction).

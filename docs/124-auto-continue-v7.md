# Auto-continue protocol — Pythonia v7 (stages 70–81)

You are the building agent. Moz supervises and writes documentation; you
write the code. Work autonomously, stage by stage, in order.

## Start of every session / restart
1. `git pull` on `main`; read `AGENTS.md`, `docs/120-v7-mega-plan.md`,
   `docs/121-v7-contracts-and-properties.md`, `docs/122-v7-text-and-voice.md`,
   `docs/123-v7-vertical-text-bug.md`, this file, and the tail of
   `PROGRESS.md` to find the earliest incomplete stage (70–81).
2. Check CI on the latest `main` commit. If red, fixing CI is the first job,
   before any new stage work.
3. Write a short plan for the stage in PROGRESS.md, then take the smallest
   end-to-end step immediately. Short reasoning, small steps, act with tools.

## Per stage
1. Implement the stage file (`docs/stages/stage-NN.md`) completely — no stub
   buttons, no demo-only animation, no fake numbers.
2. Contracts (requires/ensures) next to touched logic + property tests per
   docs/121; fa/en text together, plain voice per docs/122; Persian first.
3. Run locally, light: unit/property tests, typecheck, audits, web build.
   Heavy builds (installers, Android, emulator) run on GitHub Actions only.
   This machine is small and shared with other projects: never OOM it, never
   kill or disturb other agents/processes, never change server settings.
4. EN/FA screenshots for UI changes (desktop + phone); run the canvas audit
   and, from stage 75, the vertical-text detector; record numbers.
5. Bug-hunter pass: corrupt input, rapid clicks, offline, long Persian/
   emoji names, small window, zoom 150%. Log findings in BUGLOG.md.
6. Commit with a clear message (`stage NN: …`), push to `main`
   (git push; if unavailable, GitHub MCP push_files to khiyarusa/Pythonia —
   exclude binary screenshots and `.github/workflows/*` via MCP).
7. Wait for CI. Green + evidence in PROGRESS.md (tests, screenshots, numbers,
   CI run link, commit hash) = stage done. Red = read the log, fix first,
   same session, before the next stage.
8. Auto-continue to the next stage. Milestone summary every 5 stages.

## Stop conditions (only these)
Real blocker you cannot route around, irreversible choice, needed secret or
account (signing keys, store keystore), direction change, or stage 81
complete with Release 7.0.0 verified. Everything else: decide logically,
document the decision in PROGRESS.md/DECISIONS.md, keep moving.

## Anti-overthinking
Think briefly, step small, act now. Stuck on one bug more than a few
minutes: write it in BUGLOG.md, take the smallest useful next step, return
later. Never spend a session only reasoning. Never wait for approval.

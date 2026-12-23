# Pythonia v3 performance & lightness report (Stage 36)

Method: local Bun build of `apps/desktop` (`bun run build:web`), headless
Chromium CDP measurements (`scripts/shots-stage36.ts`), and macro benchmarks
(`bun run perf:budget`, writes `docs/perf/3.0-after.json`). Budgets live in
`packages/core/src/performance.ts` and fail CI via `bun run perf:budget`.

## Before → after

| Metric | Before v3 (Stage 35 build) | After Stage 36 | Change | Budget gate |
|---|---:|---:|---:|---:|
| Entry JS raw | 1,868,200 B (1.82 MB) | 534,858 B (522.3 KB) | **−71.4%** | ≤ 700 KB |
| Entry JS gzip | 523,551 B (511.3 KB) | 166,395 B (162.5 KB) | **−68.2%** | ≤ 220 KB |
| CSS gzip | 16,192 B (15.8 KB) | 16,274 B (15.9 KB) | +0.5% | ≤ 30 KB |
| Home JS chunks loaded | 1 (everything inlined) | 1 (entry only) | advanced split out | = 1 gate |
| Headless DOMContentLoaded | not recorded before split | 332 ms EN / 169 ms FA | — | ≤ 1500 ms cold start budget |
| Browser heap on home | not recorded before split | 9.5 MB | — | — |
| Workspace open (click → Blockly ready) | not recorded before split | 287 ms EN / 486 ms FA | — | — |
| codegen 500 statements | ~16.5 ms (earlier run) | 8.3 ms | faster run-to-run | ≤ 200 ms |
| validate 500 statements | ~4.8 ms (earlier run) | 3.0 ms | — | ≤ 250 ms |
| parse 500 statements | ~3.1 ms (earlier run) | 1.5 ms | — | ≤ 200 ms |
| Process RSS (budget script) | — | 39.0 MB | — | ≤ 512 MB |

## What changed
- App views (`Workspace`, `Settings`, `Wizard`, `Tour`, `ImportDialog`,
  `TemplatesView`, `LearnView`, `GalleryView`) are now `React.lazy` chunks
  loaded only when opened; `bun build --splitting` emits on-demand chunks.
- Workspace advanced dialogs (`Export`, `Packages`, `Debug`, `Tests`,
  `Repl`, `Profiler`, `Share`, `Comments`, `History`, `Classroom`, `Data`,
  `Marketplace`) are lazy chunks; none load on the home screen or until the
  user opens that specific panel (verified in headless Chromium: home loads
  1 JS chunk; workspace loads 8 chunks including Blockly; advanced dialog
  chunks absent). Beginner mode further hides advanced panels (Stage 32).
- Removed the eager UI import graph from the initial bundle; the first screen
  now ships ~522 KB raw JS instead of ~1.82 MB.
- `build.ts` cleans stale hashed assets before rebuilding (lighter dist,
  no stale chunk accumulation).
- CI (`test` job) runs `bun run build:web` then `bun run perf:budget` on
  Ubuntu/Windows/macOS; any budget regression fails the job.
  Note: `.github/workflows/ci.yml` is excluded from the GitHub MCP push by
  workspace App restrictions and is committed locally only.

## Interaction/lightness strategy
- Beginner palette stays ≤24 blocks in 4 families; advanced blocks are in one
  collapsed "More blocks" category (no extra panel chrome).
- Hover/selection and code highlight remain O(blocks hovered) and the 2,000
  statement benchmark in `bun run perf:audit` stays green.
- Loading states are a single lightweight clay card (`loading-panel`), no
  spinner libraries or extra dependencies were added (bundle has zero new
  third-party packages).

## Honest gaps
- Cold-start numbers are from headless Chromium on this Linux container, not
  a Windows 10/11 reference machine; Tauri release startup should be measured
  on Windows CI artifacts when available.
- Browser heap readings come from `performance.memory` in headless Chrome and
  are coarse.
- The before cold-start/heap values were not captured before the lazy split;
  only bundle bytes were recorded before. Rows marked "not recorded" are not
  fabricated.

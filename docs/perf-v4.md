# Pythonia v4 performance pass (stage 48)

Goal: weak-system budgets green, smaller first load, lightweight living UI.

Before → after (v3.0 release → v4 stage 48):
- Entry JS raw: 556.6 KB → **511.7 KB** (stage 48 start → after lazy template/customize import)
- Entry JS gzip: 173.1 KB → **158.5 KB (−8.4%)**
- CSS gzip: **19.9 KB** (budget 30 KB)
- Build splitting: all heavy views/dialogs remain lazy chunks; templates gallery
  + customize wizard now load only when opened (moved out of the entry chunk).
- Existing v3 baseline for reference: 1.82 MB → 522.3 KB raw (−71.4% in stage 36).

Core timings on this build server (`bun run perf:budget`, docs/perf/3.0-after.json):
- codegen 500 statements: 8.6 ms (budget 200)
- validate 500 statements: 3.2 ms (budget 250)
- parse 500 statements: 1.5 ms (budget 200)
- process RSS: 38.8 MB (budget 512 MB)

Weak-system behavior:
- Adaptive quality (`[data-quality]`) drops particles → blur → shadows →
  animation; low-power hides the living background and confetti.
- Reduced-motion stops spring animations and settles instantly.
- Free tutorial ghost cursor hidden in low quality; no canvas particle loop.

Bug sweep: full test suite (346 tests), typecheck, i18n parity, plain-language
and secret audits green; browser EN/FA flows for stages 40–48 run with 0 page
errors. Remaining known limitation: real OS installer builds require the Rust
/ Tauri toolchain on CI; local build endpoint returns a friendly toolchain
message when absent.

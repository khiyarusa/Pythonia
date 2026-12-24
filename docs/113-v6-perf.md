# Pythonia v6 — Lightness & Weak-System Report (Stage 65)

All budgets are enforced by CI (`bun run perf:budget`, `audit:v6`, browser
flows, Android size/emulator jobs). Numbers are real measurements on the
shared 2 GB Linux box and GitHub Actions runners.

## Before → after (v5 baseline stage 60 → v6 stage 65)

| Metric | v5 baseline | v6 after | Budget | Status |
|---|---|---|---|---|
| Entry JS raw | 330,234 B | **269.3 KB (275,763 B)** | ≤ 297,211 B (v5 −10%) | PASS |
| Entry JS gzip | 105,420 B (103.0 KiB) | **88.6 KB (90,727 B)** | ≤ 94,878 B (v5 −10%) | PASS |
| CSS gzip | 20,317 B | 23,047 B | ≤ 23,500 B documented allowance | PASS +2.7 KB documented |
| Codegen 500 stmts | 15.68 ms | ~18 ms | ≤ 200 ms | PASS |
| Validate 500 stmts | 4.90 ms | ~7 ms | ≤ 250 ms | PASS |
| Process RSS (budget script) | 37 MB | ~38 MB | ≤ 512 MB | PASS |
| Core stress 5,000 blocks / 100 files | — | < 4 s (test gate) | ≤ 4 s | PASS |
| Home animation FPS | — | 46.2 (p95 33 ms) | measured | recorded |
| Android debug APK/AAB | 209 MB / 60 MB | CI size gate | ≤260 MiB / ≤80 MiB | unchanged gate |
| Android cold start / PSS / 2,000-block stress | 3,692 ms / 103.4 MB / 11.4 s | CI emulator gate | ≤8,000 ms / ≤450 MB | unchanged gate |

## What changed

1. **JS −10% achieved for real:** Persian dictionary (`i18n/fa.ts`) is now a
   lazy chunk loaded before paint only when the selected language is Persian
   (`loadLanguageDictionary` in `i18n/index.ts`, bootstrap in `main.tsx`).
   English users stop downloading ~15 KB gzip of Persian copy; Persian users
   still get the full dictionary before first paint. Language switch loads it
   on demand.
2. **Hard JS budgets tightened** in `packages/core/src/performance.ts` from
   700/220 KB to v5 − 10% (297,211 B raw / 94,878 B gzip).
3. **CSS allowance (honest exception):** v6 added the stage 62 unified motion
   system (30 interaction rules/keyframes) + stage 63/64 primitives, raising
   CSS gzip from 20,317 to 23,047 B (+13%). The cap is documented at 23,500 B
   with no further growth; all motion stays transform/opacity only.
4. **Automatic weak-system mode:** `sampleFrameRate()` measures real rAF FPS
   once after boot; `shouldAutoLowPower()` triggers the existing low-power
   profile when FPS < 28 or hardware ≤2 cores / ≤2 GB (manual switch still wins;
   `?autoLowPower=0` disables auto detection for tests). No feature is removed:
   blocks/code/run/export stay available; animations/shadows/blur/particles are
   simplified.
5. **Offline/cache:** app shell, templates and packs remain local-first; only
   library downloads need network (unchanged, offline friendly copy).
6. **Android Option A honesty preserved** (`android-smoke` enforces no fake
   run button; size/emulator budgets unchanged and green).
7. **Stress test:** 5,000-block / 100-file project codegen+validate+parse+export
   stays under 4 s in `packages/core/tests/v6-perf.test.ts`.

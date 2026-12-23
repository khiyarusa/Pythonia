# Pythonia v5 Performance & Weak-System Budgets (Stage 57)

Written budgets are enforced in CI (`.github/workflows/ci.yml`), measured on
real artifacts/emulator by `scripts/android-smoke.ts`, `scripts/perf-budget.ts`
and `scripts/bench-v5.ts`. Numbers below are real measurements on the shared
2 GB Linux server and the GitHub Actions Pixel 6 API 34 x86_64 emulator (KVM);
they are not low-end-phone guarantees, and debug builds are larger/slower than
release builds.

## Enforced budgets & latest measured values

| Budget | Limit | Measured | CI gate |
|---|---|---|---|
| Web entry JS raw | ≤ 450 KB | **322.5 KB** | `perf:budget` (existing <1 MB) + test |
| Web entry JS gzip | ≤ 140 KB | **103.0 KB** | `perf:budget` |
| Web CSS gzip | ≤ 30 KB | **19.8 KB** | `perf:budget` |
| Codegen 500 statements | ≤ 200 ms | **~10–56 ms** (run-to-run load) | `perf:budget` |
| Validate 500 statements | ≤ 250 ms | **~3–18 ms** | `perf:budget` |
| Parse 500 statements | ≤ 200 ms | **~2–15 ms** | `perf:budget` |
| App process RSS (budget script) | ≤ 512 MB | **~36 MB** | `perf:budget` |
| Android debug universal APK (arm64+x86_64, debug symbols) | ≤ 260 MiB | **~209 MB** | CI step "Enforce Android size budgets" |
| Android debug AAB | ≤ 80 MiB | **~60 MB** | CI step "Enforce Android size budgets" |
| Android release (test-key pipeline proof, stage 58) | informational | **20 MB APK / 8.6 MB AAB** | ephemeral signing job run 51450585895 (`apksigner`/`jarsigner` verified; not store-shipped) |
| Emulator cold start (`am start -W` TotalTime, debug build) | ≤ 8,000 ms | **3,692 ms** | `android-smoke.ts` fails over budget |
| Emulator app memory (PSS, debug build) | ≤ 450 MB | **103.4 MB** | `android-smoke.ts` fails over budget |
| Large project on emulator | 2,000 blocks / 20 files opens & indexes, no crash | **2,000 blocks indexed, opened in 11.4 s** (includes 3.5 s reload wait) | `android-smoke.ts` asserts index reaches 2,000 + editor present + no page errors/crash |

Stage 57 CI run (51448856814) measurements from the downloaded
`pythonia-android-smoke` artifact `android-smoke.json`:
`coldStartMs: 3692`, `pssMb: 103.4`, `stressBlocks: 2000`,
`stressFiles: 20`, `stressOpenMs: 11412` (includes the scripted 3.5 s reload
wait), `fails: []`, `errors: []`. Debug artifact sizes from the same run:
209 MB APK / 60 MB AAB (within budgets).

## What changed for weak systems (before → after)

- **Export metadata 3.8× faster** (stage 54/57): `exportProjectFiles` used to
  regenerate the entire Python tree in `generateReadme` and `generateEnvExample`
  (3 codegen passes); now one generated tree is reused. 10,000-block project:
  **248–305 ms → 66–89 ms** on the same loaded server, identical bytes.
- **Lazy loading preserved**: Workspace, Settings, Wizard, Tour, Import,
  Templates, Learn, Gallery and all workspace dialogs remain dynamic imports;
  Blockly stays out of the first screen chunk (entry ~322 KB raw).
- **Adaptive quality / low-power / reduced-motion** (existing, verified by
  tests): `[data-quality]` degrades particles/blur/shadows/motion, low-power
  hides living background/confetti, reduced-motion removes springs/sheets;
  audio is synthesized (no audio assets); no particle canvas loop.
- **Android app** uses the same web bundle + Rust native bridge; phone CSS
  keeps the canvas full-screen and panels as bottom sheets instead of a
  multi-column desktop squeeze.
- **No dead dependency additions**: only `@tauri-apps/cli` (build-time, not
  bundled into the web app). Rust core experiment (ZIP) was not shipped
  because measurement showed it slower (see `BENCHMARKS.md`).
- **Big-project stress on emulator**: smoke replaces the saved project with a
  real 2,000-block / 20-file IR, reloads, opens it, waits for the background
  index to report 2,000 blocks, verifies the editor is present, captures
  `android-smoke-stress-en.png`, and fails on page errors/logcat crash.

## Honest losses / limits

- The debug APK is ~209 MB because it is a universal debug build with two
  ABIs and debug symbols; release builds are much smaller, but the
  store-signed release size is only measured once the owner adds Android
  signing secrets (stage 58 pipeline).
- Emulator metrics reflect a virtual SDK 34 Pixel 6 profile with KVM, not a
  real low-end phone; owners should sanity-check on hardware.
- The 2,000-block stress project spreads blocks across 20 files (100 per
  file); a single file with thousands of blocks on the Blockly canvas remains
  heavier (Blockly's own rendering) and should be split across files.
- Cold start is measured on a debug build (`am start -W`), so it is an upper
  bound for release startup; first-ever WebView warmup on emulator can add
  noise between runs.
- JS core timings vary with the shared build box CPU load; budgets keep wide
  margins so genuine regressions still fail CI.

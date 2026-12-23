# Pythonia v5 — Reality Audit, Android Spike & Bug List (Stage 50)

Date: 2026-12-23. Baseline: `v4.0.0` (`main`, commit `0bddf29`), public repo
`khiyarusa/Pythonia`. This document is evidence-based: every "works" claim
points to code and tests that actually exist in this tree; every gap is named
plainly. No feature work was done in stage 50.

## 1. Audit method

- Read the full repository tree (`packages/core/src` 58 modules,
  `apps/desktop/src` 37 modules/components, `src-tauri`, `scripts`, `docs`).
- Ran the full automated suite locally: `bun test` (346 tests, 50 files).
- Ran audit scripts: `audit:secrets`, `audit:i18n`, `audit:plain`,
  `perf:budget`, `build:web`, `typecheck`.
- Inspected every network boundary (`/api/*` callers vs `server.ts` routes),
  every storage boundary (`localStorage` read/write), the Tauri shell and the
  release/CI configuration.
- Checked the published GitHub release `v4.0.0`: **0 assets** attached, and
  `.github/workflows` did not exist in the repository.

## 2. What actually works (verified in this tree)

| Area | State | Evidence |
|---|---|---|
| Project IR, validators, one-click fixes | Real, tested | `packages/core/src/ir.ts`, `validator.ts`; `ir.test.ts`, `validator.test.ts`, deep validation + fuzz in `audit.test.ts` |
| Codegen + exact tree mirror + export (zip/project) | Real, tested with CPython 3.12 | `codegen.ts`, `export.ts`, `export-fs.ts`; `codegen.test.ts`, `export.test.ts`, 500-program conformance corpus `conformance500.test.ts` |
| Python importer / round-trip (Raw Code fallback) | Real, tested | `importer.ts`, `python/importer.py`; `importer.test.ts`, `hardening.test.ts`, `conformance500.test.ts` |
| Blockly editor, typed sockets, live code mapping | Real, browser-tested by scripts | `apps/desktop/src/components/BlockEditor.tsx`, `blockly/*`; 52+ blocks, `scripts/shots-stage*.ts` |
| Runner/console (local API server) | Real when `bun run serve` runs | `runner.ts`, `server.ts`, `RunConsole.tsx`; `runner.test.ts`, `flow.test.ts` |
| Debugger, test runner, REPL, profiler | Real but trace/line-oriented limits | `debugger.ts`, `testing-runner.ts`, `repl.ts`, `profiler.ts`; `debugger.test.ts`, `live.test.ts` |
| Templates, packs, marketplace, gallery | Real local-first implementations; local-only community | `templates.ts`, `library-packs.ts`, `marketplace.ts`, `gallery.ts`; respective tests |
| Autosave journal + atomic-ish save | Real journal + recovery, but failure path is silent (BUG-021) | `packages/core/src/autosave.ts`, `apps/desktop/src/irStore.ts`; `apps/desktop/tests/` |
| i18n EN/FA/ES + RTL | Real EN/FA parity, ES partial long-form fallback | `apps/desktop/src/i18n/*`; `audit-i18n.ts`, `i18n.test.ts` |
| Tauri 2 desktop shell | Config + Rust stub only; never compiled in repo CI before v5 | `src-tauri/tauri.conf.json`, `src-tauri/src/lib.rs`; `release-config.test.ts` (config-only checks) |
| CI / release workflows | **Were missing from repo**; release `v4.0.0` has no assets | `git ls-files .github` empty before stage 50; `gh release view v4.0.0 --json assets` returned `[]` |
| Android app | **Did not exist** | No `src-tauri/gen/android`, no Android workflow, no APK/AAB artifact |
| Screenshots in repository | Absent (binary assets not committed) | `docs/screenshots` does not exist in git; scripts only write locally |

## 3. What is partial, stub, simulated or missing (honest list)

1. **Android (P0 for v5).** There is no Android project, no Gradle build, no
   APK/AAB, no emulator install and no mobile UI. Tauri's mobile entry point
   attribute exists in `src-tauri/src/lib.rs` but was never generated/built.
2. **Packaged desktop app API gap (P1).** All API features (Run, Import,
   Debug, Tests, Packages, Prerequisites, REPL, Profiler, Executable export)
   call relative `/api/*` endpoints served by `packages/core/src/server.ts`
   (`bun run serve`). The Tauri app registers only `app_info` in
   `src-tauri/src/lib.rs` and starts no local server or sidecar. In a packaged
   Tauri window those fetches hit the asset protocol and fail (the console
   shows the friendly offline/network message rather than running Python).
   This was noted for Stage 16 in PROGRESS but never wired.
3. **Installers / releases were never built in CI.** `v4.0.0` was tagged but
   the GitHub Release has zero assets; `.github/workflows` was absent (binary
   and workflow files were excluded from the earlier MCP-only push channel).
   Stage 50 restores baseline `ci.yml`/`release.yml` and generated Tauri icons
   so CI can actually build and verify artifacts.
4. **Debugger is trace-replay** (not live pause/attach), **pytest CLI is not
   invoked** (built-in harness only), **community gallery/moderation and
   ratings are device-local**, **updater signature is optional unless the
   owner sets `UPDATE_SIGNING_KEY`**, **pack permissions are advisory**, and
   **OS-level sandbox enforcement** beyond temp dir/minimal env/timeout/output
   cap is not implemented.
5. **Mobile UX absent.** Layout is desktop-first with responsive breakpoints
   (no bottom navigation, no safe-area insets, no touch-sized hit targets
   guarantee, no slide-up sheets, panels still compete for width on phones).
6. **Browser flows are not in CI.** `scripts/shots-stage*.ts` exist but no
   workflow ran them; screenshots were local-only. v5 CI should at least run a
   compact smoke/screenshot job for desktop and the Android emulator.
7. **Spanish long-form fallback** remains (UI dictionary only); acknowledged
   since Stage 18.

## 4. Prioritized bug list for Stage 55

Severity order: crash/data loss > wrong output > UI/usability. Each item will
get a failing regression test first (where feasible), a minimal fix, a BUGLOG
entry and evidence in PROGRESS.

| ID | Pri | Bug | Evidence / root cause | Planned fix |
|---|---|---|---|---|
| BUG-021 | P1 | Autosave failure is silent; edits can be lost with no warning | `Workspace.tsx` autosave effect ignores `saveProjectIR()` returning `false` (quota/private-mode); badge stays "Saving…" and reload loses the last edit; `irStore.ts` swallows exceptions | Surface a clear EN/FA "Couldn't save on this device" banner with retry + immediate Export suggestion; keep journal; unit/browser regression simulating `localStorage.setItem` throw |
| BUG-022 | P1 | Packaged Tauri desktop app cannot run/import/debug because no local API runtime is wired | `server.ts` is only started by `bun run serve`; Tauri `lib.rs` has only `app_info`; UI fetches relative `/api/*` | Honest platform status banner + at minimum wire Tauri invoke bridge for core run/validate paths if feasible; otherwise clearly label offline limitation in UI and keep server-backed dev flow; evidence in docs. (Tracked explicitly in stage 55) |
| BUG-023 | P2 | Server boundary test is flaky/slow on loaded CI | `hardening.test.ts` POST `/api/packages/venv` with `../../etc` creates a real venv and can exceed Bun's 5s default timeout under load (observed locally; passes alone) | Validate projectId format early at the API boundary (reject path-like/oversized ids 400) and keep a generous timeout; regression test asserts fast 400 |
| BUG-024 | P2 | Release workflow passed file paths as literal release notes to `make-release-manifest.ts` (new baseline workflow) | `scripts/make-release-manifest.ts` expects note text, not file paths; previous workflow absent | Read EN/FA note files into variables before calling the script; test/workflow check in release-config tests |
| BUG-025 | P2 | `src-tauri/icons/*` referenced by config were missing from git, breaking Tauri builds | `release-config.test.ts` checks icon existence; `src-tauri/icons` absent | Regenerated icons via `scripts/make_icons.py` (stage 50) and add CI check |
| BUG-026 | P2 | CI/release workflows not committed, so tests referencing them failed and no artifact was ever produced | `git ls-files .github` empty; tests ENOENT | Commit baseline `ci.yml`/`release.yml` (stage 50), extend with Android jobs (stage 51/52) |
| BUG-027 | P2 | Android WebView/mobile lacks a real download/share path and shows desktop API errors | No mobile bridge; blob download behavior in Android WebView unverified | Provide mobile-safe export/share (Tauri command or system share) + clear "Run on computer" guidance on Android (stages 51–53); verify on emulator |
| BUG-028 | P3 | First screen / mobile navigation still cluttered for zero-knowledge beginners | Home has hero + 3 cards + list + topbar 6 nav items; no bottom nav; tests confirm 3 choices but extra chrome remains | Stage 53 bottom nav ≤4 + sheets; Stage 56 home ≤3 large choices with secondary items behind "More" |
| BUG-029 | P3 | Snapshot/screenshot evidence not reproducible in CI | No workflow runs browser flows; `docs/screenshots` untracked | Add compact CI browser smoke + emulator screenshot artifact; store manual evidence summary in PROGRESS |
| BUG-030 | P1 | Fresh clone `bun run build:web` crashed when `apps/desktop/dist` did not exist | `apps/desktop/build.ts` line 3 called `readdirSync("dist")` before any `try`/exists guard (`.catch` is not a function on sync API); local dist was previously pre-existing | Fixed in stage 50: removed the dead line; CI fresh-checkout build proves it |
| BUG-031 | P1 | Windows CI failed 19 tests: CRLF from Python pipes, cp1252 Unicode output, and `ROOT + "/..."` paths | First real Windows CI run showed `Hello, world!\r\n` mismatches, Persian encoding failures, and `/D:/a/...` ENOENT in `a11y-i18n.test.ts` / `marketplace.test.ts` | Fixed in stage 50 follow-up: runner normalizes CRLF across chunks (`createNewlineNormalizer` + test), test preload forces UTF-8 for Python and normalizes subprocess text, paths use `join()` |

Non-bugs / known limitations kept honest: trace-replay debugger, local-only
gallery, advisory pack permissions, OS sandbox limits, Spanish long-form
fallback, pytest external runner not installed.

## 5. Android spike — locked versions and decisions

### 5.1 Locked toolchain (2026-12-23)

| Component | Locked version | Reason |
|---|---|---|
| Tauri crate (`tauri`, `tauri-build`) | **2.13.1** (2.x series, exact in Cargo.toml once generated; `Cargo.lock` committed) | Latest stable 2.x; MSRV 1.92 per crates.io |
| Tauri CLI | **2.13.1** (`cargo install tauri-cli --version 2.13.1 --locked`; npm `@tauri-apps/cli@2.13.1`) | Must match crate major/minor for Android codegen |
| `@tauri-apps/api` | **2.13.0** | Latest 2.x JS API matching CLI |
| Rust toolchain | **1.92.0** (CI `dtolnay/rust-toolchain@1.92.0`) | Required by Tauri 2.13.1 |
| JDK | **Temurin 17** (`actions/setup-java@v4`, distribution temurin, java-version 17) | AGP/Tauri Android standard; JDK 21 unsupported by some AGP versions |
| Android SDK platform | **android-37.0** (template compileSdk/targetSdk 37) | Locked to the Tauri 2.13.1 generated template (it emits 37); confirmed installed as `platforms;android-37.0` |
| Android build-tools | **37.0.0** | Matching template platform |
| Android NDK | **27.2.12479018** | Tauri 2 Android docs baseline (r27); pinned via sdkmanager |
| minSdk | **24** (Android 7.0) | Tauri 2 default; covers >97% devices, keeps APK smaller |
| Gradle/Kotlin | As generated by Tauri 2.13.1 template, pinned in `gen/android` wrapper | Do not drift from Tauri template |
| CI emulator | API **34**, `google_apis`, `x86_64` via `reactivecircus/android-emulator-runner@v2` | Stable KVM-backed runner image |

### 5.2 App identifier decision (irreversible — documented)

- **Mobile identifier: `app.pythonia.mobile`.**
- **Desktop keeps `app.pythonia.desktop`.**

Rationale: the mobile app has different capabilities (no bundled CPython
runtime, different permissions/size profile) and is distributed through a
separate store listing/sideload track. Reusing the desktop identifier would
tie upgrades/uninstalls across platforms and make future store publishing
confusing. Changing an identifier after store publication creates a new app,
so this is locked now.

### 5.3 Python-on-Android decision — Option A (honest, no fake execution)

**Decision: Option A.** The Android app is a real block editor + live Python
code preview + real project export/share. It does **not** bundle CPython and
never pretends to run Python. Where the Run action would be, it explains in
plain EN/FA that Python runs on a computer and offers one-tap guidance to
open/share the real project files there.

Why not Option B (Chaquopy/custom CPython):

- Chaquopy injects CPython per ABI (~20–40 MB+ before user packages), needs
  Gradle/AGP version pinning incompatible with Tauri's generated template, and
  real package installation on Android needs a separate pip flow. It would
  bloat the APK and cold start on weak phones, contradicting the v5
  lightweight budget.
- Verifying real `print()` execution on the CI emulator with Chaquopy would
  require a full Gradle/Python toolchain spike; the plan explicitly forbids
  claiming Android Python execution without installed-emulator evidence. We
  choose the honest default rather than ship an unverified stub.
- A future WASM interpreter (e.g. Pyodide) can be evaluated separately with
  real size/startup measurements; it is not part of 5.0.0.

Consequence for acceptance: on the emulator smoke test we verify app launch,
creating a sample project, seeing the generated Python code, and exporting /
sharing the project (plus EN/FA screenshots). We explicitly document that
executing Python remains a desktop/computer step.

### 5.4 Android permission posture (to implement in stage 51)

Minimal manifest only: `INTERNET` is not needed for offline editing, so the
default Tauri template permissions will be pruned to what the WebView and
file/share flow actually require; any runtime permission must have a plain
EN/FA reason in `docs/android-release-fa.md`. No location, camera, contacts,
storage-wide or background permissions.

## 6. Stage 50 changes / exit evidence

- Added `docs/audit-v5.md` (this file).
- Regenerated missing Tauri desktop icons (`src-tauri/icons/*`) with
  `scripts/make_icons.py` (needed by existing release-config test and builds).
- Added baseline `.github/workflows/ci.yml` and `release.yml` (tests matrix,
  typecheck, audits, web build, perf budgets, desktop check, Windows NSIS +
  smoke; release manifest + GitHub Release publishing).
- Stabilized the slow server-boundary test timeout
  (`packages/core/tests/hardening.test.ts`) and added the audit/decision guard
  test (`packages/core/tests/v5-audit.test.ts`).
- No new product features were built in stage 50.

## 7. Stage 55 status update (after fixes)

| ID | Status | Evidence |
|---|---|---|
| BUG-021 | Fixed | `irStore.ts` + `Workspace.tsx` save-error banner + `apps/desktop/tests/save-failure.test.ts` |
| BUG-022 | Mitigated/documented | honest EN/FA offline copy + Export CTA in `RunConsole.tsx`; packaged desktop runner sidecar remains a documented gap (blocks/code/export/native save work) |
| BUG-023 | Fixed | server `projectId` format validation + `packages/core/tests/v5-bugs.test.ts` |
| BUG-024 | Fixed | `release.yml` note variables + workflow tests |
| BUG-025 | Fixed | icons committed (stage 50) |
| BUG-026 | Fixed | CI/release workflows committed + green runs |
| BUG-027 | Fixed (scoped) | mobile native save bridge + copy fallback + honest guide; SAF picker not added (documented) |
| BUG-028 | Fixed | phone bottom nav ≤4, home ≤3 choices + More options |
| BUG-029 | Fixed | browser-flows + emulator smoke artifacts in CI |
| BUG-030 | Fixed | fresh-checkout `build:web` guard + CI proof |
| BUG-031 | Fixed | Windows portability preload/normalizer + green Windows CI |
| BUG-032..036 | Fixed | Android build/emulator fixes in BUGLOG |

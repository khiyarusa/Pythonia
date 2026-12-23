# Pythonia 5.0.0 — Release Notes (English)

Pythonia 5.0 is a **fix and delivery release**, not a feature dump. It finally
ships a **real Android app** built in GitHub Actions, a much calmer phone UI,
honest wording everywhere, measurable performance work and a deep bug-fix
pass. Your 4.0 projects open unchanged (see `docs/migration-4.0-to-5.0.md`).

## Highlights in 5.0

- **Real Android APK/AAB from CI (stages 51–52).** Tauri 2.13.1 Android
  project in `src-tauri/gen/android`, identifier `app.pythonia.mobile`
  (desktop keeps `app.pythonia.desktop`), brand adaptive launcher icons,
  minimal manifest (`INTERNET` only, for optional update check; no
  location/camera/storage permissions), separate mobile capability, minSdk 24
  / targetSdk 37. GitHub Actions builds a real debug APK and AAB with
  checksums, then a KVM Android 34 emulator job installs the APK, launches the
  app, creates a project through the real wizard, verifies live Python code,
  export preview, Persian RTL, reload persistence, and uploads screenshots +
  smoke report + logcat (zero crashes). **209 MB debug APK / 60 MB debug AAB**
  (debug symbols + 2 ABIs; release signing is owner-secret gated).
- **Honest Android runtime — Option A (no fake execution).** The Android app
  is a real block studio + live Python code + validation + real project export
  (`.py`/`.zip`/README/pyproject/requirements) + share links + copy code. It
  does **not** bundle CPython and never pretends to run Python: the Run step
  shows a plain EN/FA “Run it on your computer” guide with one-tap Export /
  Share / Copy, and no Run button exists on Android. Execution remains a
  computer step (export → open in Pythonia desktop or `python main.py`).
- **Tidy, touchable phone UI (stage 53).** Four-item bottom navigation (Home,
  Build, Learn, More), full-screen canvas, slide-up bottom sheets for
  Files/Code/Run with tap-to-close scrim, ≥44 px touch targets, pinch zoom with
  narrow start scale, safe-area/notch handling (verified on emulator status
  bar/gesture bar), portrait/landscape responsive CSS, dark mode, reduced
  motion, and full Persian RTL mirroring.
- **Beginner first success < 5 minutes (stage 56).** Home has at most three
  big choices — New project, Continue previous, Learn — with open `.py`,
  templates, gallery and all projects behind one closed “More options”
  disclosure. The skippable live 4-step guide takes a ready project → confirm/
  add a block → run (desktop) or honest guide (phone) → change one message →
  see live code change → export. Automated EN/FA desktop + phone scenario and
  a human checklist are in `docs/beginner-acceptance-v5.md`.
- **Native Rust bridge where it is suitable; honest no-go for CPU hot paths
  (stage 54).** Typed versioned commands (`api_version: 1`) handle app/core
  info and safe export saving (base64/size/path validation, sanitization,
  atomic temp+rename write, unit-tested pure Rust, compiled for desktop +
  Android). Profiling showed the JS IR/codegen/validator/search/export core is
  already fast; a pure-Rust deterministic ZIP writer matched JS bytes exactly
  but was **slower** in measurement (0.64× on 3 MB) so it was **not shipped**
  and is kept only as a reproducible benchmark. Export metadata reuse made
  10k-block file export **3.8× faster** (248 ms → 66 ms) with identical output.
- **Deep bug fixes (stage 55).** BUG-021 silent autosave failure now shows a
  clear EN/FA banner with retry/export; BUG-022 misleading desktop offline copy
  replaced by honest guidance + Export button (native desktop Python sidecar
  remains a documented gap); BUG-023 API rejects path-like project ids fast;
  BUG-024 release workflow passes note text not paths; cross-platform Windows
  portability fixes (CRLF/UTF-8/path/tmpdir); strict runner output byte cap;
  corrupt-input fuzzing; Android build/emulator fixes (tauri script, setup v4,
  duplicate launcher color, emulator shell cwd, edge-to-edge overlap).
- **Weak-system budgets in CI (stage 57).** Written budgets for web bundle
  (entry 322.5 KB raw / 103.0 KB gzip JS, CSS 19.8 KB gzip), core timings,
  Android debug sizes (APK ≤260 MiB, AAB ≤80 MiB), emulator cold start
  (≤8 s), memory (≤450 MB PSS) and a 2,000-block / 20-file project stress run
  on the emulator; report in `docs/perf-v5.md`.
- **Android release pipeline + Persian install guide (stage 58).** Debug
  APK/AAB always attached; store-signed release AAB/APK built only from owner
  GitHub Secrets (`ANDROID_KEY_BASE64`, `ANDROID_KEY_ALIAS`,
  `ANDROID_KEY_PASSWORD`) with `apksigner` + `jarsigner` verification and a
  clear skip note when secrets are absent. `docs/android-release-fa.md` has
  the Persian sideload guide (unknown sources, Play Protect) and Play Store
  checklist. Updates are store/manual only — no fake mobile auto-updater.

## Download & install

- **Android (testing/sideload):** download the debug APK/AAB from this
  release (`Pythonia-5.0.0-android-debug.apk` / `.aab`) and follow
  `docs/android-release-fa.md`. A Play Store-ready signed AAB is produced when
  the owner configures the Android signing secrets and re-runs the Release
  workflow.
- **Desktop:** Windows NSIS installer, Linux `.deb`, macOS `.dmg` (built on
  GitHub Actions from `v5.0.0`; OS code-signing certificates remain owner
  items). Verify files against `SHA256SUMS.txt`.
- **From source:** `bun install && bun test && bun run build:web && bun run serve`.

## Verification

- `bun test`: 380+ tests across 55+ files; typecheck 0; `audit:secrets`,
  `audit:i18n` (EN/FA parity), `audit:plain` (1,000+ strings, 0 unglossed
  jargon), `perf:budget` green.
- CI: Ubuntu + Windows tests, desktop Rust cargo check + standalone Rust unit
  tests + benchmark, headless Chrome phone + beginner flows (EN/FA), Android
  debug APK/AAB, Android emulator install/UI smoke with screenshots, and
  full-CI Windows NSIS + macOS check evidence (see `PROGRESS.md`).
- Round-trip law preserved: 500-program conformance corpus, hardening fuzz and
  export determinism tests remain green; unsupported Python stays verbatim Raw
  Code.

## Honest limitations

- Android has **no on-device Python execution** (Option A by design); it
  never shows simulated output as real execution.
- Store-signed Android AAB/APK requires the owner’s keystore secrets; without
  them the release attaches verified **debug** APK/AAB and a skip note.
- Packaged Tauri desktop still needs the local Pythonia helper/server to run
  Python; the window clearly explains this and offers Export (blocks, live
  code, validation, export and native file save work).
- Mobile export falls back to app-safe storage on scoped-storage devices (no
  system file picker yet; copy code + share link work everywhere).
- Emulator metrics are from a virtual Pixel 6 API 34 x86_64 profile with KVM,
  not a real low-end phone; a real-device walkthrough by the owner is still
  recommended. OS code-signing certificates for Windows/macOS and the updater
  signing secret remain owner items.
- Known non-critical limits kept from earlier releases: trace-replay debugger,
  local-only gallery/ratings, advisory pack permissions, pytest not invoked
  directly, Spanish long-form fallback (UI dictionary only).

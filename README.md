# Pythonia

Pythonia makes Python programs from blocks. A Folder block makes a folder, a
File block makes a `.py` file, and you snap blocks together to build classes,
functions, loops and logic. The Python code appears live beside the blocks.
Export gives you the same folders and files you built.

English and Persian (RTL) are supported, with a phone-first layout.

## What it does and does not do

- On Windows, macOS and Linux, the desktop app can run Python on the same
  computer when the local helper is available. If it is not running, export
  the project and run it with Python on a computer.
- Android is an editor and exporter. It does not run Python on the phone.
  Export the project and run it on a computer.
- Projects are saved on this device. There are no accounts.
- Third-party libraries are installed into a project library folder only when
  you ask for them.

## Pythonia 7.0 — the canvas is the app

Download 7.0.0 from the GitHub Release:
https://github.com/khiyarusa/Pythonia/releases/tag/v7.0.0
(Windows NSIS installer, Linux `.deb`, macOS `.dmg`, Android debug APK/AAB,
`SHA256SUMS.txt`, `update.json`, `sbom.json`). Read the release notes:
[English](docs/release-notes-7.0.0-en.md) ·
[فارسی](docs/release-notes-7.0.0-fa.md). Upgrade guide:
[docs/migration-6.0-to-7.0.md](docs/migration-6.0-to-7.0.md).

![Pythonia 7 home in English](docs/screenshots/stage78-home-desktop-en.png)
![Pythonia 7 workspace in English](docs/screenshots/stage71-workspace-1366x768-en.png)
![Pythonia 7 home in Persian](docs/screenshots/stage78-home-desktop-fa.png)
![Pythonia 7 workspace in Persian](docs/screenshots/stage71-workspace-1366x768-fa.png)

- The block canvas owns the screen: measured on the Blockly surface,
  1366×768 canvas share went from 0.545 → **0.907** (usable 0.457 → **0.838**);
  phone 390×844 from 0.618 → **0.948** (usable 0.335 → **0.847**).
- Slim 44px top bar, 52px physical right rail in English and Persian, slim
  52px/40px toolbox, floating panels that never resize the canvas.
- Right-rail tips (at most 3), 7-click first success in EN/FA desktop+phone,
  skippable guide, vertical-letter detector 80 states / 0 flags.
- Plain EN/FA/ES text, banned-phrase audit in CI, creator corner in About
  only: Made by Amin · Telegram: @mozrd.
- 42-interaction motion catalog, 59.9 fps median during panel-open block
  drag, Calm and low-power modes, contrast AA and keyboard rail walk.
- Entry JS gzip 90,731 → **82,655 B (−8.9%)**; CSS gzip 27,216 B
  (+18% vs v6, documented allowance 27,400 B). Honest limit: 1000-block
  single-file pan is 27.5 fps.

## Highlights in 5.0 (fix update)
- **Real Android app (APK/AAB from GitHub Actions)** — Tauri 2 Android
  project, identifier `app.pythonia.mobile`, brand adaptive icons, minimal
  permissions (`INTERNET` only for optional update check), minSdk 24 /
  targetSdk 37. Debug APK/AAB are built in CI, installed and exercised on an
  Android 34 emulator (create project, view live code, export preview, FA RTL,
  reload persistence), with screenshots + smoke report + logcat artifacts.
- **Honest Android runtime (Option A)** — Android is a real block studio +
  live Python code + validation + real project export/share/copy. It does
  **not** bundle CPython and never fakes execution: the Run step shows a plain
  EN/FA “Run it on your computer” guide (export → run on a computer) and has no
  Run button. See [docs/android.md](docs/android.md) and the Persian sideload
  & Play checklist in [docs/android-release-fa.md](docs/android-release-fa.md).
- **Tidy touch phone UI** — 4-item bottom navigation (Home / Build / Learn /
  More), full-screen canvas, slide-up sheets for Files/Code/Run, ≥44 px
  targets, pinch zoom, safe areas/notch, dark mode, reduced motion, full
  Persian RTL.
- **Beginner first success < 5 minutes** — home with at most 3 big choices
  (New project, Continue previous, Learn), everything else behind “More
  options”; skippable live 4-step guide; automated desktop + phone EN/FA
  scenario and human checklist in
  [docs/beginner-acceptance-v5.md](docs/beginner-acceptance-v5.md).
- **Rust native bridge, honest core benchmark** — typed versioned Tauri
  commands (`api_version: 1`) for app/core info and safe native export save
  (atomic writes, path/size validation, compiled for desktop + Android). The
  JS IR/codegen/validator/search core stayed in JS because profiling showed no
  Rust win; the Rust ZIP experiment matched bytes but was slower, so it was not
  shipped ([BENCHMARKS.md](BENCHMARKS.md)). Export metadata reuse made
  10,000-block file export **3.8× faster** (248 → 66 ms) with identical output.
- **Deep bug fixes** — visible autosave failure banner with retry/export,
  honest desktop run/export guidance, fast API project-id validation, release
  workflow note fix, Windows CRLF/UTF-8/path fixes, strict output byte cap,
  corrupt-input fuzzing.
- **Weak-system budgets in CI** — web bundle 322.5 KB raw / 103.0 KB gzip JS,
  CSS 19.8 KB gzip; Android debug APK ≤260 MiB / AAB ≤80 MiB; emulator cold
  start, PSS memory and a 2,000-block / 20-file stress project measured in CI
  ([docs/perf-v5.md](docs/perf-v5.md)).
- **Android release pipeline** — debug APK/AAB always attached; store-signed
  AAB/APK built only from owner GitHub Secrets (keystore aliases/password) with
  `apksigner`/`jarsigner` verification and a transparent skip note when
  secrets are absent; no fake mobile updater.

## Download & install (7.0.0)

Download from the GitHub Release `v7.0.0`:
https://github.com/khiyarusa/Pythonia/releases/tag/v7.0.0

- **Android (sideload/testing):** `Pythonia-7.0.0-android-debug.apk` (and
  `.aab`) — real CI build verified on the emulator. Follow the Persian guide
  in [docs/android-release-fa.md](docs/android-release-fa.md) (allow unknown
  sources, Play Protect warning). A Play Store-signed AAB is produced when the
  owner adds `ANDROID_KEY_BASE64`, `ANDROID_KEY_ALIAS`,
  `ANDROID_KEY_PASSWORD` secrets and re-runs the Release workflow.
- **Desktop:** Windows NSIS installer, Linux `.deb`, macOS `.dmg` built by
  GitHub Actions on the tag. Verify everything with `SHA256SUMS.txt`.

## Quick start (developers)

```bash
bun install
bun test                 # 380+ automated tests
bun run typecheck
bun run audit:secrets    # secret scan
bun run audit:i18n       # EN/FA parity + Persian long-form
bun run audit:plain      # plain-language jargon gate
bun run build:web        # bundle UI into apps/desktop/dist
bun run serve            # http://localhost:4173
bun run perf:budget      # bundle/core/RSS budgets
bun run cli -- version   # headless CLI
```

Python 3.10+ is used for codegen verification, importing existing projects,
running code and tests. The desktop shell lives in `src-tauri/` (Tauri 2), the
Android project in `src-tauri/gen/android` (Tauri 2.13.1, see
[docs/android.md](docs/android.md)). Heavy builds (Android APK/AAB, desktop
installers, emulator smoke) run only on GitHub Actions.

## Verification

Every stage records real evidence in [PROGRESS.md](PROGRESS.md): tests, build
output, CI run links, EN/FA screenshots, emulator smoke JSON and known
limitations. See also [BUGLOG.md](BUGLOG.md), [BENCHMARKS.md](BENCHMARKS.md),
[docs/audit-v5.md](docs/audit-v5.md), [docs/perf-v5.md](docs/perf-v5.md),
[docs/release-notes-7.0.0-en.md](docs/release-notes-7.0.0-en.md),
[docs/release-notes-7.0.0-fa.md](docs/release-notes-7.0.0-fa.md),
[docs/migration-6.0-to-7.0.md](docs/migration-6.0-to-7.0.md) and the v7
evidence in `docs/perf/` and `PROGRESS.md`.

## Honest limitations

- **Android does not run Python on the device** (Option A by design): build,
  edit, live code, validation, export, share/copy work offline; executing
  Python remains a computer step with a clear in-app guide. No simulated
  output is ever presented as execution.
- **Store-signed Android AAB/APK needs the owner’s keystore secrets.** Without
  them the Release attaches verified **debug** APK/AAB and a skip note. The
  debug APK is large (~209 MB universal, 2 ABIs + debug symbols).
- **Packaged Tauri desktop** still needs the local Pythonia helper
  (`bun run serve`) to execute Python; the window explains this honestly and
  offers one-click Export. Blocks, live code, validation, export and native
  file save work in the packaged window.
- **Mobile export save** uses app-safe folders on scoped-storage devices
  (no system file picker yet); copy code and share link work everywhere.
- **Emulator metrics** come from a virtual Pixel 6 API 34 x86_64 profile with
  KVM, not a real low-end phone; real-device walkthrough is an owner item.
  OS code-signing certificates (Windows/macOS), updater signing secret and
  Play Store upload are owner items.
- Non-critical limits kept from earlier releases: trace-replay debugger,
  local-only gallery/ratings, advisory pack permissions, pytest not invoked
  directly (built-in test harness), Spanish long-form fallback (UI dictionary
  only).
- v7 measured losses: 1000-block single-file canvas pan runs at 27.5 fps
  (median, p95 83 ms); CSS gzip grew 23,047 → 27,216 B (+18%) for the new
  shell, tips, text policy and motion; the importer of 500 Python statements
  takes about 94 ms; Android release builds remain debug-signed until the
  owner adds keystore secrets.

## Layout

- `packages/core` — IR, validator, codegen, importer, runner, debugger, test
  runner, packages, templates, learning, gallery, updater, CLI, local API
- `apps/desktop` — React/TypeScript UI, design tokens, i18n (EN/FA/ES),
  Blockly editor, mobile sheets/bottom nav, native bridge, a11y helpers
- `src-tauri` — Tauri 2 desktop shell, Rust native commands, platform bundle
  configs, `gen/android` Gradle project
- `docs` — design docs, stage specs, release notes, audit/perf v5 docs,
  Android permission/sideload guides, screenshots
- `scripts` — screenshots/browser flows, Android emulator smoke, signing,
  release manifest, benchmarks, audits

## License

Open source (see LICENSE).

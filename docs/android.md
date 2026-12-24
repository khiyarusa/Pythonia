# Pythonia Android — Build, Permissions & Runtime Notes

Stage 51–52 source of truth for the Android project in `src-tauri/gen/android`.
Android identifier: **`app.pythonia.mobile`** (desktop stays
`app.pythonia.desktop`). App version follows `package.json` via
`tauri.android.conf.json` (Android `versionName`); `versionCode` is derived by
Tauri from semver (`major * 1_000_000 + minor * 1_000 + patch`).

## Locked toolchain

| Tool | Version |
|---|---|
| Tauri CLI / crate | 2.13.1 |
| Rust | 1.92.0 (Android targets: `aarch64-linux-android`, `armv7-linux-androideabi`, `i686-linux-android`, `x86_64-linux-android`) |
| JDK | Temurin 17 |
| Android SDK platform / build-tools | `platforms;android-37.0`, `build-tools;37.0.0` (matches generated Tauri template `compileSdk = 37`) |
| Android NDK | 27.2.12479018 (`NDK_HOME`) |
| minSdk / targetSdk | 24 / 37 (template baseline) |
| Gradle / AGP / Kotlin | 9.9.2 / 9.5.2 / 2.2.10 (pinned by Tauri 2.13.1 template wrapper) |
| CI emulator | API 34, `google_apis`, `x86_64` |

The transitive `cargo-platform` crate is pinned to `=0.3.2` in
`src-tauri/Cargo.toml`: release 0.3.5 requires Rust 1.97 and broke run
51608014401. CI resolves the dependency graph with `cargo generate-lockfile` before
the Android build, so the pinned graph is locked without changing the locked
Rust version.

## Permissions (minimal)

| Permission | Why (EN) | دلیل (FA) |
|---|---|---|
| `android.permission.INTERNET` | Only for the optional "Check for updates" call to GitHub Releases in Settings. The block editor, live code, import/export and local saving work fully offline. | فقط برای بررسی اختیاری به‌روزرسانی از گیت‌هاب در تنظیمات. ساخت بلاک، کد زنده، خروجی و ذخیرهٔ محلی کاملاً آفلاین کار می‌کنند. |

Removed from the generated template: Android TV `leanback` feature/launcher
category (no TV UI), no location/camera/microphone/contacts/storage-wide
permissions, no background services. `FileProvider` stays internal
(`exported="false"`, `grantUriPermissions="true"`) so any future system share
uses a safe scoped URI. `usesCleartextTraffic` is `true` only in debug builds
(for the local dev server) and `false` in release builds.

## Runtime behaviour (honest Option A)

The Android app is a real Pythonia block studio: create/open projects, edit
blocks, see generated Python live, validate, export the exact project files
(`.py`, `.zip`), and share project links. It **does not bundle CPython**, so
there is no Python execution on the device; the Run action explains in plain
EN/FA that programs run on a computer and shows how to move the project there.
No simulated output is ever presented as real execution.

## Local generation (already committed)

```bash
# One-time generation (run on a machine with JDK 17 + Android SDK/NDK):
bun x @tauri-apps/cli@2.13.1 android init --ci --skip-targets-install
bun x @tauri-apps/cli@2.13.1 icon src-tauri/icons/icon.png
```

`src-tauri/gen/android/.gitignore` excludes build outputs, `local.properties`,
keystores and generated Tauri config; the Gradle project sources are committed.
Heavy builds run only on GitHub Actions (`.github/workflows/ci.yml` Android job
and `release.yml`); the small build box never runs Gradle/Rust compilation.

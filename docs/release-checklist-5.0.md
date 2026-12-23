# Release 5.0.0 — Checklist & Evidence

Date: 2026-12-23. Version **5.0.0** everywhere (`package.json`,
`packages/core/package.json`, `apps/desktop/package.json`,
`src-tauri/Cargo.toml`, `src-tauri/tauri.conf.json`,
`src-tauri/tauri.android.conf.json`, core `APP_VERSION`).

## Local verification (completed on the build server)

- [x] Stages 50–59 executed in order with commits pushed to `main` and green
      CI runs recorded per stage in `PROGRESS.md` (links at each stage).
- [x] `bun test` — full suite green (380+ tests; includes new v5 audit,
      Android config, mobile UI/native, save-failure, corrupt-input fuzz,
      release/signing pipeline, benchmark/perf budget suites; 500-program
      conformance corpus still green).
- [x] `bun run typecheck` — 0 errors.
- [x] `bun run build:web` — lazy chunks preserved; entry ~322 KB raw /
      ~103 KB gzip JS, CSS ~19.8 KB gzip.
- [x] `bun run perf:budget` — all budgets green; `docs/perf-v5.md` written.
- [x] `bun run audit:secrets` — zero findings (no keystore/secrets in repo;
      synthetic tokens only in tests).
- [x] `bun run audit:i18n` — EN/FA parity + placeholders + Persian long-form.
- [x] `bun run audit:plain` — 1,000+ EN strings, 0 unglossed banned jargon, 15
      glossary terms.
- [x] `bun run sbom` — CycloneDX `docs/sbom.json` regenerated for 5.0.0.
- [x] BEGINNER ACCEPTANCE: automated desktop + phone EN/FA first-success
      scenario (`scripts/shots-stage56.ts`) green in CI with 0 page errors;
      human checklist in `docs/beginner-acceptance-v5.md` (owner sign-off
      item below).
- [x] Android real build + emulator proof: debug APK/AAB built in GitHub
      Actions with checksums; installed/launched on Android 34 x86_64 emulator;
      wizard project created, live code + export preview verified, FA RTL,
      reload persistence, no logcat crash; screenshots + smoke report uploaded
      (`pythonia-android-smoke`); debug sizes 209 MB APK / 60 MB AAB; cold
      start/memory/2000-block stress metrics in `docs/perf-v5.md`.
- [x] Android signing pipeline: owner-secret gated release job +
      ephemeral-key CI signing test (apksigner/jarsigner verification)
      recorded in stage 58 evidence; no keystore committed.
- [x] Rust bridge commands + unit tests in CI; ZIP experiment parity/loss
      documented in `BENCHMARKS.md` and not shipped.
- [x] Release docs: `docs/release-notes-5.0.0-en.md` / `-fa.md`,
      `docs/migration-4.0-to-5.0.md`, this checklist,
      `docs/android-release-fa.md`, `docs/android.md`, `docs/audit-v5.md`,
      `docs/perf-v5.md`, `docs/beginner-acceptance-v5.md`.
- [x] EN/FA screenshots: desktop home/beginner, phone home/code/run/Android
      guide, real emulator screenshots (EN home/code/export, FA workspace) in
      `docs/screenshots/`.
- [x] Tag `v5.0.0` and **published GitHub Release 5.0.0**:
      https://github.com/khiyarusa/Pythonia/releases/tag/v5.0.0
      (Release workflow run:
      https://github.com/khiyarusa/Pythonia/actions/runs/51457711814 — all
      jobs green: Windows NSIS, Linux deb, macOS dmg, Android debug APK/AAB,
      Android signed-skip note, publish).
- [x] Final CI green on code commit `cd8e93b`:
      https://github.com/khiyarusa/Pythonia/actions/runs/51457707697
      (ubuntu + windows tests, desktop Rust check/unit tests/bench,
      browser-flows EN/FA, Android debug APK/AAB + size budget, emulator smoke
      + 2,000-block stress).
- [x] Published release assets verified by download: `Pythonia_5.0.0_x64-setup.exe`
      (2,415,269 B), `Pythonia_5.0.0_amd64.deb` (3,577,800 B),
      `Pythonia_5.0.0_aarch64.dmg` (3,225,311 B),
      `Pythonia-5.0.0-android-debug.apk` (218,976,418 B),
      `Pythonia-5.0.0-android-debug.aab` (62,691,904 B), `SHA256SUMS.txt`,
      `SHA256SUMS-android-debug.txt`, `update.json` (5.0.0, unsigned warning,
      windows/linux/macos assets), `SIGNING_SKIPPED.txt` (honest owner-secret
      note), `release-body.md` (EN/FA notes + Android download notes).

## Remote / owner items (cannot be completed by the agent)

- [ ] Configure GitHub Secrets `ANDROID_KEY_BASE64`, `ANDROID_KEY_ALIAS`,
      `ANDROID_KEY_PASSWORD` (owner keystore) and re-run Release workflow to
      produce the Play Store signed AAB/APK (without them the release attaches
      verified debug APK/AAB and a transparent skip note).
- [ ] Configure `UPDATE_SIGNING_KEY` secret for signed desktop update manifest.
- [ ] Provision OS code-signing certificates: Windows Authenticode, Apple
      notarization.
- [ ] Manual walkthrough on a real Android phone + Windows 10/11 hardware and
      human timing for the “<5 minutes beginner” checklist.
- [ ] Upload the signed AAB to Google Play Console (privacy, data safety, EN/FA
      descriptions, screenshots from `docs/android-release-fa.md`).

## Owner launch steps

1. Add the Android signing secrets (and optionally `UPDATE_SIGNING_KEY`).
2. Re-run the Release workflow on tag `v5.0.0` (`gh workflow run release.yml
   --ref v5.0.0`) to produce the signed AAB/APK and refresh release assets.
3. Download each asset, verify against `SHA256SUMS.txt`, and test on a real
   phone/Windows PC.
4. Publish Play Store listing using `docs/android-release-fa.md`.

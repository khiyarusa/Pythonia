# Release 7.0.0 — Checklist & Evidence

Date: 2026-12-24. Version **7.0.0** everywhere (`package.json`,
`packages/core/package.json`, `apps/desktop/package.json`,
`src-tauri/Cargo.toml`, `src-tauri/tauri.conf.json`,
`src-tauri/tauri.android.conf.json`, core `APP_VERSION`, Android
`versionName = 7.0.0` / `versionCode = 7`).

## Local verification

- [x] Stages 70–81 executed in order; each committed and pushed to `main`
      with green CI recorded in `PROGRESS.md`.
- [x] Canvas gates on the real Blockly surface: 1366×768 canvas 0.907 /
      usable 0.838 EN (0.907 / 0.840 FA); phone 390×844 0.948 / 0.847 EN
      (0.948 / 0.853 FA); 1920×1080 0.933; 1024×640 0.884; fullscreen ≥0.97;
      panels never resize the canvas or move blocks.
- [x] Slim top bar 44px, physical right rail 52px in EN+FA, toolbox 52px
      desktop / 40px phone.
- [x] Vertical-letter detector 80 states / 0 flags (broken fixture flagged);
      `audit:v7-text` 0/72.
- [x] Voice audit 3,706 strings / 0 banned phrases; plain-language and i18n
      parity (1075/1075 EN/FA) green; creator corner in About only.
- [x] BEGINNER ACCEPTANCE: first success 7 clicks EN/FA desktop+phone, guide
      skippable, tips never cover blocks; clutter workspace 37→34 desktop,
      22 phone; home 3 choices; human checklist in
      `docs/beginner-acceptance-v7.md`.
- [x] Motion: 42-interaction catalog, FPS 59.9 median / 60 avg normal and
      59.9 / 51.9 at 4× throttle, Calm + low-power parity.
- [x] Hardening: a11y labels/keyboard/touch/contrast 0 fails, corrupt-main
      recovery banner EN/FA, autosave/prefs/corrupt-input/fix-it properties
      with printed seeds + committed corpus, migration 6→7 doc and v6
      project round-trip.
- [x] Bundle budgets: entry JS gzip 82,655 B (−8.9% vs stage 70; tightened
      budget 86,000 B); CSS gzip 27,216 B under 27,400 B allowance (honest
      +18% vs v6); `perf:budget` green; benchmark losses in `BENCHMARKS.md`.
- [x] SBOM regenerated for 7.0.0 (`docs/sbom.json`, 77 npm components).
- [x] Release notes EN/FA: `docs/release-notes-7.0.0-en.md` / `-fa.md`
      (plus 7.0 aliases), migration `docs/migration-6.0-to-7.0.md`.
- [x] Screenshots (EN/FA desktop+phone, light/dark/high-contrast) produced by
      `audit:v7*` browser scripts and uploaded as CI artifacts
      (`pythonia-browser-screenshots`); four key v7 screenshots are linked in
      README EN/FA.
- [x] Tag `v7.0.0` and **public GitHub Release 7.0.0**
      (https://github.com/khiyarusa/Pythonia/releases/tag/v7.0.0,
      Release run https://github.com/khiyarusa/Pythonia/actions/runs/51663320419)
      with Windows NSIS (2,440,613 B), Linux deb (3,588,714 B), macOS dmg
      (3,267,197 B), Android debug APK (218,884,746 B) / AAB (62,700,817 B),
      `SHA256SUMS.txt`, `SHA256SUMS-android-debug.txt`, `update.json`
      (unsigned warning until owner key), `sbom.json` (7.0.0, 77 components)
      and honest signing-skip note; release-APK emulator smoke passed; all
      downloaded files verified with `sha256sum -c`. Main CI green on release
      commit `0562e22` (run `51663275866`).

## Remote / owner items (cannot be completed by the agent)

- [ ] Configure `ANDROID_KEY_BASE64`, `ANDROID_KEY_ALIAS`,
      `ANDROID_KEY_PASSWORD` GitHub Secrets and re-run Release for a
      Play-signed AAB/APK (debug APK/AAB + honest skip note otherwise).
- [ ] Configure `UPDATE_SIGNING_KEY` for signed update manifests.
- [ ] OS code-signing certificates: Windows Authenticode, Apple notarization.
- [ ] Real-device Android phone + Windows 10/11 walkthrough and Play Console
      upload (listing, privacy, data safety, screenshots).

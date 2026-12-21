# Release 1.0.0 — Launch Checklist

Date: 2026-12-21. Version: **1.0.0** everywhere (`package.json`,
`packages/core`, `apps/desktop`, `src-tauri/Cargo.toml`,
`src-tauri/tauri.conf.json`, core `APP_VERSION`).

## Local verification (all run on this server)

- [x] `bun test` — all tests green (unit, conformance, deterministic
      fuzz/mutation/property, CLI, server robustness, template/debugger/
      packages/gallery/updater/release-config suites).
- [x] `bun x tsc --noEmit -p apps/desktop/tsconfig.json` — 0 errors.
- [x] `bun run build:web` — UI bundle builds (JS + CSS + Blockly media).
- [x] Local static server + CLI smoke: `version`, `validate`, `export`,
      `run`, `import`, `test` exercised by tests and browser flows.
- [x] EN / FA / ES screenshots captured for every changed screen in
      `docs/screenshots/` (64 images), including RTL Persian layouts.
- [x] `docs/release-notes-1.0-en.md` and `docs/release-notes-1.0-fa.md`
      written with honest limitations.
- [x] `BUGLOG.md` (13 fixed bugs) and `docs/quality-report.md` updated.
- [x] Version consistency + release-note presence checked by automated test.
- [x] Release workflow (`.github/workflows/release.yml`) builds Windows NSIS,
      Linux `.deb`, macOS `.dmg`, generates `update.json` +
      `SHA256SUMS.txt`, attaches EN/FA release notes and publishes the GitHub
      Release on tag `v*`.
- [x] Local git tag `v1.0.0` created (Muse sync pushes commits; remote release
      workflow runs when tag/workflows reach GitHub).
- [x] Commit local `CHANGELOG.md`, `README.md`, release docs.

## Remote items (cannot run on this build server)

- [ ] GitHub Actions run of tests on Ubuntu/Windows/macOS.
- [ ] Windows NSIS installer build + `scripts/windows-smoke.ps1` clean install,
      launch, uninstall on `windows-latest`.
- [ ] Linux `.deb` and macOS `.dmg` bundle jobs.
- [ ] GitHub Release publication and upload of installer + `SHA256SUMS.txt` +
      `update.json`; checksum verification against downloaded artifacts.
- [ ] Manual Windows 10/11 walkthrough on real hardware.

Reason: this server has no Rust/Tauri toolchain, no Windows/macOS host and no
GitHub credentials. All remote wiring is committed and workflow YAML is
validated locally; the remaining steps are automated in GitHub Actions once
the repository is synced and tagged.

## Launch steps for the owner

1. Ensure Muse sync pushed `master` and tag `v1.0.0` (or create a GitHub
   release draft / push the tag). The workflow builds artifacts and creates
   the GitHub Release automatically.
2. Check the Actions run and the Windows clean-install smoke job are green.
3. Download the Windows installer from the Release, compare its SHA-256 with
   `SHA256SUMS.txt`, and install on a clean Windows 10/11 machine.
4. Open Pythonia → Settings → Updates and confirm the update check reads the
   released `update.json`.
5. Announce the release using `docs/release-notes-1.0-en.md` /
   `docs/release-notes-1.0-fa.md`.

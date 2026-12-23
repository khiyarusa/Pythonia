# Release 3.0.0 — Checklist & Evidence

Date: 2026-12-23. Version: **3.0.0** everywhere (`package.json`,
`packages/core`, `apps/desktop`, `src-tauri/Cargo.toml`,
`src-tauri/tauri.conf.json`, core `APP_VERSION`).

## Local verification (run on this build server)

- [x] `bun test` — 293 tests green across 39 files (release-consistency test
      updated to 3.0.0; conformance 500-program corpus, trust, updater,
      plain-language, performance, guided, home, progressive, sweep tests).
- [x] `tsc --noEmit -p apps/desktop/tsconfig.json` — 0 errors.
- [x] `bun run build:web` — UI builds with splitting; entry bundle **522.3 KB
      raw / 162.5 KB gzip JS** (was 1.82 MB / 511.3 KB gzip in Stage 35).
- [x] `bun run perf:budget` — all budgets pass (bundle raw+gzip, CSS, codegen
      500 stmts, validate 500 stmts, parse 500 stmts, RSS).
- [x] `bun run audit:secrets` — zero findings.
- [x] `bun run audit:i18n` — EN/FA parity (818 keys), placeholders, Persian
      long-form.
- [x] `bun run audit:plain` — zero unglossed banned jargon; 15 glossary terms.
- [x] `bun run sbom` — CycloneDX `docs/sbom.json` regenerated for 3.0.0.
- [x] EN/FA screenshots for v3 stages in `docs/screenshots/` (30–39; binary
      images kept out of the GitHub MCP push per workspace rule).
- [x] Release docs: `docs/release-notes-3.0.0-en.md` / `-fa.md` (+ `3.0`
      aliases), `docs/migration-2.0-to-3.0.md`, this checklist,
      `docs/ux-audit-v3.md`, `docs/plain-language-review.md`,
      `docs/bug-sweep-v3.md`, `docs/beginner-scenarios-v3.md`,
      `docs/perf-v3.md`.
- [x] Signed updater pipeline unchanged from 2.0 and still tested: ECDSA P-256
      manifests, tamper/unsigned rejection, installer fingerprint check.
- [x] Release workflow builds Windows NSIS, Linux `.deb`, macOS `.dmg`, writes
      `update.json` + `SHA256SUMS.txt`, attaches EN/FA release notes on `v*`.

## Remote items (cannot run on this build server)

- [ ] GitHub Actions test matrix on Ubuntu / Windows / macOS, including the
      new `bun run perf:budget` CI gate and NSIS clean-install smoke.
- [ ] Tag `v3.0.0`; build installers on CI and publish GitHub Release with
      installer artifacts, `SHA256SUMS.txt`, `update.json` and EN/FA notes.
- [ ] Configure repository secret `UPDATE_SIGNING_KEY` (private JWK matching
      the committed public key in `packages/core/src/update-signatures.ts`) so
      the published manifest is signed (unsigned manifests warn in-app).
- [ ] Provision OS code-signing certificates: Windows Authenticode, Apple
      notarization (not available on this server).
- [ ] Sync workflow YAML changes through an allowed channel (GitHub MCP App
      excludes `.github/workflows/*`; `ci.yml` perf gate and `release.yml`
      updates exist in the local git history only).
- [ ] Manual Windows 10/11 walkthrough on real hardware and reference-machine
      cold-start measurement (headless Linux numbers are in `docs/perf-v3.md`).

## Clean-install smoke evidence (wired)

`.github/workflows/ci.yml` `windows-installer` job builds the NSIS installer
and runs `scripts/windows-smoke.ps1` (silent `/S` install, verifies
`Pythonia.exe`, launches, launches uninstaller). `.github/workflows/release.yml`
builds all three platform bundles on tag `v*`, generates/optionally signs
`update.json` + `SHA256SUMS.txt`, selects `release-notes-${VERSION}-en/fa.md`
(falling back to `CHANGELOG.md`), and publishes the GitHub Release. Local
server has no Rust/Tauri toolchain or Windows/macOS host, so installer
binaries are produced only on CI.

## Owner launch steps

1. Set the `UPDATE_SIGNING_KEY` Actions secret (private JWK from
   `bun run scripts/update-keys.ts`; keep the matching public key committed).
2. Push tag `v3.0.0`; watch the Release workflow build Windows/Linux/macOS
   artifacts and publish the GitHub Release.
3. Verify Actions logs are green (including the perf budget gate and Windows
   clean-install smoke).
4. Download each installer, compare SHA-256 with `SHA256SUMS.txt`, and verify
   the release-info signature + installer fingerprint in Settings → Updates.
5. Announce with `docs/release-notes-3.0.0-en.md` / `-fa.md`.

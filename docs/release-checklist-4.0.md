# Release 4.0.0 — Checklist & Evidence

Date: 2026-12-23. Version: **4.0.0** everywhere (`package.json`,
`packages/core`, `apps/desktop`, `src-tauri/Cargo.toml`,
`src-tauri/tauri.conf.json`, core `APP_VERSION`).

## Local verification (run on this build server)

- [x] `bun test` — 346 tests green across 50 files (release consistency moved
      to 4.0.0; historical 2.0/3.0 docs kept; new layout, alive, flow,
      autosave, tutorials, curriculum, templates-v4, library-packs,
      prerequisites and executable tests).
- [x] `bun run typecheck` (`bun x tsc --noEmit`) — 0 errors.
- [x] `bun run build:web` — UI builds with splitting; entry **511.7 KB raw /
      158.5 KB gzip JS**, CSS 19.9 KB gzip.
- [x] `bun run perf:budget` — all budgets pass (bundle raw+gzip, CSS, codegen
      8.6 ms, validate 3.2 ms, parse 1.5 ms, RSS 38.8 MB).
- [x] `bun run audit:secrets` — zero findings.
- [x] `bun run audit:i18n` — EN/FA parity, placeholders, Persian long-form
      (including 24 quests, tutorials, pack/exe/prereq keys).
- [x] `bun run audit:plain` — zero unglossed banned jargon; 15 glossary terms.
- [x] `bun run sbom` — CycloneDX `docs/sbom.json` regenerated for 4.0.0.
- [x] EN/FA screenshots for v4 stages in `docs/screenshots/` (stage40–49;
      binary images kept out of the GitHub MCP push per workspace rule).
- [x] Release docs: `docs/release-notes-4.0.0-en.md` / `-fa.md` (+ `4.0`
      aliases), `docs/migration-3.0-to-4.0.md`, this checklist,
      `docs/perf-v4.md`, `docs/beginner-acceptance-v4.md`,
      `docs/tutorial-authoring.md`, `docs/ci/executable-export.yml`.
- [x] BEGINNER ACCEPTANCE: scripted EN/FA headless Chromium flows for
      stages 40–48 prove canvas-first, tutorial, template build→run→export,
      quest check-my-work/certificate, pack install, prerequisites panel and
      executable wizard with 0 page errors; see
      `docs/beginner-acceptance-v4.md`.
- [x] Signed updater pipeline unchanged and tested: ECDSA P-256 manifests,
      tamper/unsigned rejection, installer fingerprint check.
- [x] Release workflow builds Windows NSIS, Linux `.deb`, macOS `.dmg`, writes
      `update.json` + `SHA256SUMS.txt`, attaches EN/FA release notes on `v*`.

## Remote items (cannot run on this build server)

- [ ] GitHub Actions test matrix on Ubuntu / Windows / macOS, including the
      perf budget gate and NSIS clean-install smoke.
- [ ] Tag `v4.0.0`; build installers on CI and publish GitHub Release with
      installer artifacts, `SHA256SUMS.txt`, `update.json` and EN/FA notes.
- [ ] Configure repository secret `UPDATE_SIGNING_KEY` (private JWK matching
      the committed public key in `packages/core/src/update-signatures.ts`) so
      the published manifest is signed (unsigned manifests warn in-app).
- [ ] Provision OS code-signing certificates: Windows Authenticode, Apple
      notarization.
- [ ] Sync workflow YAML changes through an allowed channel (GitHub MCP App
      excludes `.github/workflows/*`; copy
      `docs/ci/executable-export.yml` into `.github/workflows/` if desired).
- [ ] Manual Windows 10/11 walkthrough on real hardware and human timing for
      the "<10 minutes" beginner goal (automation proves step count/flow, not
      human speed).
- [ ] Build real `.exe` / `.app` / `.AppImage` via CI template on a machine
      with Rust/Tauri toolchain; local build endpoint verified with fake
      runner tests only on this server.

## Owner launch steps / tag instructions

1. Set the `UPDATE_SIGNING_KEY` Actions secret (private JWK from
   `bun run scripts/update-keys.ts`; keep the matching public key committed).
2. Push tag `v4.0.0`: `git tag v4.0.0 && git push origin v4.0.0` (after CI
   workflows are synced to the repository).
3. Watch the Release workflow build Windows/Linux/macOS artifacts and publish
   the GitHub Release with EN/FA notes (`docs/release-notes-4.0.0-*.md`).
4. Verify Actions logs are green (tests, perf budget gate, Windows smoke).
5. Download each installer, compare SHA-256 with `SHA256SUMS.txt`, and verify
   the release-info signature + installer fingerprint in Settings → Updates.
6. Announce with `docs/release-notes-4.0.0-en.md` / `-fa.md`.

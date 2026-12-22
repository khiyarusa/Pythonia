# Release 2.0.0 — Checklist & Evidence

Date: 2026-12-22. Version: **2.0.0** everywhere (`package.json`,
`packages/core`, `apps/desktop`, `src-tauri/Cargo.toml`,
`src-tauri/tauri.conf.json`, core `APP_VERSION`).

## Local verification (run on this build server)

- [x] `bun test` — 256 tests green across 31 files, including conformance
      500-program corpus, marketplace trust, signed update manifest,
      release-config version consistency and EN/FA i18n parity.
- [x] `tsc --noEmit -p apps/desktop/tsconfig.json` — 0 errors.
- [x] `bun run build:web` — UI bundle builds (JS + CSS + Blockly media).
- [x] `bun run audit:secrets` — zero findings (no private keys or real `.env`).
- [x] `bun run audit:i18n` — EN/FA parity, placeholders, Persian long-form.
- [x] `bun run sbom` — CycloneDX `docs/sbom.json` in sync with `bun.lock`.
- [x] EN/FA screenshots for marketplace and signed-update UI in
      `docs/screenshots/` (binary images are kept out of the GitHub MCP push).
- [x] `docs/release-notes-2.0.0-en.md` / `-fa.md` (and `2.0` aliases) and
      `docs/migration-1.0-to-2.0.md` written with honest limitations.
- [x] Signed update manifests: ECDSA P-256 signature over canonical manifest,
      `verifyUpdateManifestSignature` + Settings UI status
      (verified/unsigned/invalid), `scripts/update-keys.ts` public-key
      generator, `make-release-manifest.ts --signing-key` / env
      `UPDATE_SIGNING_KEY` support. Tests sign/verify and reject tampering.
- [x] Release workflow (`.github/workflows/release.yml`) builds Windows NSIS,
      Linux `.deb`, macOS `.dmg`, writes `update.json` (signed when the
      `UPDATE_SIGNING_KEY` repository secret is set) + `SHA256SUMS.txt`,
      attaches EN/FA release notes and publishes the GitHub Release on tag `v*`.
- [x] `BUGLOG.md` and `PROGRESS.md` updated for stages 28–29.

## Remote items (cannot run on this build server)

- [ ] GitHub Actions test matrix on Ubuntu/Windows/macOS.
- [ ] Windows NSIS installer build + `scripts/windows-smoke.ps1` clean install,
      launch, uninstall on `windows-latest`.
- [ ] Linux `.deb` and macOS `.dmg` bundle jobs.
- [ ] Configure repository secret `UPDATE_SIGNING_KEY` (private JWK from
      `bun run scripts/update-keys.ts`) so the release manifest is signed with
      the committed public key in `packages/core/src/update-signatures.ts`.
- [ ] GitHub Release `v2.0.0` publication with installer + `SHA256SUMS.txt` +
      `update.json`; checksum verification against downloaded artifacts.
- [ ] Manual Windows 10/11 walkthrough on real hardware and OS code signing
      certificates (Authenticode / Apple notarization) — not provisioned here.

## Clean-install smoke evidence (wired)

The `windows-installer` job in `.github/workflows/ci.yml` builds the NSIS
installer and runs `scripts/windows-smoke.ps1`: silent `/S` install, verifies
`Pythonia.exe` exists, launches it, and runs `uninstall.exe`. The release
workflow builds all three platform bundles on tag `v*` and attaches them to
the GitHub Release. Local builds are intentionally light; no Rust toolchain or
Windows/macOS host is available on this server.

## Launch steps for the owner

1. Configure the `UPDATE_SIGNING_KEY` Actions secret (private JWK printed by
   `bun run scripts/update-keys.ts`; the matching public key is committed in
   `packages/core/src/update-signatures.ts` — regenerate both if you rotate).
2. Push tag `v2.0.0`; the Release workflow builds installers, creates the
   signed `update.json` + `SHA256SUMS.txt`, and publishes the GitHub Release.
3. Check Actions logs and the Windows clean-install job are green.
4. Download each installer, compare SHA-256 with `SHA256SUMS.txt`, and verify
   in Settings → Updates (signature badge + installer checksum).
5. Announce with `docs/release-notes-2.0.0-en.md` / `-fa.md`.

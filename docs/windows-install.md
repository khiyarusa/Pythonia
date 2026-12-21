# Windows Installer & Auto-Update

## Installer (NSIS)

`src-tauri/tauri.windows.conf.json` configures the Windows release:

- **NSIS installer** for the current user (`installMode: currentUser`) — no
  administrator rights required; installed under `%LOCALAPPDATA%\Pythonia`.
- **WebView2 bootstrapper** (`webviewInstallMode: { type:
  "downloadBootstrapper", silent: true }`) — Windows 11 ships with WebView2,
  and Windows 10 downloads/installs it silently during setup if missing.
- **Languages**: English and Farsi (Persian) installer strings.
- **Compression**: LZMA; **start menu** folder `Pythonia`.
- Downgrades are disabled (`allowDowngrades: false`).
- Silent install switches for automated tests: installer `/S`,
  uninstaller `/S`.

Local machine note: this small build server has no Rust toolchain and cannot
compile Tauri or run NSIS, so the installer is built on GitHub Actions
(`.github/workflows/ci.yml` → `windows-installer` and
`.github/workflows/release.yml`). The JSON configs are validated against
`https://schema.tauri.app/config/2` shapes and checked by local config tests.

### Clean-install smoke test

`scripts/windows-smoke.ps1` runs on `windows-latest` in CI after the NSIS build:

1. Silent install (`/S`) to a clean current-user profile, exit code must be 0.
2. Locate the installed `Pythonia.exe` under `LOCALAPPDATA`.
3. Launch the app, wait 8 seconds and confirm the process is still alive (not a
   crash loop), then stop it.
4. Run `uninstall.exe /S`, wait and confirm the main exe was removed.

The workflow uploads the NSIS installer artifact for inspection.

## Auto-update

Update checking, manifest validation and checksum verification live in
`packages/core/src/updater.ts` and Settings → Updates:

- `scripts/make-release-manifest.ts` builds `update.json` and `SHA256SUMS.txt`
  from built artifacts (Windows `.exe`, Linux `.deb`, macOS `.dmg`) during a
  tagged release. Each asset records HTTPS URL, SHA-256, byte size and name.
- The app compares semver versions, selects the asset for the current platform
  and shows localized EN/FA notes + download link in Settings.
- Users can select the downloaded installer in Settings → Updates and the app
  verifies its SHA-256 with Web Crypto before recommending installation.
- Default manifest URL:
  `https://github.com/khiyarusa/pythonia/releases/latest/download/update.json`
  (configurable in the Settings card for forks/self-hosting).

### Honest limitation

Silent in-place self-installation (Tauri updater plugin signature flow) is not
enabled yet: it requires a signing keypair stored as CI secrets and the Tauri
Rust toolchain to verify, neither of which is available on this build server.
Checksum-verified download + installer flow is wired end-to-end and tested; the
signed auto-install can be added when release signing secrets are provided.

## Release checklist (CI)

1. Push a tag `vX.Y.Z`.
2. `release.yml` builds Windows NSIS, Linux `.deb`, macOS `.dmg`.
3. `make-release-manifest.ts` generates `update.json` + `SHA256SUMS.txt`.
4. GitHub Release attaches artifacts, checksums and the manifest.
5. `ci.yml` runs the Windows clean-install smoke test on every push.

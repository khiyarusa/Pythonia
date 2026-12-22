# Pythonia 2.0.0 — Release Notes (English)

Pythonia 2.0 is a big step from "blocks to Python" to a complete, living
beginner studio: smarter blocks, live tools, real-world packs, collaboration,
accessibility depth, a trusted marketplace and a signed updater. Your 1.0
projects keep working; see `docs/migration-1.0-to-2.0.md`.

## Highlights in 2.0

- **Full Python coverage** — pattern matching, metaclasses, descriptors,
  context managers, async/generators, walrus, decorators with arguments,
  properties, slots, ABCs, typing (Protocol/TypedDict/Literal/Self) and more,
  verified by a 500+ program round-trip conformance corpus. Unsupported code
  is always preserved verbatim as a labeled Raw Code block.
- **Living studio feel** — spring-physics blocks, snap magnetism, synthesized
  sounds (mutable/reduced-motion safe), Pip quips and confetti, living pastel
  background and measured 60fps budget with a calm mode.
- **Real-world packs** — Web (Flask/FastAPI), Data (pandas/plots), Bots
  (Telegram/Discord), Games (pygame), Automation (files/HTTP) and AI
  (OpenAI-compatible clients with keys only in `.env`), each with templates,
  lessons and quests.
- **Live everything** — hot-reload runner, live variable inspector,
  time-travel debugging, REPL playground, inline output bubbles and a
  beginner-friendly profiler.
- **Collaboration & classroom** — share bundles/links, block comments,
  version history with visual diff/restore, classroom kits and local-first
  presence architecture.
- **Scale & data** — 10k-block indexing and virtualized tree, incremental
  codegen cache, visual SQLite/PostgreSQL designer with migrations, seeds and
  backup/restore.
- **Accessibility & i18n deep** — screen-reader narration for every block,
  keyboard-only building shortcuts, three WCAG-audited colorblind-safe
  palettes (UI + Blockly), dyslexia-friendly typography, locale number/date
  formatting and a measured EN/FA RTL parity audit.
- **Trusted marketplace** — ECDSA P-256 signed packs with canonical
  manifests and paste-verify codes, permission risk declarations, a 7-point
  review checklist, local star ratings, stable/beta/nightly channels, update
  prompts and an offline catalog cache. Security audit and CycloneDX SBOM
  ship in `docs/`.
- **Signed auto-updater & 2.0 release** — update manifests can carry an
  ECDSA P-256 signature verified in Settings before download; changelogs and
  installer checksum verification stay in-app; Windows NSIS, Linux `.deb` and
  macOS `.dmg` bundles are built by GitHub Actions on tags.

## Verification

- Automated tests: unit, conformance (500+ programs), deterministic
  fuzz/mutation/property, CLI, server robustness, marketplace trust,
  updater signatures, release consistency and EN/FA i18n parity.
- Real headless Chromium flows with EN/FA screenshots for every stage,
  including RTL layout box checks.
- Known limitations are stated honestly in `PROGRESS.md`, `BUGLOG.md`,
  `docs/security-audit-2.0.md` and `docs/release-checklist-2.0.md`:
  installer builds run in GitHub Actions (not on this local build server),
  OS code-signing certificates (Authenticode/Apple notarization) are not
  provisioned, pack permissions are advisory at template/API level rather
  than an OS sandbox, and ratings/marketplace data are device-local.

## Install

1. Download the installer for your platform from this release.
2. Compare its SHA-256 with `SHA256SUMS.txt`, or pick the downloaded file in
   Pythonia → Settings → Updates to verify it in-app.
3. Windows: run `Pythonia_2.0.0_x64-setup.exe` (current user, no admin;
   WebView2 installs automatically if missing). Silent: `setup.exe /S`.
4. Linux: install the `.deb` (`sudo apt install ./pythonia_2.0.0_amd64.deb`).
5. macOS: open the `.dmg` and drag Pythonia to Applications.

## Updating from 1.0

Read `docs/migration-1.0-to-2.0.md` — projects, learning progress and local
gallery data carry over automatically; exports remain exact mirrors of the
block tree.

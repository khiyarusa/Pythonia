# Migrating from Pythonia 1.0 to 2.0

Pythonia 2.0 is a drop-in upgrade. There is no account, no cloud migration and
no database conversion to run: your projects, learning progress, settings and
local gallery data stay in the same local storage keys.

## What happens automatically

- **Projects** — the Project IR schema version stays at `1`; 1.0 projects open
  unchanged in 2.0. Unknown or newer fields are validated safely, and corrupt
  entries are normalized instead of crashing.
- **Block tree & exports** — the round-trip law still holds: exported Python
  mirrors folders, files and names exactly as before. Projects that used Raw
  Code remain verbatim Raw Code blocks.
- **Learning & quests** — existing XP, completed lessons, quests and settings
  are kept; 2.0 adds new lessons/quests (including Safe packs & marketplace)
  that appear alongside your completed ones.
- **Packages** — curated package catalog entries and per-project venv folders
  under `~/.pythonia/venvs` are unchanged. Lockfiles from 1.0 remain valid; use
  Package rollback if a new install needs reverting.
- **Gallery** — local community items, ratings and reports stay on device.
  Official templates are signed in both versions; the 2.0 app ships the
  current public key.

## New things to try after upgrading

1. **Settings → Updates** now shows whether the update manifest is signed.
   Signed manifests (🔏) are verified in-app before offering a download; an
   unsigned manifest shows a warning, and an invalid signature is ignored.
2. **Workspace → Marketplace (🛡️)** opens the signed pack catalog: review the
   7-point checklist, read permission risk chips and safety notes, rate packs,
   switch stable/beta/nightly channels, paste a signed pack code (`PYIA-PACK1…`)
   to verify it, and install curated dependencies into your project.
3. **Accessibility** — try a colorblind-safe palette, dyslexia font or
   screen-reader narration in Settings and the workspace.
4. **Live tools** — hot reload, live inspector, time travel, REPL and profiler
   are available from the workspace toolbars.

## Version and installer changes

- The app version is now `2.0.0` (shown in Settings → Updates). The update
  manifest URL default is unchanged:
  `https://github.com/khiyarusa/pythonia/releases/latest/download/update.json`.
- Installers are still built per platform by GitHub Actions on tags: Windows
  NSIS (current-user, EN/FA, WebView2 bootstrapper), Linux `.deb` and macOS
  `.dmg`. Installing 2.0 over 1.0 keeps your local data.
- Checksums are published in `SHA256SUMS.txt`; you can verify the downloaded
  installer inside Settings → Updates before running it.

## If something looks different (expected changes)

- The Marketplace is a new dialog in the workspace header (and Home quick
  action); the older Gallery remains for templates/community items.
- Update settings now distinguish **verified**, **unsigned** and **invalid**
  manifests. Only verified signed manifests get the green check.
- New block families and packs may add packages to your project's
  requirements when you install a marketplace pack — the dialog tells you what
  will be added before/at install time.
- Spanish remains a partial UI translation (342 override keys) with English
  long-form fallback, same as late 1.x; EN/FA are complete.

## Troubleshooting

- **A 1.0 share link/project bundle** — import it as before; validation runs
  and unsupported code becomes Raw Code, never silently dropped.
- **Update check says the manifest is invalid** — check the URL; the error
  reason is shown in plain language. Nothing on disk is changed.
- **Offline use** — Marketplace keeps a validated offline cache; updates and
  package installs need internet only when fetching something new.
- **Need to roll back** — export your project first (exact mirror zip). Local
  storage keys are versioned and corrupt data is dropped safely; keep the
  exported copy as your backup.

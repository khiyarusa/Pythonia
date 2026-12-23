# Migrating from Pythonia 3.0 to 4.0

Pythonia 4.0 is a drop-in upgrade. There is no account, cloud migration or
database conversion. Your projects, learning progress, snapshots, comments,
marketplace cache and guided-path state stay in the same local storage keys.

## What happens automatically

- **Projects** — Project IR schema stays at `1`; 3.0 projects open unchanged.
  Exported Python still mirrors folders, files and names exactly (round-trip
  law unchanged). Unsupported code stays verbatim in Raw Code blocks.
- **Workspace layout** — the block canvas now fills the screen. The old side
  tree, live code and run console are still there, but open as floating
  drawers from the canvas toolbar (or Ctrl+1 Files, Ctrl+2 Code, Ctrl+3 Run).
  Press Esc to close the top drawer, Ctrl+Shift+F for fullscreen canvas.
  Drawer width and open state are remembered in `pythonia.shell.v4`.
- **Settings** — a new "Ready to go" card checks Python, pip, project folder
  tool, WebView2 and optional desktop helpers with guided in-app install and
  offline/manual steps. A new "Living speed" toggle adds Low power mode next
  to Calm (reduced motion). Existing language, theme, sound, accessibility and
  update settings are unchanged.
- **Templates** — the Use button now opens a one-click customize wizard
  (name, title, theme, optional bot token with live preview) before creating
  the project. Bot tokens are stored locally under `pythonia.local.env.*` and
  never inside blocks or exported files.
- **Packages** — a new "One-click library packs" section adds six curated
  packs (Web, Bot, Data, Game, Automation, AI-lite) with plain sizes and
  Python compatibility. Installed packs are tracked in
  `pythonia.librarypacks.v4` and cached offline. Removing a pack drops only
  its own dependencies.
- **Learn** — the new 24-quest curriculum, local rewards/streaks and PNG
  certificate appear at the top of Learn. The older quest list is kept
  collapsed inside "Classic quests" for continuity.
- **Export** — the export dialog now includes "Make an app file" for
  `.exe` / `.app` / `.AppImage` with name, version, icon, size report and a
  downloadable app package containing a CI workflow template.
- **New local keys** (safe to clear, never your code): `pythonia.shell.v4`,
  `pythonia.lowPower`, `pythonia.tutorial.v4`, `pythonia.ir.journal.*`,
  `pythonia.librarypacks.v4`, `pythonia.librarypackcache.v4`,
  `pythonia.prereqJob.v4`, `pythonia.certificate.name`.

## New things to try after upgrading

1. Open a project and press 🎓 Tutorial for the living ghost-cursor guide,
   or Ctrl+1 / Ctrl+2 / Ctrl+3 to open floating drawers over the big canvas.
2. Visit Learn and open the first quest in the Persian quest map; finish a
   quest and download your certificate image.
3. Open Templates and customize Simple Website or Telegram bot; run it from
   the Run drawer and export it.
4. Open Settings → Ready to go to check Python/pip/venv; try Low power mode
   on a slow computer.

## Version and installer changes

- App version is now `4.0.0` (shown in Settings → Updates). The default update
  link is unchanged:
  `https://github.com/khiyarusa/pythonia/releases/latest/download/update.json`.
- Installers are built by GitHub Actions on tag `v4.0.0`: Windows NSIS
  (current-user, EN/FA, WebView2 bootstrapper), Linux `.deb`/AppImage and
  macOS `.dmg`; see `docs/ci/executable-export.yml` for the app-file CI
  template.
- Checksums are published in `SHA256SUMS.txt`; verify downloads in Settings →
  Updates before running.

## If something looks different (expected changes)

- The old left tree is no longer always visible; it is the Files drawer.
- The live Python code and Run console are drawers; their content and exports
  are unchanged.
- The first tutorial/tour steps mention drawers instead of side panels.

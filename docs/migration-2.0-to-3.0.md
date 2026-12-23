# Migrating from Pythonia 2.0 to 3.0

Pythonia 3.0 is a drop-in upgrade focused on simplification, human debugging
and lightness. There is no account, cloud migration or database conversion.
Your projects, learning progress, settings, comments, snapshots, marketplace
cache and guided-path state stay in the same local storage keys.

## What happens automatically

- **Projects** — Project IR schema stays at `1`; 2.0 projects open unchanged.
  Exported Python still mirrors folders, files and names exactly (round-trip law
  unchanged). Unsupported code stays verbatim in Raw Code blocks.
- **Beginner mode default** — on first launch after upgrade the app starts in
  Beginner mode even if you used 2.0's full toolbar. Your work is untouched;
  advanced tools are one click away. To bring everything back permanently:
  **Settings → How much do you want to see? → Advanced** (remembered as
  `pythonia.mode`). This restores all 6 header destinations, all 10 block
  families, the Live variables panel and expanded Advanced settings.
- **Workspace tools** — Playground, Tests, Step through, Timing, Packages,
  Marketplace, Data, Share, Comments, History and Classroom moved into
  **⋯ More tools** next to Export. Same features, same dialogs.
- **Exported-files preview** — now inside the collapsed **Show exported files**
  disclosure under the block tree (still the exact mirror preview).
- **Settings** — Language, Theme/Motion/Sound stay visible; Updates,
  Accessibility (palettes/dyslexia) and Local data live inside **Advanced
  settings**. The update release-info link, file fingerprint and signature
  badges still work (2.0 signed manifests verify unchanged).
- **Words changed** — "Packages & environment" is now "Extra packages" with
  the project's own Python folder; "Update manifest URL" is "Release info
  link"; "SHA-256 checksum" is "File fingerprint"; "Visual debugger" is
  "Watch your program step by step"; "Beginner profiler" is "See what takes
  the most time"; "REPL block playground" is "Quick Python playground".
  Tooltips with the plain meaning are clickable right next to these terms.
- **Errors** — friendly errors now include 34 common Python failures, mapped to
  the exact block, with one-click fix action, a "what changed since your last
  run" hint, copy-details for experts, and Undo for automatic fixes.

## New things to try after upgrading

1. On Home, press **New project** and follow the guided first-project path
   (build → run → change → save & celebrate). Skip any time from the card.
2. Open **Settings → How much do you want to see?** and switch to Advanced to
   see every tool/block again; switch back to keep the calm view.
3. Trigger a friendly error (for example a Raw Code block with `print(1 / 0)`)
   and use the one-click fix button, what-changed hint and copy details.
4. Press **?** next to terms like release info link or file fingerprint to see
   the plain explanation.

## Version and installer changes

- App version is now `3.0.0` (shown in Settings → Updates). The default update
  link is unchanged:
  `https://github.com/khiyarusa/pythonia/releases/latest/download/update.json`.
- Installers are built by GitHub Actions on tag `v3.0.0`: Windows NSIS
  (current-user, EN/FA, WebView2 bootstrapper), Linux `.deb`, macOS `.dmg`.
  Installing 3.0 over 2.0 keeps your local data.
- Checksums are published in `SHA256SUMS.txt`; verify downloads in Settings →
  Updates before running.

## If something looks different (expected changes)

- The header shows only Home / Learn / Settings in Beginner mode; Workspace,
  Templates and Gallery appear when Advanced is on.
- The workspace has one primary Export button plus a collapsed More tools
  menu; the exported-files preview is collapsed under the block tree.
- Settings is shorter by default; updates/accessibility/local data are inside
  Advanced settings.
- Spanish remains a partial UI translation with English long-form fallback;
  EN/FA are complete.

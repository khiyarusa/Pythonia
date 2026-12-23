# Migration Guide — Pythonia 4.0 → 5.0

Pythonia 5.0 is a fix/delivery release. There are **no breaking project-format
changes**: the Project IR stays `schemaVersion: 1`, and all 4.0 projects,
localStorage summaries, autosave journals, share/classroom links, templates,
snapshots and settings open unchanged.

## What stays the same

- **Projects**: Project IR schema version 1, exact block-tree mirror on
  export (folders/files/names), Raw Code fallback verbatim for unsupported
  Python, deterministic ZIP contents (STORE), same keyboard shortcuts and
  desktop layout.
- **Data location**: desktop/browser still stores projects in localStorage
  under the same keys (`pythonia.projects`, `pythonia.ir.<id>`,
  `pythonia.ir.journal.<id>`, progress/learning keys). Existing data needs no
  conversion.
- **Export files**: still `main.py`, package `__init__.py`, `README.md`,
  `pyproject.toml`, `requirements.txt`, `.gitignore`, optional `.env.example`;
  output bytes for existing tests/conformance unchanged (metadata generation
  is faster but byte-identical).

## What is new or different

1. **Android app (separate app identifier).** Pythonia Android is a new app
   with identifier `app.pythonia.mobile`; desktop stays `app.pythonia.desktop`
   so desktop installs/upgrades are unaffected. Android has no Python runtime:
   build/edit blocks, see live code, validate, export real project files and
   share/copy — to run Python, move the project to a computer (plain guide in
   the app). See `docs/android-release-fa.md` for sideload/store guidance.
2. **Phone UI.** On screens ≤820 px the app switches to bottom navigation
   (Home/Build/Learn/More), full-screen canvas, and slide-up sheets for
   Files/Code/Run. Desktop layout is unchanged.
3. **Home.** Home now shows at most three big choices (New project, Continue
   previous when available, Learn) and hides import/templates/gallery/
   all-projects behind “More options”.
4. **Packaged desktop Run copy.** In a packaged Tauri desktop window without
   the local helper server, Run now explains honestly that Python execution
   needs the local helper and offers one-click Export instead of claiming the
   helper starts automatically. Blocks/live code/validation/export/native file
   save work normally.
5. **Autosave failure visibility.** If the device refuses to save (quota /
   private mode), a clear banner appears with Retry and Export now instead of
   silently showing “Saving…”.
6. **Export save on desktop/Android.** Exports use a native Rust command
   (secure app folders on Android, downloads/documents/app-storage fallback)
   with localized success/failure messages; plain web still downloads via the
   browser.
7. **Rust bridge commands.** `app_info`, `core_info` (`api_version: 1`), and
   `save_export_file`; the JS core remains the source of truth for IR/codegen/
   validator/import/export (profiling showed no Rust CPU win; see
   `BENCHMARKS.md`).

## Owner/upgrade notes

- No action required for existing projects; just install 5.0 on desktop as
  usual (4.0.0→5.0.0 data-compatible).
- Android is new: there is no 4.0 Android app to upgrade from.
- Release signing: the store-signed Android AAB/APK requires the owner
  GitHub Secrets (`ANDROID_KEY_BASE64`, `ANDROID_KEY_ALIAS`,
  `ANDROID_KEY_PASSWORD`); without them releases attach verified **debug**
  APK/AAB with a transparent skip note.
- To verify after upgrading: open a 4.0 project → confirm blocks, live code
  and export still match; run the sample test file; export zip and compare
  `main.py` with the 4.0 export (identical).

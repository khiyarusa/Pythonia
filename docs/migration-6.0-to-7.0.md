# Migrating Pythonia 6.0 → 7.0

Pythonia 7.0 changes the shell (slim top bar, physical right rail, floating
panels, collapsed step hint chip) and removes marketing wording, but **your
projects, blocks, files, exports and settings keep their meaning**. There is
no Project IR schema break: `schemaVersion` stays `1`.

## 1. Projects and files (block projects)

- The Project IR format is unchanged (`schemaVersion: 1`, same tree/statement/
  expression nodes). A v6 project opens in v7 without conversion; the
  **exported Python is byte-identical** for the same project (the 500-program
  conformance corpus in `packages/core/tests/conformance500.test.ts` checks
  import → blocks → export AST parity on every CI run).
- Saved keys are unchanged: `pythonia.projects` (project summaries) and
  `pythonia.ir.<projectId>` (serialized project) plus the autosave journal
  `pythonia.ir.journal.<projectId>`. The journal version is still `1` and its
  fingerprints are unchanged, so a half-written v6 file recovers in v7 with
  the same recovery banner.
- Folders, packages, file names, raw-code blocks and all block types keep
  their names. Unsupported Python still imports as a labeled Raw Code block,
  never dropped.
- Secrets still never live in project files; `.env.example` only.

## 2. Preferences and local settings

- Existing local settings keys (`pythonia.lang`, `pythonia.theme`,
  `pythonia.calm`, `pythonia.mode`, `pythonia.guided.v1`, `pythonia.tips.*`,
  `pythonia.projects`, `pythonia.ir.*`) keep working and are read with safe
  defaults.
- v6 shell preferences (`drawerWidth`, `drawer`, `fullscreen`, `language`,
  `theme`, `motion`) are mapped by `migratePrefs` in
  `packages/core/src/layout.ts`: the old drawer width becomes the v7 panel
  width (clamped 240–720 CSS px), the old drawer becomes `openPanel`,
  fullscreen/language/theme/motion are preserved, and unknown/junk fields are
  dropped. The migration is idempotent and never throws on corrupt JSON.
  Verified by the 1,000-case fuzz property (seed `0x80f033`).

## 3. Behavior changes you may notice

- The old global "More options" flow strip on desktop is now one compact
  step-hint chip that opens the same 4 steps; the dismiss button still hides
  it. On a phone inside the workspace the duplicate global bottom navigation
  is hidden because the workspace has its own bottom rail; Home keeps the
  4-item bottom nav.
- The creator signature moved to Settings → About only; the old footer line
  was removed. No project content or export changes.
- Android is still editor + export only: Python runs on a computer, never on
  the phone (the guide text says so plainly).

## 4. Rollback

- Keep a copy of your v6 installer/project export if you need to return to
  6.0. Because the Project IR and localStorage keys are unchanged, projects
  saved in 7.0 open in 6.0, except v7-only UI preferences (panel widths/pins,
  flow-chip state) which 6.0 ignores or resets to defaults. Export your
  project (`Export → Download zip`) before downgrading as a backup.
- No database, account or network migration is required; everything is local
  on the device.

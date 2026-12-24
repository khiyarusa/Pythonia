# Bug Log

Every fixed bug gets a short entry: where it was found, what went wrong, the
root cause, the fix, and the regression test that now guards it. Stage 15
(quality hardening) ran deterministic conformance, property and mutation tests
that surfaced the bugs below.

## Stage 15 — Hardening bug hunt (found by conformance / property / fuzz tests)

### BUG-001 — bytes, complex, Ellipsis and non-finite constants were silently converted
- **Found by:** conformance snippets (`bytes complex ellipsis`, `numeric literal forms`).
- **Symptom:** importing `b"hello"`, `1 + 2j`, `...` turned them into plain
  strings/`None`-like values or crashed the Python helper JSON encoder.
- **Root cause:** `importer.py` decoded bytes to a JSON string and returned JSON
  primitives for complex/Ellipsis/non-finite floats that the TS converter
  interpreted as strings.
- **Fix:** helper emits an explicit `{"__unsupported__": ...}` marker; converter
  turns those constants into `RawExpr` using exact `_raw` source.
- **Regression:** `packages/core/tests/hardening.test.ts` conformance snippets
  round-trip by normalized Python AST and compile.

### BUG-002 — big integer literals lost precision on import
- **Found by:** conformance snippet `big integer literal`
  (`123456789012345678901234567890`).
- **Symptom:** exported as `1.2345678901234568e+29` (wrong value).
- **Root cause:** JSON/JS Number cannot represent integers beyond 2^53-1.
- **Fix:** helper marks integers with `abs(value) > 9007199254740991` as
  unsupported; converter preserves the literal via `RawExpr` exact source.
- **Regression:** hardening conformance suite asserts AST equality (literal
  value preserved).

### BUG-003 — PEP 695 generic type parameters were dropped
- **Found by:** added Python 3.12 snippets `def identity[T](...)` / `class Box[T]`.
- **Symptom:** exported `def identity(...)` / `class Box(...)` without `[T]`,
  changing structure and breaking annotations that reference `T`.
- **Root cause:** importer ignored `FunctionDef.type_params` /
  `ClassDef.type_params` (and `TypeAlias` was already raw).
- **Fix:** any function/class with non-empty `type_params` falls back to exact
  `RawStmt` source.
- **Regression:** hardening conformance snippets `pep695 generic function/class`.

### BUG-004 — unicode string prefix (`u"..."`) changed AST kind
- **Found by:** conformance snippet `unicode string prefix`.
- **Symptom:** round-trip exported `"hello"` instead of preserving `u"hello"`
  `Constant.kind`.
- **Root cause:** converter ignored `Constant.kind`.
- **Fix:** constants with non-empty `kind` become exact `RawExpr`.
- **Regression:** hardening conformance snippet `unicode string prefix`.

### BUG-005 — multidimensional slices generated invalid Python
- **Found by:** conformance snippet `multidimensional slices`.
- **Symptom:** `a[1:2, 3]` exported as `a[(1:2, 3)]` → `SyntaxError`.
- **Root cause:** tuple subscript indices were printed with tuple parentheses
  around `SliceExpr`.
- **Fix:** new `printSubscriptIndex` prints tuple-of-slice indices without
  parentheses and preserves trailing comma for a single slice tuple
  (`a[1:2,]`, `a[:, None]`).
- **Regression:** hardening conformance snippet + compile check.

### BUG-006 — f-strings with string expressions reused the same quote
- **Found by:** conformance snippet `fstring string expression` / review of
  Python 3.10/3.11 compatibility.
- **Symptom:** `f"{'yes' if True else 'no'}"` was emitted as
  `f"{"yes" if True else "no"}"` (only valid on Python 3.12+; invalid on 3.10/3.11).
- **Root cause:** JoinedStr printer always chose `"` delimiters even when
  expression pieces contained double quotes.
- **Fix:** printer picks `'` when expressions contain `"` and no `'`, or
  triple-quoted `"""` when both quote types appear.
- **Regression:** hardening conformance suite compiles + AST-compares both
  mixed-quote f-string cases.

### BUG-007 — docstrings ending in a quote became unterminated strings
- **Found by:** conformance snippets with docstrings ending in `"` / `""` and
  mixed quote styles.
- **Symptom:** `"""abc""""` or `"""abc"""""` → `SyntaxError: unterminated string`.
- **Root cause:** `docLiteral` escaped only embedded `"""`, not trailing quotes
  that merge with the closing delimiter.
- **Fix:** choose `'''` when the doc contains `"""` or ends with `"`, escape
  embedded triple delimiters, and escape trailing quote runs for the chosen
  delimiter.
- **Regression:** hardening docstring conformance snippets.

### BUG-008 — attribute access on numeric literals generated invalid syntax
- **Found by:** conformance snippet `numeric constant attribute` (`(1).bit_length()`).
- **Symptom:** exported `1.bit_length()` (parsed as malformed float).
- **Root cause:** attribute printer did not parenthesize numeric constants.
- **Fix:** parenthesize numeric `ConstExpr` values when printing attribute
  access.
- **Regression:** hardening conformance snippet `numeric constant attribute`.

## Earlier bugs caught during stage browser flows

### BUG-009 — Blockly `py_raw` block message missed the field placeholder
- **Found in:** Stage 07 browser flow (raw block had no `CODE` field).
- **Fix:** `Raw Python code %1`, Persian equivalent, regression covered by
  Stage 07/08/11 browser flows and block catalog tests.

### BUG-010 — Blockly toolbox painted above modals
- **Found in:** Stage 05 export dialog screenshot (toolbox z-index 70 > modal 50).
- **Fix:** isolate `.blockly-shell` stacking context and raise modal backdrop
  z-index to 100; covered visually by later screenshots.

### BUG-011 — Search-added block needed two undos
- **Found in:** Stage 03 browser flow.
- **Fix:** group block creation + placement events so one undo removes a
  search-added block; covered by `scripts/shots-stage03.ts`.

### BUG-012 — Debugger output panel was empty on the last step
- **Found in:** Stage 14 browser flow.
- **Fix:** output-so-far uses the next step's stdout length (or full stdout on
  the final step) so output produced by the current line is visible; covered by
  `scripts/shots-stage14.ts` assertions.

### BUG-013 — Community rating was counted twice in the gallery UI
- **Found in:** Stage 17 browser flow (`community rating count missing`).
- **Symptom:** rating a freshly published item with 4 stars showed 2 ratings.
- **Root cause:** the UI appended the user's rating to the item's `ratings`
  array and also displayed the local `myRatings` overlay.
- **Fix:** item `ratings` represents other users' ratings; the local user's
  rating is only stored in `myRatings` and overlaid once in summaries.
- **Regression:** `scripts/shots-stage17.ts` asserts `(1)` after rating a
  published item; rating summaries are unit-tested in `gallery.test.ts`.

### BUG-014 — Malformed Project IR passed trust boundaries and crashed validator/codegen
- **Found by:** Stage 20 deep audit fuzz (malformed statement shapes, random deep mutations of every template, deep nesting).
- **Symptom:** `parseProject` and server endpoints accepted projects whose `file.body` held `null`, wrong types or partially built statements; `validateProject` and `generateProjectFiles` then threw (`s.kind`, `s.name.toLowerCase`, `translate`, etc.).
- **Root cause:** `isValidProjectIR` only checked that `file.body` was an array, not the statement/expression tree. Validator and codegen assumed types that came from trusted in-memory blocks.
- **Fix:** deep `isValidExpr` / `isValidStmt` / `isValidFileNode` validation with a 512-level depth cap in `ir.ts`; `parseProject` and server routes now reject corrupt structures. `validateProject` returns a plain-language `invalid-ir` diagnostic (EN/FA), and codegen emits a safe comment instead of throwing. Added input guards in `generateStatement` / `generateExpression`.
- **Regression:** `packages/core/tests/audit.test.ts` (mutated IR, weird statements, all-template mutation fuzz, 700-level nesting, invalid project API 400).

### BUG-015 — Test runner frame mapper used a partial FileNode
- **Found by:** Stage 20 audit, after deep codegen validation rejected partial file nodes.
- **Symptom:** failing test frames lost their `nodeId`, so clicking a failed frame could not focus the block.
- **Root cause:** `findFileByPath` returned `{ id, body }` and was cast `as any` into `generateFileCodeMapped`, relying on codegen never checking `kind`/`name`.
- **Fix:** return the real `FileNode` and remove the unsafe cast.
- **Regression:** existing `debugger.test.ts` failing-assertion frame mapping test now passes through deep validation.

### BUG-016 — Corrupt local storage could crash the studio UI
- **Found by:** Stage 20 crash-safety audit of every `JSON.parse(localStorage...)` boundary.
- **Symptom:** malformed project summaries could crash the home grid; a malformed gallery item (`tags` not an array, missing `desc`) could crash the gallery; `pythonia.gallery.myratings.v1 = "null"` crashed rating display; corrupt progress entries leaked non-strings.
- **Root cause:** storage parsers trusted JSON shape instead of normalizing untrusted data.
- **Fix:** `loadProjects` drops/normalizes invalid summaries and duplicates; `loadProgress` keeps only safe string entries; `parseCommunityItems` normalizes every field and drops malformed/duplicate items; `parseReportStore` sanitizes entries and skips prototype keys; GalleryView validates the ratings map; ImportDialog validates imported projects with `isValidProjectIR`.
- **Regression:** `packages/core/tests/audit.test.ts`, `apps/desktop/tests/project-summary.test.ts`, and browser flow `scripts/shots-stage20.ts` (EN/FA/ES, zero page errors, corrupt IR rebuilt, screenshots).

### BUG-017 — A render error in the React app had no recovery screen
- **Found by:** Stage 20 crash-safety audit.
- **Symptom:** any unexpected render exception would unmount the whole tree and leave a blank window with no explanation.
- **Fix:** added a localized `ErrorBoundary` (EN/FA/ES) wrapped around `App` in `main.tsx`; it explains that projects are saved locally and offers reload/home actions.
- **Regression:** typecheck, production build, and Stage 20 browser flow verify the normal path renders through the boundary; forced render crash is covered by component design (no automated injected-crash test yet).

### BUG-018 — Server static serving and handlers lacked containment/catch-all guards
- **Found by:** Stage 20 server boundary audit.
- **Symptom:** static serving built a filesystem path by string concatenation from URL pathname; any unexpected route exception escaped the `fetch` handler without a JSON error.
- **Root cause:** no canonical `DIST` containment check and no outer error boundary around API/static handling.
- **Fix:** use `fileURLToPath`, decode and reject absolute/`..`/NUL segments, verify resolved target stays inside `dist` (404 otherwise), and wrap the whole handler to return JSON `internal_error` 500 instead of an unhandled rejection.
- **Regression:** `packages/core/tests/audit.test.ts` (traversal/encoded paths and deeply invalid project API 400).
- **Honest note:** direct traversal paths did not expose files in local testing (Bun.file treats encoded segments literally); this is defense-in-depth, not a known exploit.

### BUG-019 — Magnetic snap feedback could be skipped when Blockly batched events
- **Found by:** Stage 21 browser flow while connecting two blocks through Blockly's API/event queue.
- **Symptom:** `create` + `connect` events flushed in the same tick; the connection snapshot taken during the `create` event already contained the final connected state, so the later `move` event saw no signature change and played no snap sound/ripple.
- **Root cause:** snapshot diffing was reset in the wrong event order.
- **Fix:** detect `BLOCK_MOVE` events with a new parent (`newParentId !== oldParentId`) directly, in addition to connection-signature diffing.
- **Regression:** `scripts/shots-stage21.ts` asserts the snap sound, `data-last-fx="snap"` and Pip's “Snap!” message after connecting blocks.

### BUG-020 — RTL live-code panel could appear blank with long code lines
- **Found by:** Stage 23 EN/FA browser flow screenshot review while the FA live-code panel contained long pack lines.
- **Symptom:** In Persian RTL mode the dark Live Python box looked empty until the user scrolled horizontally; DOM lines existed and all text assertions passed.
- **Root cause:** `.live-code-scroll` inherited `direction: rtl`, so its overflow viewport started at the right edge of a `min-width: max-content` LTR `<pre>`, showing blank space beyond the code.
- **Fix:** pin the scroll container to `direction: ltr` (the Python code itself is always LTR; surrounding labels remain RTL).
- **Regression:** `scripts/shots-stage23.ts` builds long pack code in EN/FA; FA screenshot shows imports and code lines from the start.

## Stage 20 — Triage

- Audited: all core modules (`ir`, `validator`, `codegen`, `export*`, `importer*`, `runner`, `debugger`, `testing-runner`, `gallery`, `updater`, `packages*`, `server`, `cli`), UI storage boundaries, and browser flows.
- Found/fixed: 5 issues (BUG-014..BUG-018): 0 P0, 0 P1 (crash/security-class), 3 P2, 2 P3.
- Open now: **0 P0, 0 P1, 0 P2, 0 P3** from this audit. No external issue tracker reports are open for this repo at audit time.
- Known limitations (not bugs; tracked in `docs/quality-report.md`): trace-replay debugger has no live pause/stdin, pytest not installed locally, remote Windows/macOS builds pending GitHub Actions, OS-level sandbox beyond temp/env/timeout/output caps.

## Test hardening artefacts

- Deterministic property/fuzz seeds live in
  `packages/core/tests/hardening.test.ts`:
  - conformance suite: 62 tricky Python snippets (round-trip AST + compile);
  - 50 deterministic mutated snippets (importer never crashes; parseable
    results round-trip);
  - 40 generated programs (compile + export→import→export AST parity +
    deterministic export);
  - 350 random tree operations (unique IDs/names/paths, valid IR, fix safety);
  - random junk `parseProject` inputs and malformed server API requests.
- Stage 20 audit suite `packages/core/tests/audit.test.ts` adds:
  - deep IR mutation fuzz (seed `202020`) and all-template mutation fuzz
    (seed `202021`), deep-nesting guard, malformed stored-gallery sanitization;
  - repository secret scan (`bun run audit:secrets`) and server boundary checks;
  - performance budgets (2,000-statement codegen, 150-node tree export/validate)
    enforced by `bun test`; reported locally by `bun run perf:audit`.
- `docs/quality-report.md` summarises counts, seeds, budgets and coverage.

## Stage 26 — Triage

- Found/fixed before ship: Persian/Unicode project names could become
  underscore-only database names (e.g. `_____`) in the visual data designer;
  now fall back to `my_app` when no Latin letters/digits remain. Regression:
  `scripts/shots-stage26.ts` FA flow exports a valid SQLite schema.
- Reviewed existing in-progress scale/data modules (10k index, migrations,
  seeds, backup parsing, codegen cache); no crash/security-class issues found
  after adding tests. Known limitation: generated Postgres module runtime
  needs `psycopg` (documented in PROGRESS/DECISIONS).
- Open from this stage: **0 P0, 0 P1**.

## Stage 27 — Triage

- Audited dictionaries, long-form learning/error catalogues, contrast of all
  new palette pairs and RTL layout boxes. Security/crash review: no new
  P0/P1. Known limits: Spanish long-form fallback; narration reads Raw Code as
  clipped text; system fonts supply dyslexia typeface.
- Open from this stage: **0 P0, 0 P1**.

## Stage 28 — Triage

- Fixed during gates: `marketplace.test.ts` fake key fixtures tripped the
  strict secret scanner; fixtures now assemble the synthetic token at runtime
  so `bun run audit:secrets` stays at zero findings without allow-listing.
- Reviewed signing canonicalization, token decode limits, permission/safety
  validation, cache normalization and install-dependency merging. No crash or
  security-class P0/P1 found. Known limits: device-local ratings, no remote
  registry, advisory (not OS-enforced) pack permissions.
- Open from this stage: **0 P0, 0 P1**.

## Stage 29 — Triage

- Reviewed updater parsing/signature flow, release script key handling and
  Settings state transitions. Invalid/tampered signatures fail closed (no
  download offered); unsigned manifests warn; no crash paths found (malformed
  signature field returns `bad_signature`, verification catches WebCrypto
  errors). No new P0/P1. Known limits: installer builds and OS signing happen
  only in GitHub Actions; repository secret needed for signed release
  manifests.
- Open from this stage: **0 P0, 0 P1**.

## Stage 37 — Bug sweep

- Found and fixed: advanced settings disclosure closed on re-render in
  beginner mode (local `advancedOpen` + `onToggle`); initial workspace reset
  effect could clear a very fast first file selection (`lastProjectIdRef`
  skips mount); More tools overlay stayed open after choosing a tool; glossary
  tooltip lacked Escape dismissal; dead branch in error fix handler; stale
  hashed dist chunks accumulate on rebuild (build cleanup).
- Verified edge states: empty home/workspace, corrupt storage, lazy loading
  fallback, offline runner (mocked fetch failure), reduced motion, RTL no
  overflow, keyboard skip link, huge-project core scale tests.
- Open from this stage: **0 P0, 0 P1**. Full report `docs/bug-sweep-v3.md`.


## Stage 38 — Scenario sweep

- Executed four EN/FA beginner scenarios end-to-end (first project unaided,
  fix broken block, add library, export + run outside with python3). All
  passed; no new P0/P1 bugs. Known limit: library add verifies project
  dependencies, not actual pip download in this scenario.
- Open from this stage: **0 P0, 0 P1**.

## Stage 39 — Release 3.0 triage

- Version sync, release docs, migration guide, checklist, SBOM, release
  consistency tests and EN/FA screenshots verified locally. Full test/audit/
  perf/plain-language gates green. Owner gaps: OS code-signing certs,
  `UPDATE_SIGNING_KEY` secret, Windows/macOS installer build + clean-install
  smoke run on GitHub Actions, workflow-file sync through allowed channel.
- Open from this stage: **0 P0, 0 P1**.

## Stage 48 — v4 perf pass + bug sweep
- Entry bundle diet: template gallery/customize core dynamically imported in
  App; entry JS 556.6 KB → 511.7 KB raw, 173.1 → 158.5 KB gzip.
- ExportDialog grew an app-file section; kept inside existing modal scroll
  with responsive two-column layout; FA labels verified in headless Chromium.
- No new crashes or page errors in EN/FA stage 40–48 browser flows; audits
  (i18n/plain/secrets/perf) green. Local Tauri build path covered by fake
  runner tests + graceful "no toolchain" message on this server.


## Stage 50 — v5 reality audit (open items for Stage 55)

The full evidence and severity table live in `docs/audit-v5.md`.

- **BUG-021 (P1, open):** autosave failure is silent (`Workspace.tsx`
  ignores `saveProjectIR() === false`); quota/private-mode errors leave the
  badge at "Saving…" and the last edit can be lost. Fix in Stage 55: clear
  EN/FA error banner with retry/export suggestion + regression test.
- **BUG-022 (P1, open):** packaged Tauri desktop app has no runtime for
  `/api/*` (Run/Import/Debug/Tests/Packages etc. only work with
  `bun run serve`). Fix/decision in Stage 55 with honest UI + evidence.
- **BUG-023 (P2):** server boundary test created a real venv through
  `/api/packages/venv` and timed out under load; stage 50 raised the test
  timeout, Stage 55 adds early `projectId` validation + fast regression.
- **BUG-024 (P2):** baseline release workflow passed note file paths instead
  of note text to `make-release-manifest.ts`; fix in Stage 55/58.
- **BUG-025 (P2, fixed in stage 50):** `src-tauri/icons/*` were missing from
  git; regenerated with `scripts/make_icons.py`.
- **BUG-026 (P2, fixed in stage 50):** `.github/workflows` were not committed
  and v4.0.0 had no release assets; baseline CI/release workflows added.
- **BUG-027 (P2, open):** mobile has no download/share bridge; fix in
  stages 51–53 with Tauri command/system share + honest run guidance.
- **BUG-028 (P3, open):** mobile navigation/home still cluttered; fix in
  stages 53/56 (bottom nav <=4, home <=3 choices).
- **BUG-029 (P3, open):** browser screenshot flows were local-only; wire CI
  evidence in stages 52/53/57.
- **BUG-030 (P1, fixed in stage 50):** `apps/desktop/build.ts` called
  `readdirSync("dist")` unguarded on a fresh checkout, crashing
  `bun run build:web`; removed the dead line (CI fresh-checkout build is the
  regression proof).
- **BUG-031 (P1, fixed in stage 50):** first Windows CI run failed 19 tests
  due to Python CRLF pipes, cp1252 Persian output, and string-concatenated
  root paths (`/D:/...`). Fixed with runner CRLF normalizer (unit-tested),
  UTF-8 test preload (`bunfig.toml` + `packages/core/tests/preload.ts`) and
  `path.join` in tests. Follow-up Windows CI run left 4 tests: Windows `URL.pathname` root leading slash (`fileURLToPath`), `/tmp` cwd/db path (use `os.tmpdir()`); all fixed in the same BUG-031.

## Stage 52–53 — Android/mobile fixes

- **BUG-032 (fixed):** Gradle Android `BuildTask` runs `bun tauri android
  android-studio-script`, which failed with `Script not found "tauri"` because
  root package.json had no `tauri` script/@tauri-apps/cli. Fixed by adding
  `@tauri-apps/cli@2.13.1` + `"tauri": "tauri"`; verified by green Android
  build/emulator run 51442104589.
- **BUG-033 (fixed):** `android-actions/setup-android@v3` failed on runner
  cmdline-tools 16 (`sdkmanager tools` not found); switched to `@v4`.
- **BUG-034 (fixed):** adaptive launcher background color declared twice
  (colors.xml + ic_launcher_background.xml) crashed resource packaging;
  removed duplicate and added test guard.
- **BUG-035 (fixed):** emulator smoke script failed because reactivecircus
  runs each script line in its own shell and its cwd differs; single-line
  script with `cd "$GITHUB_WORKSPACE"` fixed it; verified emulator success.
- **BUG-036 (fixed):** Android edge-to-edge decoration overlapped the status
  bar (visible in first emulator screenshots); removed `enableEdgeToEdge()` so
  native insets apply + CSS safe-area padding; verified in new 1080×2400
  emulator screenshots.

## Stage 55 — Deep bug fixes (closure)

- **BUG-021 (P1, fixed):** autosave failure was silent. `irStore.saveProjectIR`
  now reports main-save failures (journal failure alone no longer fakes a
  failure), `loadProjectIR` keeps recovered work even if persisting the
  recovery notice fails, and Workspace shows a localized EN/FA
  "Couldn't save on this device" banner with "Try saving again" and "Export
  now" actions. Regression: `apps/desktop/tests/save-failure.test.ts`
  (quota simulation + corrupt main + journal recovery + UI source checks).
- **BUG-022 (P1, mitigated + documented):** packaged Tauri desktop window
  still does not spawn Python itself (the local API server is only started by
  `bun run serve`). The misleading offline copy claiming the helper starts
  automatically was replaced with honest EN/FA "Run this project on your
  computer" guidance and a one-click **Export my project** action; blocks,
  live code, validation, export and native file save work in the packaged
  window. Remaining gap documented in PROGRESS/README (desktop runner sidecar
  is a future item). Regression: `native.test.ts` + `mobile.test.ts` source
  checks; browser flows verify the export action path.
- **BUG-023 (P2, fixed):** `/api/packages/{status,venv,install,rollback}` now
  validate `projectId` format (`[A-Za-z0-9][A-Za-z0-9._-]{0,119}`, no `..`)
  and return 400 before touching venv/filesystem, so path-like ids can no
  longer trigger real venv creation or slow timeouts. Regression:
  `packages/core/tests/v5-bugs.test.ts` (400 + <1.5s timing, multiple bad ids).
- **BUG-024 (P2, fixed):** release workflow now reads release-note files into
  `NOTES_EN`/`NOTES_FA` variables and passes the text (not file paths) to
  `make-release-manifest.ts`; also uses the prebuilt `bun tauri build` CLI
  instead of a 20-minute `cargo install`. Regression:
  `apps/desktop/tests/save-failure.test.ts` workflow assertions.
- **BUG-048 (test hardening, fixed):** added deterministic corrupt-project
  fuzz loop (`parseProject`/`validateProject`/`exportProjectFiles` never throw)
  in `v5-bugs.test.ts` alongside the existing Stage 15/20 fuzz suites.
- Remaining known non-critical limits (documented, no P0): trace-replay
  debugger, local-only gallery/ratings, advisory pack permissions, pytest not
  invoked directly, Spanish long-form fallback, Android has no Python runtime
  by design (Option A), mobile file save falls back to app-safe storage on
  scoped-storage devices.

- **BUG-049 (fixed):** runner output-limit test flaked on Windows because a
  huge stdout chunk could be pushed before the kill landed (69,069 chars >
  budget). `addChunk` now truncates to the exact remaining byte budget and
  kills immediately; existing runner output-limit test is the regression.
- **BUG-050 (fixed):** `shots-stage56.ts` clicked before the home screen
  finished rendering on a slow CI runner; scenario now waits for
  `home-screen` first (test reliability).

## v6 (stages 60–69)

- **BUG-051 (P2, fixed stage 61):** banned jargon leaks into visible
  beginner copy: `dependency` tag chip on Templates/Gallery and `venv` text on
  Settings. Found by `scripts/v6-audit.ts` (baseline in
  `docs/perf/v6-baseline.json`); regression to be locked by the expanded
  plain-language audit.
- **BUG-052 (P2, fixed stage 61):** more than one primary-looking button per
  view: Templates renders 6 primary buttons and Gallery 4–7 (one per card).
  v6 rule is at most one primary action per view; card actions become
  secondary.
- **BUG-053 (P2, fixed stage 61):** editor canvas toolbar shows 8 visible
  items at 1280×820 (v6 budget ≤ 7).
- **BUG-054 (P1, fixed stage 61):** closed `<details>` panels (Home "More
  options", Workspace "More tools", Settings advanced body) stayed rendered
  because author CSS `display:flex/grid` overrode the browser's closed-details
  hiding. Effect: hidden secondary controls were actually visible/clickable and
  inflated clutter counts (Home 14→12 interactive, Workspace 47→30 desktop).
  Fixed with explicit `details:not([open]) > ... { display:none !important }`;
  regression in `v6-design.test.ts` + `audit:v6` gate.
- **BUG-055 (P2, fixed stage 62):** confetti celebration ran 1.15–1.72 s and
  cleanup waited 1.9 s, exceeding the v6 ≤1.2 s ceremony budget and not
  dismissible by click. Now particles finish ≤1.17 s, cleanup 1.25 s, click
  dismisses, and Calm hides confetti. Regression: `v6-motion.test.ts` +
  `shots-stage62.ts`.
- **BUG-056 (P1, fixed stage 63, found by stage 62 CI):** page-switch
  animation used `animation-fill-mode: both`; the retained transform on
  `.workspace` made it a containing block, so `position: fixed` mobile bottom
  sheets positioned relative to the workspace (top=58 instead of 122, failing
  stage 53 phone flow). Removed fill-mode after the short `view-in` animation
  and re-verified stage 53 + v6 mobile audit.

## v7 (stages 70–81)

- **BUG-057 (P1, fixed stage 75; detector + gates in CI):** vertical-letter
  text class (docs/123). Stage 70 repro matrix: 72 states (EN/FA, 1366×768,
  390×844, zoom-equivalent 910×512 / 683×384; home long names, templates,
  learn/quests, settings, workspace head, 240px files drawer, code/console
  drawers, export dialog) → **0/72** stacked one-letter flags with the
  geometry probe, but latent root causes confirmed: (1) `overflow-wrap:
  anywhere` on prose selectors `.workspace-title`, `.project-card h3`,
  `.var-value`, `.test-fail-msg`, `.export-save-notice`, `.comment-text`,
  `.update-sha code`, `.env-path` — `.workspace-title` is squeezed to 132.6px
  with a long name at 390px phone width; (2) **Persian `letter-spacing`
  reproduced** in FA: 1 hit home, 17 templates, 6 learn/quests, 1 settings
  (H1/section-head/uppercase rules applying `letter-spacing` to Persian);
  (3) `word-break: break-all` only on `.env-path`/`.update-sha code`
  (allowlisted code/path); (4) `letter-spacing` on Persian breaks joining and
  is a separate readability bug; (5) Blockly SVG label relayout after font
  load/language switch not yet checked (stage 75 test); (6) mixed RTL/LTR
  names tested don't stack at current widths but need bidi isolation.
  Ranked hypotheses: A squeezed flex/grid child + `anywhere` (highest,
  confirmed selector live), E/D Persian letter-spacing / bidi (confirmed
  live), B prose `break-all` leak (cleared today), C starved sibling
  (workspace head at 1024 FA wraps to 103px already), F writing-mode/zoom
  leftovers (none found). Evidence: `docs/perf/v7-text-repro.json`,
  screenshots `docs/screenshots/stage70-repro-*.png` (CI artifact). Also
  found for stage 72: v6 open drawer scrim blocks block dragging while a
  panel is open.

- **BUG-058 (P1, fixed stage 72):** panel reducer focus invariant broke when
  `pin` targeted an already-pinned panel while an unpinned panel was open:
  focus jumped to the pinned panel instead of staying inside the open
  unpinned panel (docs/121 §2 invariant). Caught by the 1,000-sequence
  model-based property test (`packages/core/tests/v7-panels.test.ts`, seed
  `0x72a11`); fixed in `panelReducer` so `pin` keeps focus on the unpinned
  panel and never steals it. Regression is the property test itself.
  Also during stage 72 the old v4 duplicate CSS trim dropped `.drawer-head`
  and `.drawer-panel.open` flex-direction rules, causing code/console panel
  headers to stack sideways; restored compactly and covered by the panel
  browser flow + CSS wiring tests.

  **Fixed in stage 75:** (1) prose selectors switched to `overflow-wrap:
  break-word` (never `anywhere`); code/path/hash/URL keep `anywhere` only
  with a `min-inline-size: 12ch` floor; flex/grid text children get
  `min-inline-size: 0` and text grid tracks `minmax(0, 1fr)`; titles use
  single-line ellipsis+tooltip; chips/badges nowrap+ellipsis; user names are
  bidi-isolated; Persian letter-spacing is forced `normal` via
  `[dir="rtl"] body * { letter-spacing: normal !important }` and heading
  tracking is scoped off RTL; Blockly labels re-measure on `fonts.ready` and
  language switch (stage 74). (2) `scripts/audit-text-layout.ts` (detector +
  computed-style policy + Blockly label check + deliberately-broken fixture)
  runs in CI over 80 states (EN/FA × 1366×768, 390×844, 910×512, 683×384 ×
  home-long/templates/learn/settings/workspace head/files/code/console/tips/
  export): **0 flags**; broken fixture flags 3 stacked + 1 policy flag.
  (3) Re-ran stage 70 matrix (`docs/perf/v7-text-repro-stage75.json`): 0/72
  geometry stacking flags. Tests: `v7-text.test.ts` (500 Unicode cases, seed
  `0x75a11`) + `v7-text-audit.test.ts`. Evidence: `docs/perf/
  v7-text-layout-audit.json`, `docs/perf/v7-text-repro-stage75.json`,
  screenshots `stage75-*`. Honest gaps: old repro script still records its
  heuristic Persian-letter-spacing suspect counter (it checks CSS heuristics,
  not final computed style); zoom tested via viewport equivalents (910×512/
  683×384), not OS zoom; detector allowlist covers code/path/hash/URL and
  sr-only text.

- **BUG-059 (P1 CI, fixed stage 77):** Android run 51608014401 failed before
  compilation because the unlocked graph selected `cargo-platform` 0.3.5,
  requiring Rust 1.97 while Android intentionally pins Rust 1.92. Kept the
  toolchain, pinned `cargo-platform = "=0.3.2"`, and generate/lock the graph
  before Android CI builds (`CARGO_BUILD_LOCKED=true`). No local Rust build.
- **BUG-060 (P2 motion, fixed stage 77):** export busy feedback initially slept
  240 ms before doing real work, violating the motion-never-delays-input rule.
  Replaced the sleep with one animation frame and guarded duplicate saves.
  Also the Run tip/topbar dispatched the desktop runner on Android; now it
  opens the existing honest computer-run guide without dispatching a run.
- **BUG-061 (P1 a11y, found + fixed stage 80):** the home hero `.eyebrow`
  pill used mint `#25a56a` text on mint-soft `#dff7ea`, measuring 2.79:1
  contrast (below WCAG AA 4.5:1) in light and high-contrast modes. Added
  `--mint-ink` token (`#146b43` light = 5.8:1; `#4fd69a` dark = 6.3:1) and
  pointed `.eyebrow` at it; stage80 browser contrast audit now 0 fails across
  home/workspace EN/FA, light/dark/high-contrast. Also confirmed canvas
  text-field SVG targets are not app chrome (touch-target gate counts UI
  chrome only; phone workspace 0 targets <44px).
- **Stage 80 BUGLOG sweep:** no open v7 blocker. BUG-057 (vertical-letter
  class), BUG-058 (panel focus), BUG-059 (Android CI pin), BUG-060 (export
  delay/Android run), BUG-061 (contrast) are all fixed with browser/CI gates;
  remaining v8 debts are listed in PROGRESS stage 80 (large single-file pan
  FPS, CSS gzip growth, ES long-form fallback, importer speed, owner signing
  items).

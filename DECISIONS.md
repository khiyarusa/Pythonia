# Decisions

- Name: Pythonia. Tauri 2 + React/TS UI + Blockly zelos.
- Project IR is source of truth; exported Python mirrors block structure exactly.
- Stage 00: core engine is written in TypeScript (runs in Bun for CLI/tests/server
  and is bundled into the UI) because this build server has no Rust toolchain and
  ~250 MB available RAM. The Tauri Rust crate is a thin native shell; heavy
  Tauri builds run on GitHub Actions. The engine stays framework-free so it can
  later be ported or wrapped by Rust without changing the IR or public contracts.
- Stage 00: app is also served by a tiny Bun server for local development,
  screenshots and headless tests, so every feature can be verified in a real
  browser even when the desktop toolchain is unavailable.
- Local verification uses `bun test`, `bun run build:web`, headless Chromium
  screenshots, and a Python 3.12 runtime for execute/import checks.

## Stage 23 — Real-world Packs
- Pack blocks remain normal IR constructs (no parallel AST): web routes are
  decorated `FunctionDefStmt`, bots use `await` calls, files use `with open`,
  AI uses keyword calls, so import/export/round-trip stays uniform.
- Codegen auto-manages imports for pack helper names only when referenced and
  not already bound; `.env.example` is derived from `.env` key names (settings
  and `os.getenv("KEY")`) and never contains values.
- Safe offline demos in every pack `main.py` use only the standard library;
  third-party integration files compile locally and are exercised through
  pack tests instead of network/API calls.

## Stage 24 — Live Everything
- Hot reload, inline output bubbles and the live inspector are frontend-driven
  over the existing fresh-sandbox runner/debug APIs; no persistent process is
  reused for normal runs. Inline bubbles and the inspector use trace steps and
  stdout offsets to map output to block node ids.
- The REPL playground uses one persistent Python helper process per dialog
  session with a fresh temp cwd and minimal env, JSON-lines protocol, timeout
  and max-12-session cap.
- Profiling uses CPython cProfile in a sandbox and reports project-local
  functions as a single sorted bar list ("beginner flame view") rather than a
  hierarchical call-tree graph.
## Stage 26 — Scale & Data
- Huge-project strategy: index blocks in chunks (yielding to the UI thread,
  no worker yet) and virtualize the tree rows; files remain the natural unit
  of Blockly scale. Incremental codegen caches whole statements keyed by
  file/statement id + content hash, guaranteeing byte-identical output.
- Database designer stores its own schema/seeds/migration history in
  localStorage (`pythonia.data.v1`) and writes generated database code into
  the project as a single Raw Code block in `data/database.py`, keeping the
  IR source of truth and export mirror exact.
- Generated database modules target SQLite at runtime as the safe default;
  PostgreSQL exports real DDL/migrations but runtime requires `psycopg`.
## Stage 27 — Accessibility & i18n Deep
- Block narration is derived from the IR (not Blockly block text) so it stays
  bilingual and accurate even for imported code; selected node ids from Blockly
  map back to statements/expressions for the live region.
- Palettes live in core/accessibility.ts, are exposed as CSS custom properties
  per `data-palette`, and are fed into Blockly's theme so visual and semantic
  colour choices match; contrast is enforced by an automated WCAG AA audit.
- Number/date localization wraps Intl in core/locale.ts with safe fallbacks;
  Persian digits are native via `fa-IR` formatting and accepted in inputs via
  digit normalization, while exported Python stays ASCII source.
- The i18n parity audit is a standalone script and part of `bun test`; values
  that are intentionally Latin-only are explicitly allow-listed.

## Stage 28 — Marketplace & Trust
- Pack signatures cover a canonical JSON payload (sorted tags/permissions,
  stable key order) with ECDSA P-256/SHA-256; only the public JWK ships in the
  app, and private keys are generated offline and never written to disk.
- Signed pack tokens are `PYIA-PACK1.<base64url(JSON)>` with strict decode
  limits (size, schema, version/channel/permission validation) so pasting a
  pack code can never crash or install an unsigned/tampered pack.
- Ratings and installed-version state are device-local in localStorage under
  `pythonia.marketplace.v1`; offline catalog cache is a separate validated
  key (`pythonia.marketplace.cache.v1`) so corrupt cache entries are dropped
  without losing ratings/installs.
- Update channels filter visibility: stable shows stable only, beta adds beta,
  nightly shows all; updates use semver comparison against installed versions.
- Permissions are declarative + review-enforced (high-risk needs a bilingual
  safety note) rather than kernel-enforced; this limitation is stated in the
  security audit instead of overclaiming sandboxing.
- SBOM is generated from `bun.lock` into docs/sbom.json and checked by tests;
  regenerated via `bun run sbom`, not hand-edited.

## Stage 29 — Release 2.0
- Update manifest signatures use ECDSA P-256/SHA-256 over a canonical JSON
  payload (fixed key order, sorted platforms, lowercased hashes) stored in the
  optional `signature` field; `schemaVersion` stays `1` so 1.0 clients can
  still parse v2 manifests (they ignore the signature; 2.0 verifies it).
- The updater public key is committed in `update-signatures.ts`; the matching
  private JWK is never stored in the repo — `scripts/update-keys.ts` prints it
  once for the CI `UPDATE_SIGNING_KEY` secret. Setting the secret is an owner
  launch step, documented in the 2.0 checklist.
- Settings treats a present-but-invalid signature as an invalid manifest
  (no update offered) and an unsigned manifest as a warning (still offers
  download with checksum verification for forks/offline mirrors). This keeps
  custom manifest URLs usable while making trust status explicit.
- Release notes exist under both `release-notes-2.0.0-*` (tag-derived name
  used by the release workflow) and `release-notes-2.0-*` aliases so the
  workflow body selection works and docs links are stable.
- Version bumped to 2.0.0 in all manifests; IR schema version remains 1 and
  localStorage keys are unchanged, so upgrading from 1.0 needs no migration
  step beyond installing the new build.


## Stage 30–39 — Release 3.0 simplification
- Beginner mode is the default and remembered opt-in (`pythonia.mode`); all
  advanced features stay reachable (nav, More tools, More blocks, Advanced
  settings), never deleted.
- Guided path state is device-local (`pythonia.guided.v1`) per first project;
  skipped/done never auto-restarts.
- Glossary tooltips are in-place click buttons (not hover-only) for keyboard
  and touch accessibility.
- Lazy loading is implemented with React.lazy + Bun `--splitting`; entry
  chunk budget enforced (700 KB raw / 220 KB gzip) with core memory/timing
  budgets in `scripts/perf-budget.ts`.
- `.github/workflows/ci.yml` perf gate and workflow edits remain local-only
  because the GitHub MCP App cannot push workflow files.


## v7 — stages 70–81 decisions
- Physical right rail in both LTR and RTL: the v7 shell keeps the slim
  (52px desktop) rail on the physical right edge in English and Persian
  (owner request). Text inside panels stays correctly directed (RTL in FA,
  LTR code). Stage 78 re-measured the rail edge on desktop EN and FA and
  confirmed `right = innerWidth` in both; phone uses the horizontal bottom
  pill (stage 71/72 spec) rather than a right rail. Evidence:
  `docs/perf/v7-clarity-evidence.json` (`rail`), screenshots `stage78-*`.
- Stage 78 declutter: the legacy flow strip is collapsed into one floating
  step-hint chip (`<details>` summary) with the 4 steps and dismiss inside
  the popover; inside the workspace on phone the separate global
  `mobile-nav` is hidden because the workspace already has its own bottom
  rail, and the shell uses the full dynamic viewport height. Home keeps the
  4-item bottom nav.

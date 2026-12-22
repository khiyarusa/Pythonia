# Quality Report (Stage 20)

Started during Stage 15 hardening and refreshed by the Stage 20 deep audit. All
commands are lightweight and run locally on the small build server.

## Suites

| Area | File | Highlights |
| --- | --- | --- |
| Core health/tokens/i18n | `packages/core/tests/health.test.ts`, `apps/desktop/tests/*` | EN/FA key parity, WCAG contrast, catalog examples, highlighter |
| Tree + names | `packages/core/tests/ir.test.ts`, `projectName.test.ts` | Unicode identifiers, rename/delete/move, preview mirror, serialization |
| Validator | `packages/core/tests/validator.test.ts` | names, definitions, params, imports, missing symbols, cycles, fixes, EN/FA text |
| Codegen/export | `packages/core/tests/codegen.test.ts`, `export.test.ts` | all IR nodes, Python-verified output, import sorting, zip, metadata |
| Importer/round-trip | `packages/core/tests/importer.test.ts`, `hardening.test.ts` | CPython AST mapping, raw/comment preservation, directory import, conformance |
| Runner | `packages/core/tests/runner.test.ts` | sandbox, stdin, stop, timeout, output cap, friendly mapped errors |
| Packages/venv | `packages/core/tests/packages.test.ts` | catalog safety, validation, lockfiles, rollback metadata, real venv creation |
| Templates/learning | `templates.test.ts`, `learning.test.ts`, `debugger.test.ts` | every template runs, quest/lesson content, debugger, test runner, pytest export |
| Audit/fuzz/budgets | `packages/core/tests/audit.test.ts` | deep IR/template mutation fuzz, nesting guard, stored-gallery sanitization, secret scan, server boundary checks, perf budgets |
| Studio feel/motion | `apps/desktop/tests/studio-feel.test.ts` | spring solver clamp/overshoot/rest, reduced-motion fallback, sound mute persistence/logging |

## Stage 21 studio feel evidence

- Browser flow `scripts/shots-stage21.ts` verified in real headless Chromium:
  living background animated (static under `calm=1`), sound default on and
  mute/unmute persisted in `localStorage`, add-block spring FX + sound,
  magnetic snap radius `42` with snap ripple/sound/message, run success
  celebration + confetti + success sound, and EN/FA/ES paths with zero page
  errors.
- Measured frame budget while living background + spring block add ran:
  ~59.2–60 fps average, 16.8 ms p95 frame time (test budget: avg ≥ 50 fps,
  p95 ≤ 25 ms); spring solver itself recorded ≤ 16.8 ms max frame in the
  normal run.
- Reduced-motion parity: with `?calm=1`, orb CSS animation is `none`, spring
  FX settles synchronously (`reducedSettles > 0`, `active === 0`), block add
  and sound still work, and no crash screen appears.
- Screenshots: `docs/screenshots/stage21-studio-en.png`,
  `stage21-studio-fa.png`, `stage21-calm-en.png` (visual review: EN/FA RTL
  layout, studio buddy celebration bubble, confetti, living background).
- Honest gaps: frame/FPS proof is scripted metrics, not a recorded video;
  synthesized sounds were verified through the event log/toggle, not human
  listening on physical speakers; no forced React crash injection test.

## Stage 20 audit results

- **Deep audit scope:** all core modules (`ir`, `validator`, `codegen`,
  `export*`, `importer*`, `runner`, `debugger`, `testing-runner`, `gallery`,
  `updater`, `packages*`, `server`, `cli`), UI local-storage boundaries, and
  browser flows. Findings BUG-014..BUG-018 fixed; triage open **0 P0 / 0 P1 /
  0 P2 / 0 P3**.
- **Crash safety added:** deep expression/statement IR validation with a
  depth cap; parser, server and UI import boundaries reject malformed projects;
  validator emits EN/FA `invalid-ir` diagnostics; codegen never throws on bad
  block data; React `ErrorBoundary` recovery screen; corrupt local storage
  normalized on load.
- **Secret scanning in CI:** `bun run audit:secrets` scans the repository for
  real `.env` files and embedded secret-like literals, and the same scanner runs
  inside `bun test` (`audit.test.ts`). Test fixtures synthesize tokens at runtime
  so the whole tree, including tests, is scanned with zero findings.
- **Fuzz/property expansion:** all 7 templates are deep-mutated for 24 rounds
  each (seed `202021`); base audit mutation fuzz (seed `202020`); 700-level
  nesting rejected without stack overflow; malformed stored gallery/report data
  sanitized; server traversal/encoded paths and deeply invalid project payloads
  checked.

### Performance budgets

Enforced in `packages/core/tests/audit.test.ts` (part of `bun test`, so CI runs
them automatically): 2,000-statement codegen under 1,200 ms and 150-node /
500-statement tree export + validation + preview under 1,200 ms.

Local report (`bun run perf:audit`, this server, generous budgets):

| Workload | Measured |
| --- | --- |
| codegen 2,000 statements | ~14 ms |
| parse + deep validate 2,000 statements | ~17 ms |
| export + validate + preview (150 nodes, 500 statements) | ~12 ms |

## Hardening seeds and invariants

- Conformance snippets: 62 (operators/precedence, f-strings, docstrings,
  comprehensions, async, slices, decorators, imports, raw constructs, comments,
  PEP 695 generics, Unicode identifiers).
- Mutation fuzz seed `987654`: 50 mutated snippets; every parseable mutation
  must export compiled Python with normalized-AST parity.
- Program property seed `20260101`: 40 generated programs must compile, round-trip
  through import→export with AST parity, and export deterministically.
- Tree property seed `424242`: 350 random tree operations keep unique IDs,
  unique sibling names, unique preview paths, valid serialized IR, and all
  available one-click fixes keep the IR valid.
- Parser junk fuzz seed `77`: 120 random strings rejected by `parseProject`
  without throwing; malformed API requests return JSON errors instead of
  crashing the server.

## Known limitations carried forward

- Debugger is trace-record/replay (no live pause), and interactive input is not
  wired into the debug dialog.
- pytest export is validated via generated config/tests + built-in test runner
  because pytest is not installed on the build server.
- Desktop/Tauri and Windows/macOS CI builds run on GitHub Actions; this server
  has no Rust toolchain.
- OS-level sandboxing beyond temp-dir/minimal-env/timeouts is planned for the
  security stage.

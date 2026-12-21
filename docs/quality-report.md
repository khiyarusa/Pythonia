# Quality Report (Stage 15)

Generated during Stage 15 hardening. All commands are lightweight and run
locally on the small build server.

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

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
- `docs/quality-report.md` summarises counts, seeds and coverage.

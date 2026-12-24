# v7 contracts (Rattle-style) and property-based tests

This document is law for stages 70–81. "Rattle-style" means every non-trivial
function/module states, in code comments next to the implementation and in
tests that enforce them:

- **requires** — what the caller must guarantee before the call. If a
  requirement can be violated by user input, the function must validate and
  return a diagnostic instead of trusting it (user input never panics).
- **ensures** — what the function guarantees afterwards, including on error
  paths (what state is left untouched, what is rolled back).
- **invariant** — what stays true across calls for stateful modules (panel
  state machine, autosave journal, prefs store).

Contracts are written in plain language precise enough to test. A contract
that cannot fail a test is decoration; rewrite it until it can.

## 1. Layout solver and rect math (`packages/core/src/layout.ts` and successors)

```
rectUnionArea(rects)
  requires: every rect has finite x/y/width/height; width/height ≥ 0
            (negative or NaN inputs are clamped/rejected, never propagated)
  ensures:  result ≥ max single area; result ≤ sum of areas;
            result = sum when rects are pairwise disjoint;
            adding a rect never decreases the result;
            result is invariant under rect order and under splitting a rect
            into two halves along either axis (within float epsilon)

canvasShare(canvas, viewport) / usableShare(canvas, occluders, viewport)
  requires: viewport area > 0 (else return 0, documented)
  ensures:  0 ≤ result ≤ 1; usableShare ≤ canvasShare;
            usableShare = canvasShare when occluders is empty or disjoint;
            shrinking an occluder never decreases usableShare

solveShell(viewport, prefs) -> { topBarH, railW, canvasRect, panelMaxW }
  requires: viewport width/height finite and > 0; prefs already migrated
  ensures:  topBarH ≤ 48 on desktop, ≤ 48 + safe-area on phone;
            railW ≤ 56 on desktop, 0 on phone (bottom bar instead);
            canvasRect inside viewport; canvasShare meets doc 120 §4 gates
            for the tested viewport classes, or the solver reports which
            gate cannot be met and why (tiny window) instead of lying;
            panelMaxW ≤ 45% of viewport width on desktop, ≤ 100% on phone;
            same inputs -> same outputs (pure, no Date/random/DOM reads)
```

Property tests: random rects (including zero-area, touching edges, nested,
off-screen, huge coordinates), random viewports 280–5120 wide, random prefs
(including corrupt shapes after migration). Invariants above must hold for
every generated case; failures shrink to a minimal rect set and the shrunk
case is committed to the regression corpus.

## 2. Panel state machine (stage 72)

State: `closed | open(panel, pinned) | openPair(pinnedPanel, panel)` plus
per-panel remembered width. Events: `toggle(panel)`, `open(panel)`,
`close`, `pin`, `unpin`, `canvasClick`, `escape`, `resize(panel, w)`,
`viewportResize`.

```
invariant: at most one pinned and at most one unpinned panel open;
           the canvas rect is identical in every state (panels overlay);
           focus is inside the open unpinned panel, or on its rail icon
           after close/escape, never lost to <body> by a panel transition
toggle(p)   ensures: open(p) -> closed; closed/other -> open(p, unpinned)
escape      ensures: closes the unpinned panel first; a second escape
                     closes the pinned panel; a third exits fullscreen;
                     escape with nothing open is a no-op (never navigates)
canvasClick ensures: closes unpinned panel; pinned panel survives
resize      requires: finite width; ensures: clamped to [240, panelMaxW],
                     remembered per panel, canvas rect unchanged
```

Property tests: random event sequences (length ≤ 200) from a seeded RNG;
after every event assert the invariants and that no sequence reaches a state
with two unpinned panels, a lost focus target, or a changed canvas rect.
Model-based: a tiny reference reducer in the test must agree with the real
reducer on every sequence.

## 3. Preferences migration v6 → v7 (stages 71, 80)

```
migratePrefs(raw)
  requires: nothing — raw may be null, corrupt JSON, wrong types, future
            version numbers, absurd sizes (drawerWidth: 1e9, negative, NaN)
  ensures:  always returns a valid v7 prefs object; never throws;
            valid v6 values are preserved where they still mean something
            (drawer width -> panel width clamped, fullscreen kept,
            language/theme/motion untouched);
            unknown fields are dropped, not carried;
            migrate(migrate(x)) = migrate(x)  (idempotent);
            a future-version prefs object degrades to defaults for unknown
            parts instead of crashing an older build
```

Property tests: fuzz raw JSON values (random nested structures, strings with
Persian/emoji/control chars, huge numbers); assert ensures + idempotence.

## 4. Text helpers (stage 75)

```
truncateForChip(text, maxChars)
  ensures: result length ≤ maxChars + 1 (ellipsis); never splits a grapheme
           cluster or a ZWNJ-joined Persian word in a way that changes
           meaning of the visible part; full text preserved for tooltip/
           aria-label by the caller (contract on the component)
wrapPolicy(kind)  kind ∈ prose | code | path | hash | url | chip
  ensures: prose -> overflow-wrap: break-word, never anywhere/break-all;
           code/path/hash/url -> anywhere allowed only with a documented
           min-inline-size floor; chip -> nowrap + ellipsis
```

Property tests: random Unicode strings (Persian, Arabic, Hebrew, CJK, emoji
ZWJ sequences, combining marks, bidi controls, 10k-char strings); assert no
crash, length bound, no lone surrogates in output, idempotence.

## 5. Tips engine (stage 73)

```
selectTips(context)  context = selection, error, tutorial step, canvas
                     emptiness, language, dismissed tip ids
  ensures: ≤ 3 tips; ≤ 3 actions total across shown tips;
           every tip has fa and en text (parity, no fallback to the other
           language silently); a dismissed tip does not reappear in the
           same context; an error tip outranks a tutorial tip outranks a
           discovery tip; no tip references a block/file that does not
           exist in the current project
```

Property tests: random contexts; assert the bounds and ranking; snapshot the
tip catalog for fa/en parity in CI.

## 6. Block search (stage 74)

```
searchBlocks(query, lang)
  requires: query any string (empty, Persian, mixed, 500 chars, regex chars)
  ensures: never throws; empty query returns the curated starter set, not
           the whole catalog dumped; results are real blocks only;
           synonym matches (fa/en) rank below exact name matches;
           same query + catalog version -> same order (deterministic);
           ≤ 50ms for the full catalog on the CI profile (budget test)
```

Property tests: random queries from catalog vocabulary + noise; assert
determinism, no duplicates, every result insertable.

## 7. Validator, codegen, round-trip (unchanged laws, re-proven in v7)

```
validateProject(project)
  ensures: diagnostics only, never throws on user-shaped input;
           every diagnostic has fa + en plain text and, where a safe
           automatic fix exists, a fix that when applied removes that
           diagnostic without introducing a new error (fix-it honesty)

codegen(project) / importPython(source)
  ensures: exported tree mirrors the block tree exactly (folders, files,
           names); generated Python parses under CPython;
           import -> blocks -> export preserves behaviour for the supported
           subset (conformance corpus); unsupported constructs become
           verbatim Raw Code blocks, never dropped or mangled;
           secrets never appear in generated files (only .env.example)
```

Property tests: generated random projects (names incl. Persian/emoji/long,
deep nesting, circular imports, duplicate names) — validator must not throw,
codegen output must parse or carry a diagnostic explaining why not, fixes
must be honest. Existing 500-program conformance corpus stays green.

## 8. Autosave journal (unchanged law, stress-tested in stage 80)

```
save(project) / recover()
  invariant: after any crash point, recover() returns either the last
             fully-written project or the one before it — never a torn mix;
             the journal is append-only with checksums; a corrupt tail is
             detected and truncated, not applied
  ensures:  save failure is visible to the user with retry/export actions
             (never silent); atomic rename semantics on every platform
```

Property/fault tests: kill-point simulation at every write step, truncated
files, bit-flipped journal entries, full-disk and locked-file fakes.

## 9. Motion budget (stage 77)

```
animate(spec)
  requires: spec names property set, duration, easing, reduced-motion
            fallback, low-power fallback
  ensures:  only transform/opacity animated for UI feedback;
            duration ≤ 300ms (celebrations ≤ 1.2s, documented per case);
            reduced-motion/Calm -> no spatial movement, state still visible;
            animation is interruptible and never delays input handling
```

Tests: catalog audit over every registered animation (the stage 62
30-interaction catalog grows; each entry declares its fallbacks), FPS
measurement in the browser audit, reduced-motion screenshot parity.

## 10. How property tests run here

- Seeded RNG, seed printed on failure; `Bun` test runner, no new heavy
  dependency unless it is tiny and justified in PROGRESS (a hand-rolled
  generator + shrinker for rects/sequences is acceptable and preferred on
  this small machine).
- Default run: ≥1,000 cases per property locally, ≥10,000 in CI where the
  property is cheap; time-boxed so CI stays sane.
- Every shrunk failure becomes a committed regression case with a comment
  naming the stage and bug. Deleting a regression case requires the same
  evidence as deleting a feature: proof it cannot recur.
- Contracts live next to code (`requires:` / `ensures:` comment blocks) and
  are summarised in PROGRESS per stage: which contracts added, which
  properties run, case counts, seeds.

# The vertical-letter bug: one letter per line

Symptom reported by the owner on v6: some texts render with one letter per
line, stacked vertically, instead of wrapping as words. This document
defines how stage 70 reproduces it, how stage 75 kills the whole class, and
how CI keeps it dead. Fixing the one screen where it was seen is not enough;
the class must become impossible or loudly detected.

## 1. Root-cause classes (hunt all of them)

**A. Squeezed flex/grid child + `overflow-wrap: anywhere`.**
A text element inside a flex row or grid track whose inline size collapses
toward zero (sibling takes the space, `min-inline-size: auto` fights,
missing `minmax(0, 1fr)`) will, with `overflow-wrap: anywhere`, break after
every character — the browser is doing exactly what it was told. The v6
stylesheet already carries `overflow-wrap: anywhere` on prose-like selectors
(`.workspace-title`, `.project-card h3`, diagnostic/test/comment bodies,
export notices) and `word-break: break-all` on paths/hashes. Any of those
inside a shrinkable container is a live suspect, especially in narrow
drawers, the workspace head with many actions, cards in tight grids, and
phone widths.

**B. `word-break: break-all` leaking onto prose.**
Legitimate only for hashes, paths, URLs, code. If a utility class or a
copied rule puts it on a sentence, narrow containers stack letters.

**C. Starved sibling.**
Fixed-width or `flex: none` siblings (badges, buttons, icons, counts) plus a
text sibling without `min-inline-size: 0` and without truncation: the text
gets the leftover few pixels. Classic in list rows, tree nodes, toasts,
chips, table-like grids (`grid-template-columns: repeat(3, 1fr)` without
`minmax(0, …)`).

**D. Bidi pathologies.**
Mixed Persian/English/number strings without isolation (`dir="auto"`,
`unicode-bidi: isolate/plaintext`) can produce absurd line breaking,
especially with parentheses, file names, and version strings inside RTL
sentences. Persian text must also never get `letter-spacing` (it breaks
letter joining and looks broken even when it does not stack).

**E. Blockly SVG text measured with the wrong font.**
Block labels measured before Vazirmatn/system font settles, or after a
language switch without re-measurement, can produce blocks whose label area
is a few pixels wide. Font load and language/direction switch must trigger
Blockly re-layout; a test switches fa↔en with blocks on canvas and asserts
label widths stay sane.

**F. Transform/writing-mode leftovers and zoom.**
Any `writing-mode: vertical-*`, rotated labels, or `scale` hacks near text;
and layouts that only break at 150%/200% system zoom or large accessibility
font sizes, where CSS pixels shrink and class A/C triggers.

## 2. Reproduction matrix (stage 70)

Build fixtures and drive the real UI headless; record which cells reproduce:

- Screens: home (project cards, long names), workspace head (long project
  name fa/en/mixed), files drawer narrow (240px), code drawer, console,
  problems panel, settings cards, templates, quests, marketplace, export
  dialog, toasts, guided card, tips (once stage 73 lands).
- Viewports: 1920×1080, 1366×768, 1024×640, 800×600, 390×844, 320×568;
  zoom 100/150/200% (emulated via viewport + device scale / font size).
- Languages/directions: fa RTL, en LTR; long unbroken strings (60-char
  identifier, URL, path), Persian long sentence, mixed "پروژهٔ main.py نسخهٔ
  7.0.0", emoji names, ZWNJ-heavy text.
- States: drawer at minimum width, panel resizing, many badges visible,
  error with long message, offline banner, save-failed banner.

Stage 70 output: a table in PROGRESS.md — screen × viewport × language →
reproduced? screenshot path. Even cells that do not reproduce today stay in
the detector's route list; the class fix must keep them clean.

## 3. The detector (stage 75, runs in CI forever)

A headless script (`scripts/audit-text-layout.ts`) loads each audited route/
state in EN and FA, then inspects every visible text-bearing element:

```
flag(element) if all of:
  - trimmed text length ≥ 4 characters, contains a space or is a known
    prose element (headings, paragraphs, buttons, labels, list rows)
  - rendered width < 2.2 × computed font-size   (about one–two characters)
  - rendered height > 3 × computed line-height  (many stacked lines)
  - element is not in the explicit allowlist (vertical rail labels if any,
    code/hash/path elements with documented min widths, sr-only text)
```

Stronger check where feasible: use `Range.getClientRects()` per word; flag
when a word's rects show ≥4 lines for a single word in a prose element.
Report: selector, text excerpt (≤40 chars), rect, font-size, line-height,
viewport, language, screenshot path. Exit non-zero on any flag.

Also assert in the same run: no horizontal scrollbar, no element with
`letter-spacing` ≠ normal containing Persian text, no prose element with
computed `overflow-wrap: anywhere` or `word-break: break-all` (allowlist:
code/path/hash/url selectors, enumerated in the script).

Screenshot checks: the audited states are captured EN/FA light (dark for
workspace + home) at desktop and phone sizes and uploaded as CI artifacts;
the script's geometry verdict is the gate, screenshots are the human proof.
Do not commit binary screenshots via MCP if the repo rules forbid it —
artifacts + paths in PROGRESS, as in v6.

## 4. Fix policy (stage 75 applies it everywhere)

1. Prose: `overflow-wrap: break-word`; never `anywhere`, never `break-all`.
2. Code/path/hash/URL: `overflow-wrap: anywhere` allowed only with a
   `min-inline-size` floor (≥12ch or a documented px floor) so it wraps as
   chunks, never as single letters in a sliver.
3. Every flex/grid text child: `min-inline-size: 0`; every grid track that
   holds text: `minmax(0, 1fr)`; rows with fixed siblings give the text a
   floor or truncation, decided per component and commented.
4. Titles/names in bars and cards: single line, ellipsis, full text in
   `title` + `aria-label`. Sentences in panels: wrap as words, minimum
   readable measure; if the panel is too narrow for the sentence, the panel
   min width rises — text does not stack.
5. Bidi: `dir="auto"` on user-named things (project/file/block names),
   `unicode-bidi: isolate` on inline LTR runs inside RTL sentences (file
   names, versions, handles like @mozrd), code always `dir="ltr"`.
6. Persian: `letter-spacing: normal` enforced by audit; font stack loads
   before Blockly measures, and `document.fonts.ready` + language switch
   trigger Blockly resize/re-layout.
7. Chips/badges: `white-space: nowrap` + max-width + ellipsis; a badge may
   truncate, never stack.

## 5. Regression gates

- Detector (§3) green in CI on every push, EN+FA, desktop+phone viewports.
- Unit tests for text helpers (doc 121 §4) with Unicode property cases.
- A deliberately-broken fixture page (squeezed `anywhere` prose) proves the
  detector actually flags stacking — a detector that cannot fail is banned.
- BUGLOG entry: root cause(s) found, class fix, detector, evidence links.
- Stage 75 is not done until the stage 70 reproduction table is re-run and
  every previously-reproducing cell is clean, with screenshots.

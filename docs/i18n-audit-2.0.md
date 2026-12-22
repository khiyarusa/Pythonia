# i18n & Accessibility Audit — Stage 27 (2.0 track)

Automated audit command: `bun run audit:i18n` (also covered by
`packages/core/tests/a11y-i18n.test.ts` and `apps/desktop/tests/i18n.test.ts`).

## Parity results (local, Dec 2026)

- UI dictionary keys: **EN 702 / FA 702** — identical key sets, no empty
  strings, placeholder tokens (`{name}`, `{count}`, …) match on every key.
- Long-form content: **8 lessons** (each slide EN/FA + Persian script),
  **7 quests** (all tasks bilingual), **14 friendly runtime errors**
  (title/detail/hint EN+FA), **14 validator diagnostics** (title/detail EN+FA).
- Spanish: **342 override keys** covering main surfaces; long-tail falls back
  to English (documented honest gap, unchanged from Stage 18).
- Intentional Latin-only FA tokens are allow-listed by the audit: `meta.lang`,
  `meta.dir`, `meta.name`, `Ctrl+Enter`, `PostgreSQL`, `SQL`, rating stars,
  `>>>` REPL prompt and `shell.langSwitch` ("English" switcher label).

## Accessibility features verified in a real browser (EN/FA)

| Feature | Test / evidence |
| --- | --- |
| Screen-reader block narration | `narrateStatement`/`narrateExpression`/`narrateNodeById` (EN/FA); BlockEditor live region `role=status aria-live=polite data-testid=sr-block-narration`; selecting a block announces Print / چاپ. |
| Keyboard-only building | Tree canvas arrows/Home/End/Right/Left, F2 rename, Delete removes; `Ctrl+Alt+F` file, `+D` folder, `+P` package; `aria-keyshortcuts`; browser flow adds a file and opens/closes rename using only keys. |
| Colorblind-safe palettes | `standard`, `deuteranopia` (Okabe-Ito-inspired), `tritanopia`; all 24 family/ink pairs pass WCAG AA ≥ 4.5:1 (`auditPalettes()`); Blockly theme receives palette colours; Settings updates CSS tokens and persists. |
| Dyslexia font option | `data-dyslexia="1"` switches to Atkinson Hyperlegible/OpenDyslexic/Verdana/Lexend stack with extra letter/word spacing and line-height; persisted. |
| RTL mirroring proof | Measured layout: EN side panel x=100 < editor x=357.6; FA side panel x=1098.4 > editor x=555.3; live Python code stays `dir=ltr` in both; FA counters use Persian digits. |
| Locale numbers/dates | `locale.ts` wraps `Intl.NumberFormat`/`DateTimeFormat`/`RelativeTimeFormat`/`ListFormat` for en-US/fa-IR/es-ES; Persian/Arabic digit parsing; Home dates and workspace counts localized. |

## Honest gaps

- Narration covers IR statements/expressions (every Stmt/Expr kind) with plain
  descriptions; Raw Code is read as clipped code text, and Blockly's built-in
  SVG tree navigation is unchanged beyond narration/selection.
- Dyslexia font uses local/system fallbacks because no font files are bundled
  (no extra download); appearance depends on installed fonts.
- Keyboard shortcuts for adding blocks open the existing dialogs; connecting
  sockets still relies on Blockly's built-in keyboard controls and mouse/touch.
- Spanish long-form learning content and new Stage 26-29 sections fall back to
  English (ES partial dictionary remains 342 keys).

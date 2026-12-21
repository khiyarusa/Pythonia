# Live Preview & Runner

Side-by-side live code with syntax highlighting and block<->code hover mapping; run button executes in a sandboxed venv with console, input support, stop button, timeouts, and friendly tracebacks mapped back to blocks.

## Requirements
- Beginner path and expert path both work; pretty-but-shallow and
  powerful-but-confusing both fail.
- English and Persian (RTL) text, screenshots, and friendly errors.
- Autosave, undo/redo, crash recovery; the user never loses work.
- Invalid or conflicting choices are prevented by typed sockets and
  validators, with plain-language explanations and one-click fixes.
- Edge cases: huge projects, Unicode/Persian names (valid Python identifiers
  only, guided), mixed RTL/LTR text, offline use, interrupted operations,
  corrupted files, duplicate names, circular imports (detected and explained).
- Acceptance evidence: tests, Windows 10/11 walkthrough, EN/FA screenshots,
  benchmark numbers where relevant.

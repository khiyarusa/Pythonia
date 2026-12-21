# Names, Imports & Refactoring

Identifier validation per Python rules (Unicode identifiers allowed, guided), reserved words, shadowing warnings, rename refactoring across files/imports, circular import detection with visual explanation and fix suggestions, relative vs absolute imports, __all__ management.

## Deep requirements
- Beginner path and expert path both work; pretty-but-shallow and
  powerful-but-confusing both fail.
- English and Persian (RTL) text, screenshots, friendly errors.
- Edge cases: huge projects, Unicode/Persian identifiers, mixed RTL/LTR,
  offline use, interrupted operations, corrupted files, duplicate names,
  circular imports, version skew between packs and core.
- Every behavior ships with tests; every bug fix ships with a regression test.
- Acceptance evidence: tests, Windows 10/11 walkthrough, EN/FA screenshots,
  benchmark numbers where relevant.

# Type Blocks

Optional gradual typing: type sockets on variables/parameters/returns, inference hints, mypy-compatible annotations in export, runtime guards optional. Beginners see friendly type names (Number, Text, List of Text); experts see exact annotations.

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

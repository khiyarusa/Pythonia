# Python Semantics Map

Exact mapping from every block to Python semantics: scoping (LEGB), mutability, truthiness, iteration protocol, exceptions, context managers, generators, async/await, decorators, descriptors, metaclasses (advanced pack). Each semantic has a beginner explanation, a block, generated code, and a conformance test. Nothing is approximated silently.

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

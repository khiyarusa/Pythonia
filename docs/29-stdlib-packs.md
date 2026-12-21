# Standard Library Packs

Curated block packs for stdlib: os/pathlib, json, csv, datetime, random, math, re (visual regex builder), sqlite3, http client, subprocess (guarded), threading/asyncio, logging, argparse (visual CLI builder), unittest/pytest. Each pack: EN/FA docs, examples, safety notes.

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

# Library Ecosystem Architecture

How libraries are supported: curated block packs per library with version pins, visual package manager over pip with lockfiles, per-project venv isolation, offline wheel cache, compatibility matrix (library version x Python version x OS), security advisories surfaced in plain language, one-click update with rollback, custom library block authoring via Plugin SDK, Raw Code escape hatch always available.

## Deep requirements
- Works identically on Windows, macOS and Linux; CI evidence per OS.
- Beginner never installs or configures anything by hand.
- English and Persian (RTL), screenshots, friendly errors, one-click fixes.
- Edge cases: no internet, partial downloads, antivirus interference,
  low disk, old OS versions, ARM vs x64, proxy environments.
- Tests per platform; performance budgets kept; reduced-motion respected.

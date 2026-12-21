# Auto-Install Prerequisites

First launch checks everything and fixes it itself: Python runtime (bundled embeddable Python as fallback so the app works with zero installs), pip, venv, WebView2 on Windows, git (optional), fonts. Missing pieces are downloaded/installed with a cute progress creature, checksum-verified, resumable, offline-aware, and never require admin rights unless unavoidable (then explain in plain EN/FA). The user never sees a terminal or an error code.

## Deep requirements
- Works identically on Windows, macOS and Linux; CI evidence per OS.
- Beginner never installs or configures anything by hand.
- English and Persian (RTL), screenshots, friendly errors, one-click fixes.
- Edge cases: no internet, partial downloads, antivirus interference,
  low disk, old OS versions, ARM vs x64, proxy environments.
- Tests per platform; performance budgets kept; reduced-motion respected.

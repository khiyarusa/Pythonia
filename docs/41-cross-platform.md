# Cross-Platform Everywhere

Pythonia runs on Windows 10/11, macOS (Intel+Apple Silicon) and Linux (AppImage/deb/rpm). One codebase, platform adapters for paths, keychain, notifications, file dialogs, Python discovery. CI builds and smoke-tests all three OSes every stage; no feature is Windows-only unless the OS truly lacks it, and then it degrades gracefully with a friendly explanation.

## Deep requirements
- Works identically on Windows, macOS and Linux; CI evidence per OS.
- Beginner never installs or configures anything by hand.
- English and Persian (RTL), screenshots, friendly errors, one-click fixes.
- Edge cases: no internet, partial downloads, antivirus interference,
  low disk, old OS versions, ARM vs x64, proxy environments.
- Tests per platform; performance budgets kept; reduced-motion respected.

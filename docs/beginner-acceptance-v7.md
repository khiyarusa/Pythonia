# Pythonia v7 — Beginner Acceptance (Stage 78)

Automated evidence: `scripts/shots-stage78.ts` (`audit:v7-clarity`) and
`scripts/shots-stage73.ts` (tips golden path) in CI; human checklist below.

## Measured first success (new shell, fresh storage)

| Language | Viewport | Clicks | Result | Guide | Tip overlap |
|---|---|---|---|---|---|
| EN | 1366×768 | **7** | `exited`, `Hello, world!` | skippable, 2 blocks remain | none |
| EN | 390×844 | **7** | `exited`, `Hello, world!` | skippable | none |
| FA | 1366×768 | **7** | `exited`, `Hello, world!` | skippable | none |
| FA | 390×844 | **7** | `exited`, `Hello, world!` | skippable | none |

Flow: Home (3 choices + empty-state text) → New project → Blank starter →
Create → Open workspace → Tips rail (1 tip, 1 action, no auto-open) → Add
first block → Run → output `Hello, world!` in the console. Budget ≤8 clicks.

## Clutter before → after (visible interactive controls)

| Screen | Desktop EN/FA | Phone EN/FA |
|---|---|---|
| home | 14 → 12 | 12 → 10 |
| templates | 35 → 26 | 17 |
| learn | 18 → 13 / 8 | 6 |
| gallery | 52 / 58 → 37 | 21 |
| settings | 17 → 15 | 13 |
| workspace | 37 → 34 | 22 → 22 |

Primary actions ≤1 per screen, 0 unlabeled controls, no horizontal overflow.

## Human checklist (owner sign-off item)

- [ ] Open Home in EN and FA: three big choices; More holds the rest.
- [ ] Create a blank project; add a block via Tips; press Run; see output.
- [ ] Skip the guide on a second project; canvas stays usable.
- [ ] Open Files/Code/Problems from the right rail; canvas does not jump.
- [ ] On a phone, use the bottom rail pill and slide-up sheets.
- [ ] Read error text and press Fix it; issue disappears.
- [ ] Check About shows the creator corner only there.

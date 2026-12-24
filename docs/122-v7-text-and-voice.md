# v7 text and voice: write like a person

The owner reads the app's words and can tell when a model wrote them. v7
removes that smell everywhere. This document is the standard; stage 76 does
the rewrite and wires the audit into CI.

## 1. The voice

- Say what the thing does. Say the limit. Stop.
- Short sentences. Concrete nouns. Verbs a person would say out loud.
- Persian first where the audience is Persian: natural, friendly, correct
  ZWNJ, no translated-from-English stiffness. English equally plain.
- No selling. The user already opened the app; do not pitch them inside it.
- No fake warmth ("with love", «با عشق»), no fake power ("powerful",
  «قدرتمند»), no fake ease ("effortlessly", «به‌راحتی و بدون دردسر»).
- Honest limits in the same breath as the feature: if Android cannot run
  Python, the sentence near Export says so; if a download needs internet,
  the button's hint says so. Never imply offline/platform support that the
  build does not have.
- Numbers only when measured. "Fast" is banned unless a number follows.

## 2. Banned phrases (CI audit list; extend, never shrink without reason)

English (case-insensitive, whole-phrase): "made with care", "made with
love", "works offline on", "completely offline", "fully offline", "seamless",
"seamlessly", "effortless", "effortlessly", "powerful", "supercharge",
"unlock", "revolutionary", "world-class", "cutting-edge", "state-of-the-art",
"empower", "delve", "robust", "comprehensive solution", "in today's world",
"whether you're a beginner or", "take your … to the next level", "game-changer",
"blazing fast", "lightning fast", "simply" (as filler before a verb),
"just" (as filler minimising a step that is not trivial), "leverage",
"utilize" (use "use"), "in order to" (use "to"), exclamation marks in
settings/about/footer text (celebrations may keep one).

Persian: «با عشق ساخته شده», «کاملاً آفلاین», «بدون نیاز به اینترنت» (when
used as a boast rather than a factual requirement note), «قدرتمند»,
«حرفه‌ای‌ترین», «بی‌نظیر», «تجربه‌ای متفاوت», «به‌راحتی و بدون دردسر»,
«در دنیای امروز», «چه مبتدی باشید چه حرفه‌ای», «سطح بعدی», «انقلابی»,
«فوق‌العاده», «به‌سادگی هرچه تمام‌تر», «بهره‌گیری» (use «استفاده»),
«می‌باشد» in UI text (use «است»), «لطفاً توجه داشته باشید».

The audit (`scripts/audit-voice.ts`, stage 76) scans: `apps/desktop/src/i18n/*`,
`README.md`, `README.fa.md`, template/quest/catalog text in
`packages/core/src`, and new release-notes files. Historical release notes
for ≤6.0.0 and BUGLOG/PROGRESS history are exempt by explicit allowlist in
the script; the allowlist may only shrink. A banned phrase inside a quoted
example in this document or in test fixtures for the audit itself is exempt
by path, listed in the script.

## 3. Rewrite table (examples of the standard; stage 76 rewrites all)

| Before (delete this style) | After EN | After FA |
|---|---|---|
| "Made with care. Works offline on Windows, macOS, Linux and Android (editor + export)." | *(footer removed; creator corner in About)* | *(حذف شد؛ گوشهٔ سازنده در «درباره»)* |
| "Build real Python projects without knowing how to program." | "Make Python programs by putting blocks together. You do not need to know Python first." | «با کنار هم گذاشتن بلوک‌ها برنامهٔ پایتون بساز. لازم نیست از قبل پایتون بلد باشی.» |
| "Export and you get precisely the project you built — ready to run." | "Export gives you the same folders and files you built. Run them with Python on a computer." | «خروجی دقیقاً همان پوشه‌ها و فایل‌هایی است که ساختی. روی کامپیوتر با پایتون اجراشان کن.» |
| "Your blocks and live code still work here." (vague comfort) | "You can keep editing blocks and see the code. Running needs the desktop app or Python on a computer." | «می‌توانی بلوک‌ها را ویرایش کنی و کد را ببینی. برای اجرا، اپ دسکتاپ یا پایتون روی کامپیوتر لازم است.» |
| "This phone app never pretends to run Python." | "This app does not run Python on the phone. Export the project and run it on a computer." | «این اپ روی گوشی پایتون اجرا نمی‌کند. پروژه را خروجی بگیر و روی کامپیوتر اجرا کن.» |
| "Don't worry — your projects are saved on this device." | "Your projects are saved on this device. Reload Pythonia to continue." | «پروژه‌هایت روی همین دستگاه ذخیره شده‌اند. پایتونیا را دوباره بارگذاری کن و ادامه بده.» |

Rules visible in the table: no em-dash sales rhythm, no "precisely/exactly"
boasting, limits stated plainly, second person, present tense.

## 4. Where text lives (stage 76 inventory must cover all)

1. i18n dictionaries fa/en (and es where it exists — at minimum the footer/
   about strings; long-form es fallback stays documented, not hidden).
2. README.md + README.fa.md (headline, highlights, install, limitations).
3. Release notes 7.0.0 fa/en + the template future notes copy from.
4. Template names/descriptions/tours, quest text, glossary, error catalog,
   friendly-error titles/details/hints, prerequisites and export wizard.
5. About/Settings text, empty states, tooltips, onboarding/guide cards.
6. Docs that ship to users (android guide fa, windows install) — developer
   docs keep precision but lose the same marketing adjectives.

Every rewritten string keeps fa/en parity (audit:i18n green) and plain-
language audit green. Meaning must not change silently: if a rewrite changes
what a button promises, that is a behaviour change and belongs in CHANGELOG.

## 5. Creator corner (exact specification)

- Place: Settings → About, bottom corner of the About card. Optionally the
  same single line in the home footer. Nowhere else: no splash, no banner,
  no first-run dialog, no watermark on exports or certificates.
- Text FA: «ساختهٔ امین · تلگرام: ‎@mozrd» — the handle is LTR-isolated so
  it renders correctly inside RTL text.
- Text EN: "Made by Amin · Telegram: @mozrd".
- Link: `https://t.me/mozrd`, opens externally, `rel="noopener"`, visible
  focus ring, tooltip not required.
- Style: small (≤13px), muted colour, no card, no border, no icon larger
  than the text. It should look like a signature in a corner, because it is.
- Test: a UI test asserts the exact strings and href exist in About in both
  languages, and that no other screen contains the handle (grep gate in CI
  over i18n + components, allowlist: about/footer keys only).

## 6. Persian writing notes

- «بلوک» not «بلاک» in user text (consistency with existing UI); check the
  whole dictionary and pick one, document the choice.
- ZWNJ in «می‌شود», «نمی‌کند», «خانهٔ» etc.; audit script checks common
  missing-ZWNJ patterns.
- Numbers in Persian UI: Persian digits where v6 already does; file sizes,
  versions, and code stay Latin digits. Be consistent per surface.
- Avoid Arabic-script characters that Persian does not use (ة، ي، ك) in fa
  strings; audit checks.
- Sentence case, no ALL-CAPS Persian (impossible) and no Latin caps shouting
  in EN labels.

## 7. Acceptance for stage 76

- Banned-phrase audit green in CI; inventory file lists every surface
  checked with counts of strings changed.
- Before/after examples (≥15 pairs fa+en) recorded in PROGRESS.md.
- Creator corner present exactly as §5, with tests.
- A human read-through pass: read the fa dictionary top to bottom and the
  en dictionary top to bottom; fix anything that sounds translated or sold.
  Record that this pass happened and what it changed.

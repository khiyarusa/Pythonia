# Beginner Acceptance — Pythonia 5.0.0

Goal from the v5 plan: a zero-knowledge beginner, unaided, on **phone and
desktop**, builds the first project and gets output in **under 5 minutes**.
This document records automated evidence + an honest human checklist. The
automated scenario proves flow/step-count/no-stuck-states, **not** human
typing speed; the human checklist is the owner/teacher sign-off.

## What changed for beginners in 5.0 (stages 53 + 56)

- **Home is one calm screen with at most 3 big choices**: New project,
  Continue previous (when a project exists, otherwise Open project), Learn.
  Import/templates/gallery/project list live behind one "More options"
  disclosure (closed by default). Mascot + one-line hint, no feature wall.
- **Live 4-step first project guide** starts automatically on the first
  project and is skippable/resumable: 1) build/confirm a block, 2) run it
  (desktop) or see the honest "Run on your computer" guide (Android), 3)
  change the printed message, 4) finish with a celebration.
- **Phone**: bottom nav (Home / Build / Learn / More), full-screen canvas,
  bottom sheets, ≥44px targets, safe areas, Persian RTL.
- **Plain language**: `bun run audit:plain` checks 1,007 EN strings against
  the banned-jargon list (0 unglossed findings), 15 glossary terms have EN/FA
  one-line explanations; `audit:i18n` verifies EN/FA parity, placeholders and
  Persian long-form content.

## Automated zero-knowledge scenario (CI + local)

Script: `scripts/shots-stage56.ts` (runs in CI `browser-flows` job).

| Check | Desktop 1280×820 | Android-phone 390×844 |
|---|---|---|
| Home choices ≤3 big cards + "More options" closed | ✓ | ✓ |
| Persian home RTL + Persian title (FA run) | ✓ | ✓ |
| New project wizard → success → workspace | ✓ | ✓ |
| Guided path starts at step 1/4 | ✓ | ✓ |
| Add/confirm block step | ✓ | ✓ |
| Run step | **real Python run exits 0 with output** | **honest "Run on your computer" guide opens, no Run button** |
| Change message → live code shows new message | ✓ | ✓ |
| Finish step → completion card + confetti | ✓ | ✓ |
| Export dialog shows changed code + `main.py` | ✓ | ✓ |
| Page errors | 0 | 0 |
| Automated wall time | ~4.7 s | ~3.1 s |

Run locally: `CHROME_BIN=... bun run scripts/shots-stage56.ts`.
Screenshots captured by the script:
`docs/screenshots/stage56-beginner-desktop-{en,fa}.png`,
`docs/screenshots/stage56-beginner-phone-{en,fa}.png` (uploaded as CI
artifact `pythonia-browser-screenshots`).

Real Android emulator (stage 52 smoke, `pythonia-android-smoke` artifact):
APK installed and launched; "Android Demo" created through the wizard; live
Python code (`print("Hello, world!")`) seen in the code drawer; Export dialog
preview verified with `main.py`; Persian RTL verified; reload kept the
project; zero crashes in logcat.

## Human checklist (zero-knowledge, ≤5 minutes) — EN

1. Open Pythonia (desktop app/web or Android app). Do you see at most three
   big choices and nothing else competing? Start a timer.
2. Press **New project**, type any name, keep **Hello World**, press
   **Create project**, then **Open workspace**.
3. In the guide card step 1, press its button (Continue / Add my block).
4. Step 2: on desktop press **Run** and look at the console; on Android read
   the "Run it on your computer" card and press **Export my project** to see
   the generated code/files.
5. Step 3: type a new message (e.g. "My first app!") and press apply; look at
   **Code** — the printed message changed.
6. Step 4: press the finishing button; carry on. Stop the timer: plan target
   is **under 5 minutes without asking for help**.
7. Anything confusing, any jargon without a one-line explanation, any
   "stuck" screen = report it as a UI bug (that is a failed stage).

## چک‌لیست انسانی (فارسی، بدون دانش برنامه‌نویسی — زیر ۵ دقیقه)

۱. پایتونیا را باز کن (دسکتاپ یا گوشی). باید حداکثر سه انتخاب بزرگ ببینی و
   چیز شلوغ دیگری مزاحم نباشد. زمان‌سنج را روشن کن.
۲. «پروژه جدید» را بزن، یک اسم دلخواه بنویس، «سلام دنیا» را نگه دار،
   «ساختن پروژه» و بعد «باز کردن کارگاه» را بزن.
۳. در کارت راهنما قدم ۱، دکمه‌اش را بزن (ادامه / افزودن بلوک).
۴. قدم ۲: روی دسکتاپ «اجرا» را بزن و خروجی کنسول را ببین؛ روی گوشی کارت
   «روی کامپیوتر اجرا کن» را بخوان و «خروجی گرفتن از پروژه» را بزن تا کد و
   فایل‌های واقعی را ببینی.
۵. قدم ۳: یک پیام تازه بنویس (مثلاً «سلام دنیا») و تأیید کن؛ در بخش «کد»
   پیام چاپ‌شده عوض شده است.
۶. قدم ۴: دکمهٔ پایان را بزن و زمان را متوقف کن: هدف **زیر ۵ دقیقه بدون
   کمک گرفتن** است.
۷. هر چیزی که گیج‌کننده بود، هر اصطلاح بدون توضیح یک‌خطی، یا هر صفحه‌ای که
   گیر کردی = باگ رابط کاربری (یعنی آن مرحله رد شده است).

# پایتونیا ۶.۰.۰ — مرتب‌تر، سبک‌تر، زنده‌تر، قوی‌تر

## قبل ← بعد (اندازه‌گیری‌شده، ۵.۰.۰ ← ۶.۰.۰)

| Area | v5.0.0 | v6.0.0 |
|---|---|---|
| Editor canvas share (1280×820 / 1440×900) | 76.3% / 78.5% | **77.8% / 79.8%** |
| Home primary choices | 3 | 3 |
| Templates primary buttons (list) | 6 | **0** (1 in detail modal) |
| Gallery primary buttons | 4–7 | **1** |
| Editor toolbar visible items | 8 | **7** |
| Jargon hits in beginner screens | 3 screens | **0** |
| Mobile touch targets < 44px (home/editor) | 1 / 6 | **0 / 0** |
| Entry JS gzip | 103.0 KiB | **88.6 KiB (−14%)**; budget v5 −10% enforced |
| Animation coverage (30-interaction catalog) | ~8 full / 19 partial / 5 missing | **30/30 covered or documented** |
| Beginner golden path (EN / FA) | not measured in CI | **8 clicks, ~2 s automated** (budget ≤15 clicks / 3 min) |
| Dark-mode + RTL motion verification | partial | tested EN/FA light/dark/phone in CI |

## چه چیز تازه است
- Design system v3: spacing/motion/clay tokens, comfortable or compact layout
  density, one primary action per view, real hidden closed `More` panels, 44px
  touch targets, RTL Persian line-height.
- Living motion everywhere: unified motion engine, spring buttons/FAB, sliding
  RTL-aware tabs, toast with Undo and countdown, skeleton loading, modal/sheet/
  menu/drawer/card/page transitions, reject-connection shake + plain hint,
  short dismissible celebration. Calm/reduced-motion always wins.
- Beginner in 3 minutes: live guide tied to real project state, 5 bilingual
  three-minute paths with real automatic checks, common mistakes, challenges,
  small badges, resume last lesson, expanded plain-language audit.
- Canvas power: bilingual synonym block search («چاپ کن» → print), Ctrl/Cmd+D
  duplicate, tidy blocks, searchable shortcut guide (`?`), socket highlights,
  beginner toolbox ≤8 categories while all advanced blocks stay one click away.
- Templates/libraries: every template compiled and dependency-free templates
  executed under real CPython in CI; one-click library packs, rollback, lockfile
  and offline cache retained; round-trip import keeps unsupported code as Raw Code.
- Weak systems: automatic low-power mode from measured FPS/hardware, on-demand
  Persian dictionary, 5,000-block/100-file stress test, hard JS budgets.
- Hardening: 200-case corrupt-project fuzz, save-failure recovery, secret scan.

## محدودیت‌های صادقانه
- Android does **not** run Python on device (Option A, clearly stated in-app);
  it edits blocks, shows code and exports/shares. Run projects on a computer.
- Packaged desktop still needs the small local helper to execute Python; blocks,
  live code, validation, export and native save work inside the app.
- Published Android artifacts are debug-signed unless the owner adds release
  keystore secrets; store signing, real-device walkthrough and Play Console
  upload are owner items.
- CSS gzip grew +2.7 KB for motion primitives (documented cap 23,500 B).
- Pixel-diff visual baselines and Spanish long-form content remain v7 items.

## خلاصهٔ فارسی

پایتونیا ۶.۰.۰ مرتب‌تر، سبک‌تر، زنده‌تر و قوی‌تر است: کانواس ۷۷٫۸٪ در
۱۲۸۰×۸۲۰ و ۷۹٫۸٪ در ۱۴۴۰×۹۰۰، خانه ۳ انتخاب، نوار ابزار ۷ آیتم، بدون
ژارگون در صفحه‌های مبتدی، هدف لمسی ۴۴ پیکسل، بستهٔ جاوااسکریپت ۸۸٫۶
کیلوبایت gzip (۱۴٪ سبک‌تر)، ۳۰ از ۳۰ تعامل دارای انیمیشن با حالت آرام،
مسیر مبتدی ۸ کلیک در حدود ۲ ثانیه خودکار در CI، ۵ مسیر سه‌دقیقه‌ای
دوزبانه، جست‌وجوی بلاک فارسی/انگلیسی با مترادف، و تست اجرای واقعی قالب‌ها
با پایتون. محدودیت‌های صادقانه: اندروید پایتون را روی گوشی اجرا نمی‌کند
(Option A)، امضای فروشگاه نیازمند Secrets مالک است، و رگرسیون تصویری
پیکسلی و محتوای بلند اسپانیایی برای v7 باقی می‌مانند.

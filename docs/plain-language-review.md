# Plain-language string review (Stage 34)

Every UI string in EN and FA was reviewed against the banned-jargon list:
`venv`, `virtual environment`, `traceback`, `module`, `dependency`,
`runtime`, `repository`, `stdout`, `stderr`, `interpreter`, `executable`,
`compiler`, `environment` (plus Persian equivalents ماژول، وابستگی، محیط اجرا،
محیط پایتون، ردپا). The gate is `bun run scripts/audit-plain-language.ts`.

## Scary concept renames
| Before | After (EN) | After (FA) |
|---|---|---|
| Packages & environment | Extra packages | بسته‌های افزودنی |
| Project environment | Project's own Python folder | پوشه پایتون خود پروژه |
| Prepare environment | Set up the Python folder | ساختن پوشه پایتون |
| Curated catalog | Safe package list | فهرست امن بسته‌ها |
| Update manifest URL | Release info link | پیوند اطلاعات انتشار |
| SHA-256 checksum | File fingerprint (SHA-256) | اثر انگشت فایل (SHA-256) |
| Manifest signature verified | Update info signature verified | امضای اطلاعات به‌روزرسانی تأیید شد |
| Visual debugger | Watch your program step by step | برنامه‌ات را قدم‌به‌قدم ببین |
| Beginner profiler | See what takes the most time | ببین کدام بخش بیشترین وقت را می‌گیرد |
| REPL block playground | Quick Python playground | زمین بازی سریع پایتون |
| Tests & pytest export | Tests for your project | آزمون‌های پروژه‌ات |
| Runner service not reachable | The local Python helper isn't answering | کمک‌کننده محلی پایتون جواب نمی‌دهد |
| Python interpreter | Python engine / هسته پایتون | هسته پایتون |
| A module couldn't be found | A helper file or package is missing | یک فایل کمکی یا بسته پیدا نشد |
| …as a runnable module | …as a runnable Python file | …به‌صورت یک فایل پایتون واقعی |

## Glossary tooltips (`apps/desktop/src/glossary.ts`, `GlossaryTip.tsx`)
In-place plain explanations EN/FA for: environment, package, release info
(manifest), file fingerprint (checksum), signature, Raw Code block, module,
import, details for experts (traceback), runtime, step-through view, timing
view, JSON, API, database.

Tooltips are wired where the terms still appear:
- Block editor header → Raw Code block
- Packages dialog → environment, package, safe package list
- Settings → Updates (signature), release info link, file fingerprint
- Run console error frames → details for experts
- Data designer → database

## Audit result
`bun run scripts/audit-plain-language.ts` passes with zero unglossed banned
jargon in the EN/FA dictionaries, lesson/quest/friendly-error/diagnostic copy,
and glossary entries. `bun run audit:i18n` keeps EN/FA key + placeholder parity.

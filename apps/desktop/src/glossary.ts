// Plain-language glossary (EN/FA): every scary word gets an in-place
// explanation a total beginner can understand.
export type GlossaryLang = "en" | "fa";
export interface GlossaryEntry {
  term: string;
  plain: string;
}
export const GLOSSARY = {
  environment: {
    term: { en: "environment", fa: "محیط" },
    plain: {
      en: "The project's own private folder of Python tools. Each project keeps a separate one so projects never break each other.",
      fa: "پوشه خصوصی خود پروژه برای ابزارهای پایتون. هر پروژه پوشه جداگانه دارد تا پروژه‌ها خرابکار هم نشوند.",
    },
  },
  package: {
    term: { en: "package", fa: "بسته" },
    plain: {
      en: "An add-on written by other people that gives Python new abilities, like fetching web pages. It runs on your computer, so only add ones you trust.",
      fa: "افزونه‌ای که دیگران نوشته‌اند و به پایتون توانایی تازه می‌دهد، مثل گرفتن صفحه وب. روی رایانه تو اجرا می‌شود، پس فقط بسته‌های مورد اعتمادت را اضافه کن.",
    },
  },
  manifest: {
    term: { en: "release info link", fa: "پیوند اطلاعات انتشار" },
    plain: {
      en: "A small text file that tells Pythonia the newest version number and where to download it.",
      fa: "یک فایل متنی کوچک که شماره نسخه تازه و جای دانلود آن را به پایتونیا می‌گوید.",
    },
  },
  checksum: {
    term: { en: "file fingerprint", fa: "اثر انگشت فایل" },
    plain: {
      en: "A short code calculated from a file. If even one bit changed while downloading, the fingerprint will not match.",
      fa: "کدی کوتاه که از روی فایل حساب می‌شود. اگر حتی یک ذره هنگام دانلود عوض شده باشد، اثر انگشت جور نمی‌شود.",
    },
  },
  signature: {
    term: { en: "signature", fa: "امضا" },
    plain: {
      en: "A digital stamp that proves a message or pack really came from Pythonia and was not changed on the way.",
      fa: "مهر دیجیتالی که ثابت می‌کند پیام یا بسته واقعاً از پایتونیا آمده و در مسیر عوض نشده است.",
    },
  },
  raw_code: {
    term: { en: "Raw Code block", fa: "بلوک کد خام" },
    plain: {
      en: "A small box that holds plain Python text for anything the visual blocks cannot show yet. It is kept exactly as written.",
      fa: "جعبه کوچکی که متن ساده پایتون را برای هر چیزی که بلوک‌ها هنوز نشان نمی‌دهند نگه می‌دارد. دقیقاً همان‌طور که نوشته شده می‌ماند.",
    },
  },
  module: {
    term: { en: "module", fa: "ماژول" },
    plain: {
      en: "Just another Python file that other files can borrow names from.",
      fa: "فقط یک فایل پایتون دیگر که فایل‌های دیگر می‌توانند نام‌هایی از آن قرض بگیرند.",
    },
  },
  import: {
    term: { en: "import", fa: "import" },
    plain: {
      en: "Telling Python to bring in another file or add-on package so you can use it.",
      fa: "به پایتون می‌گویی یک فایل یا بسته افزودنی دیگر را بیاورد تا بتوانی از آن استفاده کنی.",
    },
  },
  traceback: {
    term: { en: "details for experts", fa: "جزئیات برای متخصص" },
    plain: {
      en: "The full technical error report Python printed. You only need it when asking someone for help.",
      fa: "گزارش کامل فنی خطایی که پایتون چاپ کرد. فقط وقتی لازمش داری که از کسی کمک می‌خواهی.",
    },
  },
  runtime: {
    term: { en: "runtime", fa: "هنگام اجرا" },
    plain: {
      en: "The moment your program is actually running, as opposed to while you are editing it.",
      fa: "لحظه‌ای که برنامه‌ات واقعاً در حال اجراست، نه وقتی در حال ویرایش آن هستی.",
    },
  },
  debugger: {
    term: { en: "step-through view", fa: "نمای قدم‌به‌قدم" },
    plain: {
      en: "A way to run your program one line at a time and watch each value change.",
      fa: "راهی برای اجرای برنامه‌ات یک خط در هر بار و دیدن تغییر هر مقدار.",
    },
  },
  profiler: {
    term: { en: "timing view", fa: "نمای زمان‌سنجی" },
    plain: {
      en: "A chart that shows which part of your program takes the most time.",
      fa: "نموداری که نشان می‌دهد کدام بخش برنامه‌ات بیشترین وقت را می‌گیرد.",
    },
  },
  json: {
    term: { en: "JSON", fa: "JSON" },
    plain: {
      en: "A plain text format for storing data with names and values, like a tidy notebook page.",
      fa: "قالب متنی ساده برای ذخیره داده با نام و مقدار، مثل یک صفحه مرتب دفتر.",
    },
  },
  api: {
    term: { en: "API", fa: "API" },
    plain: {
      en: "A way for two programs to talk to each other over the internet.",
      fa: "راهی برای اینکه دو برنامه از طریق اینترنت با هم حرف بزنند.",
    },
  },
  database: {
    term: { en: "database", fa: "پایگاه داده" },
    plain: {
      en: "An organised store of information, like a set of tables with rows and columns that your program can search.",
      fa: "انبار مرتب اطلاعات، مثل چند جدول با ردیف و ستون که برنامه‌ات می‌تواند در آن‌ها جستجو کند.",
    },
  },
} as const satisfies Record<string, { term: Record<GlossaryLang, string>; plain: Record<GlossaryLang, string> }>;

export type GlossaryKey = keyof typeof GLOSSARY;

export function glossaryText(key: GlossaryKey, lang: GlossaryLang): { term: string; plain: string } {
  const entry = GLOSSARY[key];
  return { term: entry.term[lang], plain: entry.plain[lang] };
}

export const GLOSSARY_KEYS = Object.keys(GLOSSARY) as GlossaryKey[];

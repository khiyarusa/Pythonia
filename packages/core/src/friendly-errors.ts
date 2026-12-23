// Friendly plain-language EN/FA explanations for Python runtime errors,
// plus Python traceback parsing and mapping frames back to source lines.

export interface TraceFrame {
  path: string; // relative to sandbox/project
  line: number;
  func?: string;
  fileId?: string;
  nodeId?: string;
  text?: string;
}

export interface FriendlyError {
  code: string;
  errorType: string;
  rawMessage: string;
  title: { en: string; fa: string };
  detail: { en: string; fa: string };
  hint: { en: string; fa: string };
  frames: TraceFrame[];
}

export interface ParsedTraceback {
  errorType: string;
  message: string;
  frames: Array<{ absPath: string; line: number; func?: string }>;
}

export function parseTraceback(stderr: string): ParsedTraceback | null {
  const text = stderr.replace(/\r\n?/g, "\n").trimEnd();
  if (!text) return null;
  const lines = text.split("\n");

  // Frames look like: File "/tmp/.../main.py", line 3, in <module>
  const frames: Array<{ absPath: string; line: number; func?: string }> = [];
  const frameRe = /^\s*File "([^"]+)", line (\d+)(?:, in (.+))?$/;
  for (const line of lines) {
    const m = line.match(frameRe);
    if (m) {
      // "line N" can appear on the following line in chained exceptions; covered below.
      frames.push({ absPath: m[1], line: Number(m[2]), func: m[3]?.trim() });
    }
  }
  // Python 3.11+ sometimes prints: File "...", line N\n    source\n    ^^^
  // and SyntaxError has no "in ..." but is already matched above.

  // Find the last exception line: usually the last non-indented line with TypeName: message
  let errorType = "";
  let message = "";
  for (let i = lines.length - 1; i >= 0; i--) {
    const l = lines[i].trim();
    if (!l || l.startsWith("^") || l.startsWith("~")) continue;
    const m = l.match(/^([A-Za-z_][A-Za-z0-9_.]*(?:Error|Exception|Warning|Interrupt|Exit|Iteration|KeyboardInterrupt|SystemExit))(?::\s*(.*))?$/);
    if (m) {
      errorType = m[1].split(".").pop()!;
      message = m[2] ?? "";
      break;
    }
  }
  if (!errorType) {
    // SyntaxError etc. lines are handled by regex above; fall back to last line that starts with word:
    for (let i = lines.length - 1; i >= 0; i--) {
      const l = lines[i].trim();
      const m = l.match(/^([A-Za-z_][A-Za-z0-9_]*):\s*(.*)$/);
      if (m && !l.startsWith("File ") && !l.startsWith("Traceback")) {
        errorType = m[1];
        message = m[2];
        break;
      }
    }
  }
  if (!errorType) return null;
  return { errorType, message, frames };
}

export function relativeToSandbox(absPath: string, sandboxDir: string): string | null {
  const norm = (s: string) => s.replace(/\\/g, "/").replace(/\/+$/, "");
  const root = norm(sandboxDir);
  const p = norm(absPath);
  if (p === root) return "";
  if (!p.startsWith(root + "/")) return null;
  return decodeURIComponentSafe(p.slice(root.length + 1));
}

function decodeURIComponentSafe(s: string): string {
  try { return decodeURIComponent(s); } catch { return s; }
}

function template(s: string, params: Record<string, string>): string {
  return s.replace(/\{(\w+)\}/g, (_, k) => params[k] ?? `{${k}}`);
}

interface CatalogEntry {
  code: string;
  title: [string, string];
  detail: [string, string];
  hint: [string, string];
}

export const FRIENDLY_ERROR_CATALOG: Record<string, CatalogEntry> = {
  ZeroDivisionError: {
    code: "zero_division",
    title: ["Can't divide by zero", "تقسیم بر صفر ممکن نیست"],
    detail: [
      "Your program tried to divide a number by zero. In math, dividing by zero isn't allowed, so Python stopped here.",
      "برنامه‌ات تلاش کرد عددی را بر صفر تقسیم کند. در ریاضی تقسیم بر صفر ممکن نیست، برای همین پایتون همین‌جا متوقف شد.",
    ],
    hint: [
      "Check the number after the / or // sign. Make sure it isn't 0 before dividing — an if block can guard it.",
      "عددی که بعد از علامت / یا // آمده را بررسی کن. قبل از تقسیم مطمئن شو صفر نیست — می‌توانی با بلوک اگر محافظتش کنی.",
    ],
  },
  NameError: {
    code: "name_error",
    title: ["Python doesn't know this name yet", "پایتون هنوز این نام را نمی‌شناسد"],
    detail: [
      "Python tried to use a name it hasn't seen yet. It may be misspelled, or it hasn't been created before this line.",
      "پایتون خواست از نامی استفاده کند که هنوز ندیده است. شاید غلط نوشته شده یا قبل از این خط ساخته نشده است.",
    ],
    hint: [
      "Check the spelling, and make sure a variable block sets it before this line runs.",
      "املای نام را بررسی کن و مطمئن شو بلوک متغیر آن را قبل از اجرای این خط مقداردهی می‌کند.",
    ],
  },
  TypeError: {
    code: "type_error",
    title: ["These values don't fit together", "این مقدارها با هم جور نیستند"],
    detail: [
      "Python got two things that can't be combined the way the code asked. For example, adding a number to text needs extra care.",
      "پایتون دو چیزی گرفت که به این شکل قابل ترکیب نیستند. مثلاً جمع کردن عدد با متن نیاز به دقت بیشتری دارد.",
    ],
    hint: [
      "Check the values on both sides. Convert with str(...) or int(...) if one is text and the other is a number.",
      "مقدارهای دو طرف را بررسی کن. اگر یکی متن و دیگری عدد است، با str(...) یا int(...) تبدیلش کن.",
    ],
  },
  ValueError: {
    code: "value_error",
    title: ["A value has the wrong shape", "مقدار شکل درستی ندارد"],
    detail: [
      "Python understood the type, but the value itself wasn't usable — like turning the word “hello” into a number.",
      "پایتون نوع را فهمید، اما خود مقدار قابل استفاده نبود — مثل تبدیل کلمه «سلام» به عدد.",
    ],
    hint: [
      "Check what the value contains before using it. If it comes from input(), make sure the user types what you expect.",
      "قبل از استفاده بررسی کن مقدار چه چیزی دارد. اگر از input() آمده، مطمئن شو کاربر همان چیزی را وارد می‌کند که انتظار داری.",
    ],
  },
  IndexError: {
    code: "index_error",
    title: ["That position doesn't exist", "آن جایگاه وجود ندارد"],
    detail: [
      "The code asked for a list position that is past the end (or before the start). Lists start counting at 0.",
      "کد جایگاهی از لیست را خواست که از انتها (یا ابتدا) بیرون است. شمارش لیست‌ها از ۰ شروع می‌شود.",
    ],
    hint: [
      "Check the number inside the square brackets. A list of 3 items only has positions 0, 1 and 2.",
      "عدد داخل کروشه را بررسی کن. لیست ۳ عضوی فقط جایگاه‌های ۰، ۱ و ۲ را دارد.",
    ],
  },
  KeyError: {
    code: "key_error",
    title: ["That key isn't in the dictionary", "این کلید در دیکشنری نیست"],
    detail: [
      "The code asked a dictionary for a key it doesn't contain.",
      "کد از دیکشنری کلیدی را خواست که در آن وجود ندارد.",
    ],
    hint: [
      "Check the key spelling. If the key might be missing, use .get(key, default) instead of square brackets.",
      "املای کلید را بررسی کن. اگر ممکن است کلید نباشد، به‌جای کروشه از ‎.get(key, default)‎ استفاده کن.",
    ],
  },
  AttributeError: {
    code: "attribute_error",
    title: ["That tool doesn't exist on this value", "این ابزار روی این مقدار وجود ندارد"],
    detail: [
      "The code used a dot-attribute that this type of value doesn't have. Maybe it's a typo or a method name for another type.",
      "کد از ویژگی نقطه‌ای استفاده کرد که این نوع مقدار ندارد. شاید غلط املایی است یا نام متدی مخصوص نوع دیگری است.",
    ],
    hint: [
      "Check the spelling after the dot, and check that the value on the left is the type you expect.",
      "املای بعد از نقطه را بررسی کن و مطمئن شو مقدار سمت چپ از نوعی است که انتظار داری.",
    ],
  },
  ModuleNotFoundError: {
    code: "module_not_found",
    title: ["A helper file or package is missing", "یک فایل کمکی یا بسته پیدا نشد"],
    detail: [
      "Python couldn't find the file or add-on package this code asks for. It may be your own file (check its name and folder) or a package that isn't installed yet.",
      "پایتون فایل یا بسته افزودنی را که این کد می‌خواهد پیدا نکرد. شاید فایل خودت باشد (نام و پوشه‌اش را بررسی کن) یا بسته‌ای که هنوز نصب نشده.",
    ],
    hint: [
      "For your own file, check the import name and folder. For a library, open Packages and install it.",
      "برای فایل خودت نام import و پوشه را بررسی کن. برای کتابخانه، بخش بسته‌ها را باز کن و نصبش کن.",
    ],
  },
  ImportError: {
    code: "import_error",
    title: ["Something went wrong while importing", "هنگام import کردن مشکلی پیش آمد"],
    detail: [
      "Python found the file but couldn't bring in the name you asked for.",
      "پایتون فایل را پیدا کرد اما نتوانست نامی را که خواسته بودی وارد کند.",
    ],
    hint: [
      "Check the imported name. In your own file, make sure it's defined at the top level.",
      "نام importشده را بررسی کن. در فایل خودت مطمئن شو در سطح بالای فایل تعریف شده است.",
    ],
  },
  SyntaxError: {
    code: "syntax_error",
    title: ["Python couldn't read this code", "پایتون نتوانست این کد را بخواند"],
    detail: [
      "There's a spelling or punctuation problem in the Python code — like a missing bracket, quote or colon.",
      "یک مشکل نوشتاری یا علامتی در کد پایتون هست — مثل کروشه، گیومه یا دو نقطه جاافتاده.",
    ],
    hint: [
      "Look near the line shown for a missing ), ], }, quote or colon. Raw Code blocks must be valid Python.",
      "نزدیک خط نشان‌داده‌شده دنبال ‎)‎، ‎]‎، ‎}‎، گیومه یا دو نقطه جاافتاده بگرد. بلوک کد خام باید پایتون معتبر باشد.",
    ],
  },
  IndentationError: {
    code: "indentation_error",
    title: ["The indentation is off", "تو رفتگی خط‌ها درست نیست"],
    detail: [
      "Python uses spaces at the start of lines to know which lines belong together. One line's indentation doesn't match here.",
      "پایتون از فاصله‌های ابتدای خط برای فهمیدن گروه‌بندی استفاده می‌کند. تو رفتگی یک خط اینجا جور نیست.",
    ],
    hint: [
      "Use 4 spaces per level and don't mix tabs and spaces. In Raw Code blocks, align lines carefully.",
      "در هر سطح ۴ فاصله بگذار و تب و فاصله را قاطی نکن. در بلوک کد خام خط‌ها را با دقت هم‌تراز کن.",
    ],
  },
  RecursionError: {
    code: "recursion_error",
    title: ["A function keeps calling itself", "یک تابع مدام خودش را صدا می‌زند"],
    detail: [
      "A function called itself over and over without stopping, until Python hit its safety limit.",
      "یک تابع بدون توقف مدام خودش را صدا زد تا اینکه پایتون به محدودیت ایمنی رسید.",
    ],
    hint: [
      "Add a stopping condition — an if block that returns before calling the function again.",
      "یک شرط توقف اضافه کن — یک بلوک اگر که قبل از صدا زدن دوباره تابع، مقدار برگرداند.",
    ],
  },
  FileNotFoundError: {
    code: "file_not_found",
    title: ["A file wasn't found", "یک فایل پیدا نشد"],
    detail: [
      "The code tried to open a file that doesn't exist in the project folder.",
      "کد تلاش کرد فایلی را باز کند که در پوشه پروژه وجود ندارد.",
    ],
    hint: [
      "Check the file name and spelling. Files created by your program live next to it while it runs.",
      "نام و املای فایل را بررسی کن. فایل‌هایی که برنامه‌ات می‌سازد هنگام اجرا کنار آن هستند.",
    ],
  },
  ValueErrorInt: {
    code: "value_error",
    title: ["A value has the wrong shape", "مقدار شکل درستی ندارد"],
    detail: [
      "Python understood the type, but the value itself wasn't usable — like turning the word “hello” into a number.",
      "پایتون نوع را فهمید، اما خود مقدار قابل استفاده نبود — مثل تبدیل کلمه «سلام» به عدد.",
    ],
    hint: [
      "Check what the value contains before using it. If it comes from input(), make sure the user types what you expect.",
      "قبل از استفاده بررسی کن مقدار چه چیزی دارد. اگر از input() آمده، مطمئن شو کاربر همان چیزی را وارد می‌کند که انتظار داری.",
    ],
  },
};

export function makeFriendlyError(
  code: string,
  errorType: string,
  rawMessage: string,
  frames: TraceFrame[],
  overrides?: { title?: { en: string; fa: string }; detail?: { en: string; fa: string }; hint?: { en: string; fa: string } },
): FriendlyError {
  const entry = FRIENDLY_ERROR_CATALOG[errorType];
  const base = entry ?? {
    code: code || "python_error",
    title: ["Python stopped with an error", "پایتون با یک خطا متوقف شد"] as [string, string],
    detail: [
      "Python reported an error while running your program. The exact message is shown below to help you fix it.",
      "پایتون هنگام اجرای برنامه خطایی گزارش کرد. پیام دقیق زیر برای کمک به رفع آن نمایش داده شده است.",
    ],
    hint: [
      "Read the friendly message and check the highlighted block. Small fixes like spelling or types solve most errors.",
      "پیام دوستانه را بخوان و بلوک مشخص‌شده را بررسی کن. اصلاح‌های کوچک مثل املا یا نوع مقدار بیشتر خطاها را حل می‌کند.",
    ] as [string, string],
  };
  let detailEn = entry ? entry.detail[0] : base.detail[0] as string;
  let detailFa = entry ? entry.detail[1] : base.detail[1] as string;
  const params: Record<string, string> = { type: errorType, message: rawMessage };
  if (errorType === "NameError") {
    const m = rawMessage.match(/name '([^']+)' is not defined/);
    if (m) params.name = m[1];
    if (m) {
      detailEn = `Python doesn't know the name “${m[1]}” yet. It may be misspelled, or it wasn't created before this line.`;
      detailFa = `پایتون هنوز نام «${m[1]}» را نمی‌شناسد. شاید غلط نوشته شده یا قبل از این خط ساخته نشده است.`;
    }
  } else if (errorType === "ModuleNotFoundError") {
    const m = rawMessage.match(/No module named '([^']+)'/);
    if (m) {
      params.module = m[1];
      detailEn = `Python couldn't find “${m[1]}”. It may be your own file (check its name and folder) or an add-on package that isn't installed yet.`;
      detailFa = `پایتون «${m[1]}» را پیدا نکرد. شاید فایل خودت باشد (نام و پوشه‌اش را بررسی کن) یا بسته افزودنی که هنوز نصب نشده.`;
    }
  }
  const titleBase = entry ? entry.title : base.title;
  const hintBase = entry ? entry.hint : base.hint;
  const title = overrides?.title ?? { en: titleBase[0], fa: titleBase[1] };
  const detail = overrides?.detail ?? { en: detailEn, fa: detailFa };
  const hint = overrides?.hint ?? { en: hintBase[0], fa: hintBase[1] };
  return {
    code: entry?.code ?? code ?? "python_error",
    errorType,
    rawMessage,
    title,
    detail: { en: template(detail.en, params), fa: template(detail.fa, params) },
    hint: { en: template(hint.en, params), fa: template(hint.fa, params) },
    frames,
  };
}

interface ResolvedFrame {
  fileId?: string;
  nodeId?: string;
}

/** Builds a friendly error from stderr, mapping traceback frames into the project. */
export function buildFriendlyError(
  stderr: string,
  sandboxDir: string,
  resolveFrame?: (relPath: string, line: number) => ResolvedFrame | null,
): FriendlyError | null {
  const parsed = parseTraceback(stderr);
  if (!parsed) return null;
  const frames: TraceFrame[] = [];
  for (const f of parsed.frames) {
    const rel = relativeToSandbox(f.absPath, sandboxDir);
    if (rel === null) continue; // outside the project sandbox (stdlib etc.)
    const resolved = resolveFrame?.(rel, f.line) ?? null;
    frames.push({
      path: rel,
      line: f.line,
      func: f.func,
      fileId: resolved?.fileId,
      nodeId: resolved?.nodeId,
    });
  }
  return makeFriendlyError(FRIENDLY_ERROR_CATALOG[parsed.errorType]?.code ?? "python_error", parsed.errorType, parsed.message, frames);
}

export function timeoutError(timeoutMs: number): FriendlyError {
  const seconds = Math.max(1, Math.round(timeoutMs / 100) / 10);
  return {
    code: "timeout",
    errorType: "Timeout",
    rawMessage: `Program ran longer than ${seconds}s and was stopped.`,
    title: { en: "Stopped because it took too long", fa: "چون خیلی طول کشید متوقف شد" },
    detail: {
      en: template("Your program ran longer than {s} seconds, so Pythonia stopped it to keep things safe.", { s: String(seconds) }),
      fa: template("برنامه‌ات بیشتر از {s} ثانیه اجرا شد، برای همین پایتونیا آن را متوقف کرد تا همه‌چیز امن بماند.", { s: String(seconds) }),
    },
    hint: {
      en: "Check for a loop that never ends — make sure its condition eventually becomes false, or add a break.",
      fa: "دنبال حلقه‌ای بگرد که تمام نمی‌شود — مطمئن شو شرطش بالاخره نادرست می‌شود یا یک break اضافه کن.",
    },
    frames: [],
  };
}

export function stoppedError(): FriendlyError {
  return {
    code: "stopped",
    errorType: "Stopped",
    rawMessage: "Stopped by the user.",
    title: { en: "You stopped the program", fa: "برنامه را متوقف کردی" },
    detail: { en: "The program was stopped before it finished. Nothing was damaged.", fa: "برنامه قبل از تمام شدن متوقف شد. هیچ آسیبی ندید." },
    hint: { en: "Press Run again whenever you're ready.", fa: "هر وقت آماده بودی دوباره دکمه اجرا را بزن." },
    frames: [],
  };
}

export function pythonNotFoundError(): FriendlyError {
  return {
    code: "python_not_found",
    errorType: "PythonNotFound",
    rawMessage: "No Python engine could be started.",
    title: { en: "Python isn't available yet", fa: "پایتون هنوز در دسترس نیست" },
    detail: {
      en: "Pythonia couldn't find a Python engine on this computer to run your program.",
      fa: "پایتونیا نتوانست مفسر پایتونی روی این رایانه پیدا کند تا برنامه‌ات را اجرا کند.",
    },
    hint: {
      en: "Open Settings → Prerequisites to let Pythonia set up Python for you, then press Run again.",
      fa: "تنظیمات ← پیش‌نیازها را باز کن تا پایتونیا پایتون را برایت آماده کند، بعد دوباره اجرا را بزن.",
    },
    frames: [],
  };
}

export function outputLimitError(): FriendlyError {
  return {
    code: "output_limit",
    errorType: "OutputLimit",
    rawMessage: "The program printed more than 512 KB and was stopped.",
    title: { en: "That's a lot of output!", fa: "خروجی خیلی زیاد شد!" },
    detail: {
      en: "Your program printed more than 512 KB of text, so Pythonia stopped it to keep the app snappy.",
      fa: "برنامه‌ات بیشتر از ۵۱۲ کیلوبایت متن چاپ کرد، برای همین پایتونیا متوقفش کرد تا برنامه روان بماند.",
    },
    hint: {
      en: "Check for a loop that prints forever — make sure it stops.",
      fa: "دنبال حلقه‌ای بگرد که بی‌وقفه چاپ می‌کند — مطمئن شو متوقف می‌شود.",
    },
    frames: [],
  };
}

export function runnerError(raw: string): FriendlyError {
  return {
    code: "runner_error",
    errorType: "RunnerError",
    rawMessage: raw,
    title: { en: "The runner couldn't start", fa: "اجراکننده نتوانست شروع کند" },
    detail: {
      en: raw || "Something went wrong while starting Python for this run.",
      fa: "هنگام شروع پایتون برای این اجرا مشکلی پیش آمد.",
    },
    hint: {
      en: "Try pressing Run again. If it keeps happening, check that your Python installation works.",
      fa: "دوباره دکمه اجرا را بزن. اگر تکرار شد، نصب پایتون را بررسی کن.",
    },
    frames: [],
  };
}

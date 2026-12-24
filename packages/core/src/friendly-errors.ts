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

export type FriendlyFixAction = "show-block" | "open-packages" | "open-settings" | "run-again";

export interface FriendlyError {
  code: string;
  errorType: string;
  rawMessage: string;
  title: { en: string; fa: string };
  detail: { en: string; fa: string };
  hint: { en: string; fa: string };
  action: FriendlyFixAction;
  frames: TraceFrame[];
}

export function fixActionForCode(code: string): FriendlyFixAction {
  if (code === "module_not_found") return "open-packages";
  if (code === "python_not_found") return "open-settings";
  if (code === "timeout" || code === "runner_error" || code === "output_limit") return "run-again";
  return "show-block";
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

// Contract: relativeToSandbox(absPath, sandboxDir)
// requires: any strings (corrupt/empty tolerated).
// ensures: returns "" for the sandbox root, a decoded relative path for a
//          file inside the sandbox, null otherwise; never throws; tolerates
//          macOS /var <-> /private/var symlink spellings on both sides.
export function relativeToSandbox(absPath: string, sandboxDir: string): string | null {
  const norm = (s: string) => String(s ?? "").replace(/\\/g, "/").replace(/\/+$/, "");
  const canonical = (s: string) => (s.startsWith("/private/") ? s.slice("/private".length) : s);
  const root = canonical(norm(sandboxDir));
  const p = canonical(norm(absPath));
  if (!root) return absPath === sandboxDir ? "" : null;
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
  AssertionError: {
    code: "assertion_error",
    title: ["A check did not pass", "یک بررسی قبول نشد"],
    detail: [
      "A check block expected something to be true, but it was false, so Python stopped the program here.",
      "یک بلوک بررسی انتظار داشت چیزی درست باشد، اما نادرست بود، برای همین پایتون برنامه را همین‌جا متوقف کرد.",
    ],
    hint: [
      "Look at the value inside the check and compare it with what you expected. Print it right before the check to see it.",
      "مقدار داخل بررسی را ببین و با آنچه انتظار داشتی مقایسه کن. درست قبل از بررسی چاپش کن تا ببینی چیست.",
    ],
  },
  EOFError: {
    code: "eof_error",
    title: ["The program asked for input but none came", "برنامه ورودی خواست اما چیزی نرسید"],
    detail: [
      "An ask block tried to read a line of text, but the input ended before anything was typed.",
      "یک بلوک بپرس خواست یک خط متن بخواند، اما ورودی قبل از تایپ چیزی تمام شد.",
    ],
    hint: [
      "Make sure the program asks only when the user can type, and type an answer in the box under the console before pressing Send.",
      "مطمئن شو برنامه فقط وقتی می‌پرسد که کاربر بتواند تایپ کند، و قبل از زدن ارسال جواب را در کادر زیر کنسول بنویس.",
    ],
  },
  UnboundLocalError: {
    code: "unbound_local",
    title: ["This name is used before it gets a value", "این نام قبل از گرفتن مقدار استفاده شده"],
    detail: [
      "Inside a function, a variable was read before any line gave it a value on this path.",
      "داخل یک تابع، متغیری قبل از اینکه خطی به آن مقدار بدهد در این مسیر خوانده شد.",
    ],
    hint: [
      "Add a set-variable block before this line, or check why the branch that sets it was skipped.",
      "یک بلوک متغیر بساز قبل از این خط اضافه کن، یا بررسی کن چرا شاخه‌ای که مقدارش می‌دهد رد شده است.",
    ],
  },
  PermissionError: {
    code: "permission_error",
    title: ["Pythonia is not allowed to touch that file", "پایتونیا اجازه دست زدن به آن فایل را ندارد"],
    detail: [
      "The program tried to open or change a file that the system protects, or a folder you do not have permission to use.",
      "برنامه تلاش کرد فایلی را باز یا تغییر دهد که سیستم از آن محافظت می‌کند، یا پوشه‌ای که اجازه استفاده از آن را نداری.",
    ],
    hint: [
      "Use a file name inside the project folder, without a full path, and avoid protected system folders.",
      "یک نام فایل داخل پوشه پروژه بدون مسیر کامل استفاده کن و از پوشه‌های محافظت‌شده سیستم دوری کن.",
    ],
  },
  FileExistsError: {
    code: "file_exists",
    title: ["That file or folder already exists", "آن فایل یا پوشه از قبل وجود دارد"],
    detail: [
      "The program tried to create something with the same name as an existing file or folder.",
      "برنامه تلاش کرد چیزی با همان نام یک فایل یا پوشه موجود بسازد.",
    ],
    hint: [
      "Pick a different name, or check with an if-block whether the file exists before creating it.",
      "نام دیگری انتخاب کن، یا قبل از ساختن با یک بلوک اگر بررسی کن که فایل وجود دارد یا نه.",
    ],
  },
  IsADirectoryError: {
    code: "is_a_directory",
    title: ["That name is a folder, not a file", "آن نام یک پوشه است، نه فایل"],
    detail: [
      "The program tried to read or write a file, but the name points to a folder instead.",
      "برنامه تلاش کرد فایلی را بخواند یا بنویسد، اما آن نام به یک پوشه اشاره می‌کند.",
    ],
    hint: [
      "Add a file name and extension like notes.txt after the folder name, or pick a different name.",
      "بعد از نام پوشه یک نام و پسوند فایل مثل notes.txt بگذار، یا نام دیگری انتخاب کن.",
    ],
  },
  NotADirectoryError: {
    code: "not_a_directory",
    title: ["That name is a file, not a folder", "آن نام یک فایل است، نه پوشه"],
    detail: [
      "The program expected a folder path like data/notes.txt, but one part of the path is a regular file.",
      "برنامه انتظار مسیر پوشه‌ای مثل data/notes.txt داشت، اما بخشی از مسیر یک فایل معمولی است.",
    ],
    hint: [
      "Check the folder name in the path. Create the folder in the block tree if it does not exist yet.",
      "نام پوشه در مسیر را بررسی کن. اگر پوشه هنوز نیست، آن را در درخت بلوک‌ها بساز.",
    ],
  },
  OSError: {
    code: "os_error",
    title: ["The computer could not finish that file action", "رایانه نتوانست آن کار فایل را تمام کند"],
    detail: [
      "The operating system refused or failed a file operation, often because of a bad path, a busy file or a missing drive.",
      "سیستم‌عامل یک کار فایل را رد کرد یا نتوانست انجام دهد، اغلب به خاطر مسیر اشتباه، فایل مشغول یا درایو ناموجود.",
    ],
    hint: [
      "Check the file name and folder. Use only simple names inside your project folder and try again.",
      "نام و پوشه فایل را بررسی کن. فقط از نام‌های ساده داخل پوشه پروژه استفاده کن و دوباره امتحان کن.",
    ],
  },
  ConnectionError: {
    code: "connection_error",
    title: ["Could not connect to the internet address", "اتصال به نشانی اینترنتی ممکن نشد"],
    detail: [
      "A fetch block tried to reach a web address, but the connection failed. The internet may be off or the address may be wrong.",
      "یک بلوک گرفتن نشانی وب تلاش کرد به یک نشانی برسد، اما اتصال برقرار نشد. شاید اینترنت قطع است یا نشانی اشتباه است.",
    ],
    hint: [
      "Check the address spelling and your internet connection. Try the same address in a browser first.",
      "املای نشانی و اتصال اینترنتت را بررسی کن. اول همان نشانی را در مرورگر امتحان کن.",
    ],
  },
  TimeoutError: {
    code: "timeout_error",
    title: ["The internet address took too long to answer", "نشانی اینترنتی خیلی دیر جواب داد"],
    detail: [
      "The request waited for an answer but the other computer did not reply in time.",
      "درخواست منتظر جواب ماند، اما رایانه دیگر به موقع پاسخ نداد.",
    ],
    hint: [
      "Check your internet connection and try again. If it keeps happening, the website may be busy.",
      "اتصال اینترنتت را بررسی کن و دوباره امتحان کن. اگر تکرار شد، شاید آن وب‌سایت شلوغ است.",
    ],
  },
  UnicodeDecodeError: {
    code: "unicode_decode_error",
    title: ["That text file is in a different letter format", "آن فایل متنی با قالب حروف دیگری است"],
    detail: [
      "The program tried to read a text file as UTF-8, but some bytes did not match that format — maybe it is an image or an older encoding.",
      "برنامه تلاش کرد فایل متنی را با قالب UTF-8 بخواند، اما برخی بایت‌ها با آن قالب جور نبودند — شاید تصویر است یا قالب قدیمی‌تر.",
    ],
    hint: [
      "Make sure you are reading a real .txt/.csv file. If it is an older file, open it in a text editor and save it as UTF-8.",
      "مطمئن شو یک فایل واقعی ‎.txt‎ یا ‎.csv‎ را می‌خوانی. اگر فایل قدیمی است، در ویرایشگر متن بازش کن و با UTF-8 ذخیره کن.",
    ],
  },
  UnicodeEncodeError: {
    code: "unicode_encode_error",
    title: ["That text cannot be saved in this letter format", "آن متن را نمی‌توان با این قالب حروف ذخیره کرد"],
    detail: [
      "The program tried to write text that includes characters the chosen file format cannot store.",
      "برنامه تلاش کرد متنی بنویسد که نویسه‌هایی دارد و قالب انتخاب‌شده نمی‌تواند آن‌ها را ذخیره کند.",
    ],
    hint: [
      "Open the text file with encoding UTF-8 in your write-file block and try again.",
      "در بلوک نوشتن فایل، فایل را با کدگذاری UTF-8 باز کن و دوباره امتحان کن.",
    ],
  },
  ArithmeticError: {
    code: "arithmetic_error",
    title: ["A math step could not be completed", "یک مرحله محاسبه کامل نشد"],
    detail: [
      "A calculation went outside the range numbers can hold, or used a value Python cannot compute with.",
      "یک محاسبه از محدوده اعدادی که قابل نگهداری‌اند بیرون زد، یا از مقداری استفاده کرد که پایتون نمی‌تواند با آن حساب کند.",
    ],
    hint: [
      "Check the numbers in the math block and the result before using it. Very huge powers or tiny values can cause this.",
      "عددهای بلوک محاسبه و نتیجه را قبل از استفاده بررسی کن. توان‌های خیلی بزرگ یا مقدارهای خیلی ریز می‌توانند این را بسازند.",
    ],
  },
  OverflowError: {
    code: "overflow_error",
    title: ["A number grew too big to store", "یک عدد خیلی بزرگ شد و جا نشد"],
    detail: [
      "The result of a calculation is larger than the number format can hold, often from a very large power.",
      "نتیجه یک محاسبه بزرگ‌تر از ظرفیت قالب عدد است، اغلب از یک توان خیلی بزرگ.",
    ],
    hint: [
      "Use smaller numbers, or keep the huge number as a plain whole number instead of a decimal.",
      "از عددهای کوچک‌تر استفاده کن، یا عدد بزرگ را به‌جای اعشاری به‌صورت عدد صحیح معمولی نگه دار.",
    ],
  },
  RuntimeError: {
    code: "runtime_error",
    title: ["Python stopped because something went wrong while running", "پایتون چون هنگام اجرا مشکلی پیش آمد متوقف شد"],
    detail: [
      "Python reported an error while your program was running that does not fit a more specific type.",
      "پایتون هنگام اجرای برنامه‌ات خطایی گزارش کرد که در نوع مشخص‌تری نمی‌گنجد.",
    ],
    hint: [
      "Read the message in details for experts and check the block shown. Try running again after a small change.",
      "پیام را در جزئیات برای متخصص بخوان و بلوک نشان‌داده‌شده را بررسی کن. بعد از یک تغییر کوچک دوباره اجرا کن.",
    ],
  },
  NotImplementedError: {
    code: "not_implemented",
    title: ["This action is only a placeholder so far", "این کار فعلاً فقط یک جای خالی است"],
    detail: [
      "A function or method was called that is marked as not built yet, so it cannot do anything.",
      "تابع یا متدی صدا زده شد که هنوز ساخته نشده است، برای همین نمی‌تواند کاری انجام دهد.",
    ],
    hint: [
      "Replace the placeholder function body with real blocks, or choose a different action.",
      "بدنه تابع جای خالی را با بلوک‌های واقعی پر کن، یا کار دیگری انتخاب کن.",
    ],
  },
  StopIteration: {
    code: "stop_iteration",
    title: ["There are no more items to read", "مورد دیگری برای خواندن نیست"],
    detail: [
      "The code asked for the next item from something that had already run out of items.",
      "کد مورد بعدی را از چیزی خواست که موردهایش تمام شده بودند.",
    ],
    hint: [
      "Loop over the items with a repeat-for-each block instead of asking for the next item by hand.",
      "به‌جای خواستن دستی مورد بعدی، با بلوک برای هر عضو روی موردها حلقه بزن.",
    ],
  },
  TabError: {
    code: "tab_error",
    title: ["Spaces and tabs are mixed at the start of a line", "فاصله و تب در ابتدای خط قاطی شده‌اند"],
    detail: [
      "Python saw a tab and spaces used together for indentation, so it could not tell which lines belong together.",
      "پایتون دید که در تو رفتگی هم تب و هم فاصله استفاده شده، برای همین نفهمید کدام خط‌ها با هم هستند.",
    ],
    hint: [
      "In Raw Code blocks, replace every tab with 4 spaces so indentation is consistent.",
      "در بلوک‌های کد خام، همه تب‌ها را با ۴ فاصله عوض کن تا تو رفتگی یکدست شود.",
    ],
  },
  MemoryError: {
    code: "memory_error",
    title: ["The program ran out of memory", "حافظه برنامه تمام شد"],
    detail: [
      "The program tried to keep more data in memory than the computer could give it, often from building a huge list.",
      "برنامه تلاش کرد داده بیشتری در حافظه نگه دارد تا رایانه بتواند بدهد، اغلب از ساختن یک لیست خیلی بزرگ.",
    ],
    hint: [
      "Check loops that keep adding items to a list. Use smaller numbers or a stopping condition.",
      "حلقه‌هایی را که مدام به لیست عضو اضافه می‌کنند بررسی کن. از عددهای کوچک‌تر یا شرط توقف استفاده کن.",
    ],
  },
  LookupError: {
    code: "lookup_error",
    title: ["That item could not be found", "آن مورد پیدا نشد"],
    detail: [
      "The code looked up a position or key that does not exist in the list or dictionary.",
      "کد جایگاه یا کلیدی را جستجو کرد که در لیست یا دیکشنری وجود ندارد.",
    ],
    hint: [
      "Check the position or key spelling, and print the list or dictionary to see what is inside.",
      "املای جایگاه یا کلید را بررسی کن و لیست یا دیکشنری را چاپ کن تا ببینی چه دارد.",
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
  const finalCode = entry?.code ?? code ?? "python_error";
  return {
    code: finalCode,
    errorType,
    rawMessage,
    title,
    detail: { en: template(detail.en, params), fa: template(detail.fa, params) },
    hint: { en: template(hint.en, params), fa: template(hint.fa, params) },
    action: fixActionForCode(finalCode),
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
    action: "run-again",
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
    action: "run-again",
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
    action: "open-settings",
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
    action: "run-again",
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
    action: "run-again",
    frames: [],
  };
}

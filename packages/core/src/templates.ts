// Built-in template gallery: real, runnable starter projects with guided tours.
// Builders use fresh node ids each call so instantiateTemplate() can be used repeatedly.

import {
  createProjectIR,
  newFile,
  newFolder,
  newId,
  newProjectIRId,
  type BinOp,
  type Expr,
  type FStringPart,
  type Param,
  type ProjectIR,
  type Stmt,
  type TreeNode,
} from "./ir";

export type TemplateCategory = "start" | "cli" | "web" | "bot" | "data" | "game" | "automation" | "ai";
export type TemplateLevel = "beginner" | "intermediate" | "expert";
export type PackId = "web" | "data" | "bots" | "games" | "automation" | "ai";

export interface TemplateTourStep {
  title: { en: string; fa: string };
  body: { en: string; fa: string };
}

export interface TemplateSummary {
  id: string;
  icon: string;
  category: TemplateCategory;
  level: TemplateLevel;
  minutes: number;
  dependencies: string[];
  env?: string[];
  pack?: PackId;
  name: { en: string; fa: string };
  desc: { en: string; fa: string };
  tags: string[];
  tour: TemplateTourStep[];
}

export interface TemplateDef extends TemplateSummary {
  build: () => TreeNode[];
}

// ---------- tiny IR DSL used by builders ----------

const eid = () => newId("e");
const sid = () => newId("s");
const num = (value: number): Expr => ({ id: eid(), kind: "const", value, ctype: Number.isInteger(value) ? "int" : "float" });
const str = (value: string): Expr => ({ id: eid(), kind: "const", value, ctype: "str" });
const bool = (value: boolean): Expr => ({ id: eid(), kind: "const", value, ctype: "bool" });
const name = (n: string): Expr => ({ id: eid(), kind: "name", name: n });
const call = (fn: string, args: Expr[]): Expr => ({ id: eid(), kind: "call", func: name(fn), args });
const attr = (value: Expr, a: string): Expr => ({ id: eid(), kind: "attribute", value, attr: a });
const bin = (op: BinOp, left: Expr, right: Expr): Expr => ({ id: eid(), kind: "binop", op, left, right });
const cmp = (left: Expr, op: any, right: Expr): Expr => ({ id: eid(), kind: "compare", left, ops: [op], comparators: [right] });
const fstr = (...parts: Array<string | Expr>): Expr => ({
  id: eid(),
  kind: "joinedstr",
  parts: parts.map((p): FStringPart => (typeof p === "string" ? { text: p } : { expr: p })),
});
const list = (...elts: Expr[]): Expr => ({ id: eid(), kind: "list", elts });
const tuple = (...elts: Expr[]): Expr => ({ id: eid(), kind: "tuple", elts });
const dict = (entries: Array<[string, Expr]>): Expr => ({
  id: eid(),
  kind: "dict",
  keys: entries.map(([k]) => str(k)),
  values: entries.map(([, v]) => v),
});
const callOf = (func: Expr, args: Expr[] = [], keywords?: Array<{ name: string | null; value: Expr }>): Expr => ({
  id: eid(),
  kind: "call",
  func,
  args,
  ...(keywords?.length ? { keywords } : {}),
});
const subscript = (value: Expr, index: Expr): Expr => ({ id: eid(), kind: "subscript", value, index });
const rawExpr = (code: string): Expr => ({ id: eid(), kind: "rawexpr", code });
const envGet = (key: string): Expr => callOf(attr(name("os"), "getenv"), [str(key)]);
const awaitCall = (value: Expr): Expr => ({ id: eid(), kind: "await", value });
const exprStmt = (value: Expr): Stmt => ({ id: sid(), kind: "expr", value });
const withStmt = (context: Expr, target: string, body: Stmt[]): Stmt => ({
  id: sid(),
  kind: "with",
  items: [{ context, target: name(target) }],
  body,
});
const decoratedFn = (
  nameStr: string,
  decorators: string[],
  params: Array<Param | string>,
  body: Stmt[],
  returns?: string,
  isAsync = false,
): Stmt => ({
  id: sid(),
  kind: "functiondef",
  name: nameStr,
  params: params.map((p) => (typeof p === "string" ? { name: p } : p)),
  decorators,
  ...(returns ? { returns } : {}),
  ...(isAsync ? { isAsync: true } : {}),
  body,
});
function aiAnswer(clientName: string, prompt: Expr): Expr {
  const model = callOf(attr(name("os"), "getenv"), [str("OPENAI_MODEL"), str("gpt-4o-mini")]);
  const message = dict([["role", str("user")], ["content", prompt]]);
  const create = callOf(
    attr(attr(attr(name(clientName), "chat"), "completions"), "create"),
    [],
    [{ name: "model", value: model }, { name: "messages", value: list(message) }],
  );
  return attr(attr(subscript(attr(create, "choices"), num(0)), "message"), "content");
}

const print = (value: Expr): Stmt => ({ id: sid(), kind: "expr", value: call("print", [value]) });
const assign = (target: string, value: Expr, type?: string): Stmt => ({
  id: sid(),
  kind: "assign",
  targets: [name(target)],
  value,
  ...(type ? { type } : {}),
});
const comment = (code: string): Stmt => ({ id: sid(), kind: "raw", code, label: "comment" });
const importStmt = (module: string, alias?: string): Stmt => ({
  id: sid(),
  kind: "import",
  names: [{ module, ...(alias ? { alias } : {}) }],
});
const fromImport = (module: string, names: Array<string | [string, string]>): Stmt => ({
  id: sid(),
  kind: "fromimport",
  module,
  names: names.map((n) => (typeof n === "string" ? { name: n } : { name: n[0], alias: n[1] })),
});
const fn = (
  nameStr: string,
  params: Array<Param | string>,
  body: Stmt[],
  returns?: string,
  doc?: string,
): Stmt => ({
  id: sid(),
  kind: "functiondef",
  name: nameStr,
  params: params.map((p) => (typeof p === "string" ? { name: p } : p)),
  ...(returns ? { returns } : {}),
  ...(doc ? { doc } : {}),
  body,
});
const ret = (value?: Expr): Stmt => ({ id: sid(), kind: "return", ...(value ? { value } : {}) });
const ifStmt = (test: Expr, body: Stmt[], orelse?: Stmt[]): Stmt => ({
  id: sid(),
  kind: "if",
  test,
  body,
  ...(orelse && orelse.length ? { orelse } : {}),
});
const forStmt = (v: string, iter: Expr, body: Stmt[]): Stmt => ({
  id: sid(),
  kind: "for",
  target: name(v),
  iter,
  body,
});

function projectFile(nameStr: string, body: Stmt[]) {
  return newFile(nameStr, body);
}

// ---------- templates ----------

const greeter: TemplateDef = {
  id: "greeter",
  icon: "👋",
  category: "start",
  level: "beginner",
  minutes: 3,
  dependencies: [],
  name: { en: "Friendly Greeter", fa: "خوش‌آمدگوی مهربان" },
  desc: {
    en: "Ask for a name and print a warm welcome — a perfect first Python project.",
    fa: "اسم بپرس و یک خوش‌آمد گرم چاپ کن — یک پروژه اول عالی برای شروع پایتون.",
  },
  tags: ["input", "f-string", "print"],
  tour: [
    {
      title: { en: "Meet input and variables", fa: "با input و متغیرها آشنا شو" },
      body: {
        en: "The first block asks the user a question and stores the answer in a variable called name.",
        fa: "بلوک اول از کاربر سؤال می‌پرسد و جواب را در متغیری به نام name نگه می‌دارد.",
      },
    },
    {
      title: { en: "Fill text with a value", fa: "متن را با یک مقدار پر کن" },
      body: {
        en: "The green-framed fill block puts the name inside the greeting text using curly braces.",
        fa: "بلوک «پر کردن متن» مقدار name را داخل متن سلام با آکولاد می‌گذارد.",
      },
    },
    {
      title: { en: "Run it!", fa: "اجرایش کن!" },
      body: {
        en: "Press Run, type your name in the console and press Enter. Then try changing the greeting text.",
        fa: "دکمه اجرا را بزن، اسمت را در کنسول بنویس و Enter بزن. بعد متن سلام را عوض کن و امتحان کن.",
      },
    },
  ],
  build: () => [
    projectFile("main", [
      comment("# Ask for a name, then greet with an f-string"),
      assign("name", call("input", [str("What's your name? ")])),
      print(fstr("Hello, ", name("name"), "! Welcome to Pythonia.")),
    ]),
  ],
};

const todo: TemplateDef = {
  id: "todo",
  icon: "✅",
  category: "cli",
  level: "beginner",
  minutes: 6,
  dependencies: [],
  name: { en: "To-do List CLI", fa: "فهرست کارهای روزانه" },
  desc: {
    en: "A two-file project: task helper functions in tasks.py and a main program that uses them.",
    fa: "پروژه دوفایلی: تابع‌های کمکی کارها در tasks.py و برنامه اصلی که از آن‌ها استفاده می‌کند.",
  },
  tags: ["functions", "lists", "for-loop", "imports"],
  tour: [
    {
      title: { en: "Two files, one project", fa: "دو فایل، یک پروژه" },
      body: {
        en: "Look at the block tree: tasks.py holds reusable functions and main.py imports them.",
        fa: "به درخت بلوک‌ها نگاه کن: فایل tasks.py تابع‌های قابل استفاده دارد و main.py آن‌ها را import می‌کند.",
      },
    },
    {
      title: { en: "Functions with parameters", fa: "تابع‌ها با پارامتر" },
      body: {
        en: "add_task takes a list and a title, appends the title and gives the list back.",
        fa: "تابع add_task یک لیست و عنوان می‌گیرد، عنوان را اضافه می‌کند و لیست را برمی‌گرداند.",
      },
    },
    {
      title: { en: "Loop over the list", fa: "روی لیست حلقه بزن" },
      body: {
        en: "show_tasks uses a for loop with a number counter to print each task cleanly.",
        fa: "تابع show_tasks با حلقه for و شمارنده هر کار را مرتب چاپ می‌کند.",
      },
    },
  ],
  build: () => [
    projectFile("tasks", [
      fn(
        "add_task",
        [{ name: "tasks", type: "list" }, { name: "title", type: "str" }],
        [
          { id: sid(), kind: "expr", value: { id: eid(), kind: "call", func: attr(name("tasks"), "append"), args: [name("title")] } },
          { id: sid(), kind: "expr", value: call("print", [fstr("Added: ", name("title"))]) },
          { id: sid(), kind: "expr", value: call("print", [fstr("Now you have ", call("len", [name("tasks")]), " tasks.")]) },
        ],
      ),
      fn(
        "show_tasks",
        [{ name: "tasks", type: "list" }],
        [
          assign("number", num(1)),
          forStmt(
            "task",
            name("tasks"),
            [
              print(fstr("", name("number"), ". ", name("task"))),
              { id: sid(), kind: "augassign", target: name("number"), op: "+", value: num(1) },
            ],
          ),
        ],
      ),
    ]),
    projectFile("main", [
      fromImport("tasks", ["add_task", "show_tasks"]),
      assign("tasks", list(str("Learn blocks"), str("Build a project"), str("Share it"))),
      { id: sid(), kind: "expr", value: call("add_task", [name("tasks"), str("Try the run button")]) },
      { id: sid(), kind: "expr", value: call("show_tasks", [name("tasks")]) },
    ]),
  ],
};

const guessing: TemplateDef = {
  id: "guessing",
  icon: "🎲",
  category: "game",
  level: "beginner",
  minutes: 5,
  dependencies: [],
  name: { en: "Number Guessing Game", fa: "بازی حدس عدد" },
  desc: {
    en: "A tiny game with input, comparison and if/else — try guessing the secret number.",
    fa: "یک بازی کوچک با ورودی، مقایسه و اگر/وگرنه — عدد مخفی را حدس بزن.",
  },
  tags: ["game", "if-else", "input", "int"],
  tour: [
    {
      title: { en: "Turn text into a number", fa: "متن را به عدد تبدیل کن" },
      body: {
        en: "input gives text, so the as-number block converts the guess into a whole number.",
        fa: "ورودی input متن می‌دهد، پس بلوک «به عدد» حدس را به عدد صحیح تبدیل می‌کند.",
      },
    },
    {
      title: { en: "Choose a path", fa: "یک مسیر انتخاب کن" },
      body: {
        en: "The if/else block checks the guess and prints one of two messages.",
        fa: "بلوک اگر/وگرنه حدس را بررسی می‌کند و یکی از دو پیام را چاپ می‌کند.",
      },
    },
    {
      title: { en: "Make it yours", fa: "مال خودت کن" },
      body: {
        en: "Change the secret number or add more guesses with a repeat block.",
        fa: "عدد مخفی را عوض کن یا با بلوک تکرار حدس‌های بیشتری اضافه کن.",
      },
    },
  ],
  build: () => [
    projectFile("main", [
      assign("secret", num(7)),
      assign("guess", call("int", [call("input", [str("Guess a number from 1 to 10: ")])])),
      ifStmt(
        cmp(name("guess"), "==", name("secret")),
        [print(str("You got it! 🎉"))],
        [print(fstr("Not yet — the secret number was ", name("secret"), "."))],
      ),
      ifStmt(
        cmp(name("guess"), ">", name("secret")),
        [print(str("Hint: try a smaller number next time."))],
        [ifStmt(cmp(name("guess"), "<", name("secret")), [print(str("Hint: try a larger number next time."))])],
      ),
    ]),
  ],
};

const dataReport: TemplateDef = {
  id: "data-report",
  icon: "📊",
  category: "data",
  level: "beginner",
  minutes: 5,
  dependencies: [],
  name: { en: "Sales Data Report", fa: "گزارش داده‌های فروش" },
  desc: {
    en: "Crunch a list of daily sales: total, average, best day and a neat summary.",
    fa: "لیستی از فروش‌های روزانه را تحلیل کن: جمع، میانگین، بهترین روز و یک خلاصه مرتب.",
  },
  tags: ["lists", "math", "sum", "len"],
  tour: [
    {
      title: { en: "A list of numbers", fa: "لیستی از اعداد" },
      body: {
        en: "sales stores each day's sales in a number list block.",
        fa: "متغیر sales فروش هر روز را در یک بلوک لیست اعداد نگه می‌دارد.",
      },
    },
    {
      title: { en: "Built-in helpers", fa: "کمک‌کننده‌های آماده" },
      body: {
        en: "sum(), len() and max() do the heavy lifting without writing loops.",
        fa: "تابع‌های sum()، len() و max() کارهای اصلی را بدون نوشتن حلقه انجام می‌دهند.",
      },
    },
    {
      title: { en: "Round the average", fa: "میانگین را گرد کن" },
      body: {
        en: "round(total / len(sales), 1) keeps the average friendly to read.",
        fa: "عبارت round(total / len(sales), 1) میانگین را خواناتر می‌کند.",
      },
    },
  ],
  build: () => [
    projectFile("main", [
      assign("sales", list(num(120), num(85), num(200), num(60), num(135))),
      assign("total", call("sum", [name("sales")])),
      assign("average", call("round", [bin("/", name("total"), call("len", [name("sales")])), num(1)])),
      assign("best", call("max", [name("sales")])),
      print(fstr("Total sales: ", name("total"))),
      print(fstr("Average per day: ", name("average"))),
      print(fstr("Best day: ", name("best"))),
      print(fstr("Days recorded: ", call("len", [name("sales")]))),
    ]),
  ],
};

const webApi: TemplateDef = {
  id: "web-api",
  icon: "🌐",
  category: "web",
  level: "intermediate",
  minutes: 8,
  dependencies: [],
  name: { en: "Tiny Web API (stdlib)", fa: "وب API کوچک (کتابخانه استاندارد)" },
  desc: {
    en: "A two-file project with a request handler that answers JSON-like responses for routes — no packages needed.",
    fa: "پروژه دوفایلی با یک کنترلر درخواست که برای مسیرها پاسخ شبه‌JSON می‌دهد — بدون نیاز به بسته.",
  },
  tags: ["functions", "if-else", "f-string", "json"],
  tour: [
    {
      title: { en: "Route handler", fa: "کنترلر مسیر" },
      body: {
        en: "handle_request checks the path with if/elif/else and returns a different answer for each route.",
        fa: "تابع handle_request مسیر را با اگر/وگرنه بررسی می‌کند و برای هر مسیر پاسخ متفاوتی برمی‌گرداند.",
      },
    },
    {
      title: { en: "Separate files", fa: "فایل‌های جدا" },
      body: {
        en: "app.py contains the logic, main.py imports it and calls the demo requests.",
        fa: "فایل app.py منطق را دارد، main.py آن را import می‌کند و درخواست‌های نمونه را صدا می‌زند.",
      },
    },
    {
      title: { en: "Add a dependency later", fa: "بعداً یک بسته اضافه کن" },
      body: {
        en: "When you're ready for a real server, open Packages and add Flask or FastAPI.",
        fa: "وقتی آماده یک سرور واقعی شدی، بخش بسته‌ها را باز کن و Flask یا FastAPI را اضافه کن.",
      },
    },
  ],
  build: () => [
    projectFile("app", [
      fn(
        "handle_request",
        [{ name: "path", type: "str" }],
        [
          ifStmt(cmp(name("path"), "==", str("/health")), [ret(str('{"status": "ok"}'))]),
          ifStmt(
            cmp(name("path"), "==", str("/hello")),
            [ret(fstr('{"message": "Hello from Pythonia!"}'))],
            [ret(str('{"error": "not found"}'))],
          ),
        ],
        "str",
        "Return a small JSON-like answer for a request path.",
      ),
    ]),
    projectFile("main", [
      fromImport("app", ["handle_request"]),
      print(fstr("GET /health -> ", { id: eid(), kind: "call", func: name("handle_request"), args: [str("/health")] })),
      print(fstr("GET /hello  -> ", { id: eid(), kind: "call", func: name("handle_request"), args: [str("/hello")] })),
      print(fstr("GET /secret -> ", { id: eid(), kind: "call", func: name("handle_request"), args: [str("/secret")] })),
    ]),
  ],
};

const telegramBot: TemplateDef = {
  id: "telegram-bot",
  icon: "🤖",
  category: "bot",
  level: "intermediate",
  minutes: 8,
  dependencies: ["python-telegram-bot>=21.0"],
  name: { en: "Telegram Echo Bot", fa: "ربات تلگرام پاسخ‌گو" },
  desc: {
    en: "Reply logic plus a safe demo runner. Add python-telegram-bot in Packages, then connect your token from .env.",
    fa: "منطق پاسخ‌دهی به‌همراه اجرای نمایشی امن. بسته python-telegram-bot را در بخش بسته‌ها اضافه کن و توکن را از ‎.env‎ وصل کن.",
  },
  tags: ["telegram", "functions", "dependency", "secrets"],
  tour: [
    {
      title: { en: "Bot logic without secrets", fa: "منطق ربات بدون اطلاعات حساس" },
      body: {
        en: "bot_logic.py builds replies from message text. Tokens never belong in blocks or project files.",
        fa: "فایل bot_logic.py پاسخ‌ها را از متن پیام می‌سازد. توکن هرگز نباید داخل بلوک‌ها یا فایل پروژه باشد.",
      },
    },
    {
      title: { en: "Dependency added for you", fa: "بسته برایت اضافه شده" },
      body: {
        en: "python-telegram-bot is listed in Packages. The demo main.py runs without a network so you can try it right away.",
        fa: "بسته python-telegram-bot در بخش بسته‌ها ثبت شده. فایل main.py نمایشی بدون اینترنت اجرا می‌شود تا همین حالا امتحانش کنی.",
      },
    },
    {
      title: { en: "Keep tokens safe", fa: "توکن را امن نگه دار" },
      body: {
        en: "When you export, put real values in a local .env file (never committed). Only .env.example is generated.",
        fa: "هنگام خروجی گرفتن، مقدارهای واقعی را در فایل ‎.env‎ محلی بگذار (هرگز منتشر نشود). فقط ‎.env.example‎ تولید می‌شود.",
      },
    },
  ],
  build: () => [
    projectFile("bot_logic", [
      comment("# Bot reply logic — keep your real token in .env, never in this file."),
      fn(
        "make_reply",
        [{ name: "text", type: "str" }],
        [ret(fstr("You said: ", name("text")))],
        "str",
        "Create a friendly echo reply for one incoming message.",
      ),
      fn(
        "welcome_message",
        [],
        [ret(str("Hi! Send me any message and I will echo it back."))],
        "str",
      ),
    ]),
    projectFile("main", [
      fromImport("bot_logic", ["make_reply", "welcome_message"]),
      comment("# Demo runner: works offline. See README for wiring the bot token via .env."),
      assign("reply", { id: eid(), kind: "call", func: name("make_reply"), args: [str("Hello Pythonia")] }),
      print({ id: eid(), kind: "call", func: name("welcome_message"), args: [] }),
      print(name("reply")),
    ]),
  ],
};

const fileOrganizer: TemplateDef = {
  id: "file-organizer",
  icon: "🗂️",
  category: "automation",
  level: "beginner",
  minutes: 6,
  dependencies: [],
  name: { en: "Smart File Sorter", fa: "مرتب‌کننده هوشمند فایل" },
  desc: {
    en: "Classify filenames into folders by their ending, then preview the plan — safe, no files are moved.",
    fa: "نام فایل‌ها را بر اساس پسوند در پوشه‌ها دسته‌بندی کن و نقشه را ببین — امن، هیچ فایلی جابه‌جا نمی‌شود.",
  },
  tags: ["automation", "strings", "if-else", "loop"],
  tour: [
    {
      title: { en: "A classifier function", fa: "تابع دسته‌بندی" },
      body: {
        en: "classify looks at the end of a filename and returns the right folder name.",
        fa: "تابع classify انتهای نام فایل را نگاه می‌کند و نام پوشه مناسب را برمی‌گرداند.",
      },
    },
    {
      title: { en: "Plan first, move later", fa: "اول نقشه، بعد جابه‌جایی" },
      body: {
        en: "This preview only prints where each file would go, so it is completely safe to run.",
        fa: "این پیش‌نمایش فقط چاپ می‌کند هر فایل کجا می‌رود، برای همین اجرایش کاملاً امن است.",
      },
    },
    {
      title: { en: "Extend it", fa: "توسعه‌اش بده" },
      body: {
        en: "Add more endings to classify, or later add file blocks to really move files after you trust the plan.",
        fa: "پسوندهای بیشتری به classify اضافه کن، یا بعد از مطمئن شدن از نقشه با بلوک‌های فایل واقعاً فایل‌ها را جابه‌جا کن.",
      },
    },
  ],
  build: () => [
    projectFile("main", [
      fn(
        "classify",
        [{ name: "filename", type: "str" }],
        [
          ifStmt(
            { id: eid(), kind: "call", func: attr(name("filename"), "endswith"), args: [str(".jpg")] },
            [ret(str("Pictures"))],
          ),
          ifStmt(
            { id: eid(), kind: "call", func: attr(name("filename"), "endswith"), args: [str(".pdf")] },
            [ret(str("Documents"))],
          ),
          ifStmt(
            { id: eid(), kind: "call", func: attr(name("filename"), "endswith"), args: [str(".csv")] },
            [ret(str("Data"))],
          ),
          ret(str("Other")),
        ],
        "str",
      ),
      assign("files", list(str("holiday.jpg"), str("report.pdf"), str("sales.csv"), str("notes.txt"))),
      forStmt(
        "file",
        name("files"),
        [print(fstr("", name("file"), " -> ", { id: eid(), kind: "call", func: name("classify"), args: [name("file")] }))],
      ),
    ]),
  ],
};


const simpleWebsite: TemplateDef = {
  id: "simple-website",
  icon: "🌐",
  category: "web",
  level: "beginner",
  minutes: 6,
  dependencies: [],
  env: [],
  name: { en: "Simple Website", fa: "وب‌سایت ساده" },
  desc: {
    en: "Build a clean one-page website: change the title and theme in one click, preview it, then run the Python builder.",
    fa: "یک وب‌سایت تک‌صفحه‌ای تمیز بساز: عنوان و رنگ را با یک کلیک عوض کن، پیش‌نمایش ببین و سازنده پایتونی را اجرا کن.",
  },
  tags: ["website", "html", "theme", "customize"],
  tour: [
    { title: { en: "Title and theme", fa: "عنوان و رنگ" }, body: { en: "SITE_TITLE and THEME are plain blocks near the top. Change them with the customize wizard.", fa: "SITE_TITLE و THEME بلوک‌های ساده بالای فایل هستند. با جادوگر شخصی‌سازی عوضشان کن." } },
    { title: { en: "Runs offline", fa: "بدون اینترنت اجرا می‌شود" }, body: { en: "The builder prints the exact HTML page so you can preview it before sharing.", fa: "سازنده دقیقاً صفحه HTML را چاپ می‌کند تا قبل از هم‌رسانی پیش‌نمایش ببینی." } },
  ],
  build: () => [
    projectFile("site", [
      comment("# Simple website builder — customize SITE_TITLE, HEADLINE and THEME."),
      assign("SITE_TITLE", str("My Website")),
      assign("HEADLINE", str("Welcome to my website")),
      assign("THEME", str("sunset")),
      print(fstr("<!doctype html><title>", name("SITE_TITLE"), "</title>")),
      print(fstr("<main class=", name("THEME"), "><h1>", name("HEADLINE"), "</h1></main>")),
      print(fstr("Built page: ", name("SITE_TITLE"), " (theme: ", name("THEME"), ")")),
    ]),
  ],
};

const game2d: TemplateDef = {
  id: "game-2d",
  icon: "🎮",
  category: "game",
  level: "beginner",
  minutes: 7,
  dependencies: [],
  env: [],
  name: { en: "2D Treasure Grid Game", fa: "بازی دوبعدی گنج" },
  desc: {
    en: "A tiny 2D grid game drawn with characters: move the hero, find the treasure and see the board update.",
    fa: "یک بازی کوچک دوبعدی با کاراکترها: قهرمان را حرکت بده، گنج را پیدا کن و تغییر صفحه بازی را ببین.",
  },
  tags: ["game", "2d", "grid", "loop"],
  tour: [
    { title: { en: "A real 2D board", fa: "یک صفحه دوبعدی واقعی" }, body: { en: "The board is a list of rows. Each row is a string of tiles.", fa: "صفحه بازی فهرستی از ردیف‌هاست. هر ردیف رشته‌ای از خانه‌هاست." } },
    { title: { en: "Make it yours", fa: "از خودت بساز" }, body: { en: "Change GAME_TITLE, THEME and the board letters with blocks.", fa: "GAME_TITLE، THEME و حروف صفحه را با بلوک‌ها عوض کن." } },
  ],
  build: () => [
    projectFile("game", [
      comment("# 2D grid game — rows are strings, P is you and T is treasure."),
      assign("GAME_TITLE", str("Treasure Grid")),
      assign("THEME", str("forest")),
      assign("board", list(str("P..#"), str(".#.."), str("...T"))),
      print(fstr("== ", name("GAME_TITLE"), " ==")),
      forStmt("row", name("board"), [print(name("row"))]),
      print(fstr("Theme: ", name("THEME"), " · You found the treasure at row 3 col 4!")),
    ]),
  ],
};

const weatherDashboard: TemplateDef = {
  id: "weather-dashboard",
  icon: "🌦️",
  category: "data",
  level: "beginner",
  minutes: 6,
  dependencies: [],
  env: [],
  name: { en: "Weather Dashboard", fa: "داشبورد آب‌وهوا" },
  desc: {
    en: "A friendly weather board with sample cities, temperatures and a theme you can change in one click.",
    fa: "یک داشبورد آب‌وهوای دوستانه با شهرهای نمونه، دما و رنگی که با یک کلیک عوض می‌شود.",
  },
  tags: ["weather", "data", "dashboard", "customize"],
  tour: [
    { title: { en: "Sample data works offline", fa: "داده نمونه بدون اینترنت کار می‌کند" }, body: { en: "The cities list holds forecast lines so you can run it right away.", fa: "فهرست شهرها خط‌های پیش‌بینی را نگه می‌دارد تا همین حالا اجرایش کنی." } },
    { title: { en: "Change the city list", fa: "فهرست شهرها را عوض کن" }, body: { en: "Edit the list block or use the customize wizard to change the title and theme.", fa: "بلوک فهرست را ویرایش کن یا با جادوگر شخصی‌سازی عنوان و رنگ را عوض کن." } },
  ],
  build: () => [
    projectFile("weather", [
      comment("# Weather dashboard — offline sample forecasts."),
      assign("DASHBOARD_TITLE", str("Weather Board")),
      assign("THEME", str("ocean")),
      assign("cities", list(str("Tehran: 22C sunny"), str("Shiraz: 26C clear"), str("Tabriz: 17C cloudy"))),
      print(fstr("== ", name("DASHBOARD_TITLE"), " ==")),
      forStmt("line", name("cities"), [print(name("line"))]),
      print(fstr("Theme: ", name("THEME"))),
    ]),
  ],
};

const packWeb: TemplateDef = {
  id: "pack-web-fastapi",
  icon: "🌐",
  category: "web",
  pack: "web",
  level: "intermediate",
  minutes: 8,
  dependencies: ["fastapi>=0.110"],
  env: [],
  name: { en: "FastAPI Starter Pack", fa: "بسته شروع FastAPI" },
  desc: {
    en: "A runnable route demo plus a real FastAPI app.py with routes you can edit with web blocks.",
    fa: "یک نمایش اجرایی از مسیرها به‌همراه فایل واقعی FastAPI در app.py با مسیرهایی که با بلوک‌های وب ویرایش می‌شوند.",
  },
  tags: ["fastapi", "web", "routes", "pack"],
  tour: [
    {
      title: { en: "Routes are functions", fa: "مسیرها تابع‌اند" },
      body: {
        en: "In app.py each @app.get route decorates a function. Open it in the workspace to edit the route block and its body.",
        fa: "در app.py هر مسیر @app.get یک تابع را تزئین می‌کند. آن را در کارگاه باز کن تا بلوک مسیر و بدنه‌اش را ویرایش کنی.",
      },
    },
    {
      title: { en: "Try the demo safely", fa: "نمایش را امن امتحان کن" },
      body: {
        en: "main.py runs with the standard library only, so you can press Run before installing FastAPI. Add the package in Packages when you are ready.",
        fa: "فایل main.py فقط با کتابخانه استاندارد اجرا می‌شود، پس قبل از نصب FastAPI هم می‌توانی اجرا را بزنی. وقتی آماده بودی بسته را در بخش بسته‌ها اضافه کن.",
      },
    },
  ],
  build: () => [
    projectFile("main", [
      fn(
        "route_answer",
        [{ name: "path", type: "str" }],
        [
          ifStmt(cmp(name("path"), "==", str("/")), [ret(str("Welcome to Pythonia FastAPI pack!"))]),
          ifStmt(cmp(name("path"), "==", str("/health")), [ret(str('{"status": "ok"}'))], [ret(str('{"error": "not found"}'))]),
        ],
        "str",
      ),
      assign("paths", list(str("/"), str("/health"), str("/secret"))),
      forStmt("path", name("paths"), [print(fstr("", name("path"), " -> ", call("route_answer", [name("path")])))]),
    ]),
    projectFile("app", [
      fromImport("fastapi", ["FastAPI"]),
      assign("app", call("FastAPI", [])),
      decoratedFn("home", ['app.get("/")'], [], [ret(dict([["message", str("Hello from Pythonia!")]]))]),
      decoratedFn("health", ['app.get("/health")'], [], [ret(dict([["status", str("ok")]]))]),
    ]),
  ],
};

const packData: TemplateDef = {
  id: "pack-data-pandas",
  icon: "📊",
  category: "data",
  pack: "data",
  level: "intermediate",
  minutes: 9,
  dependencies: ["pandas>=2.2", "matplotlib>=3.8"],
  env: [],
  name: { en: "Pandas & Plots Pack", fa: "بسته pandas و نمودار" },
  desc: {
    en: "A runnable summary demo plus analysis.py with pandas CSV reading, table preview and a matplotlib plot.",
    fa: "یک نمایش خلاصه اجرایی به‌همراه analysis.py با خواندن CSV در pandas، پیش‌نمایش جدول و نمودار matplotlib.",
  },
  tags: ["pandas", "matplotlib", "csv", "chart", "pack"],
  tour: [
    {
      title: { en: "Load a table", fa: "یک جدول بارگذاری کن" },
      body: {
        en: "The read-CSV block loads sales.csv into a DataFrame. Preview it, then plot two columns.",
        fa: "بلوک خواندن CSV فایل sales.csv را داخل یک جدول DataFrame می‌ریزد. پیش‌نمایشش کن و بعد دو ستون را نمودار کن.",
      },
    },
    {
      title: { en: "Run the demo first", fa: "اول نمایش را اجرا کن" },
      body: {
        en: "main.py uses plain Python lists so it runs immediately. Install pandas and matplotlib from Packages before running analysis.py.",
        fa: "فایل main.py از لیست‌های ساده پایتون استفاده می‌کند تا همین حالا اجرا شود. قبل از اجرای analysis.py بسته‌های pandas و matplotlib را از بخش بسته‌ها نصب کن.",
      },
    },
  ],
  build: () => [
    projectFile("main", [
      assign("sales", list(num(120), num(85), num(200), num(60), num(135))),
      assign("total", call("sum", [name("sales")])),
      assign("best", call("max", [name("sales")])),
      print(fstr("Pandas pack demo: total=", name("total"), ", best=", name("best"))),
    ]),
    projectFile("analysis", [
      importStmt("pandas", "pd"),
      importStmt("matplotlib.pyplot", "plt"),
      assign("df", callOf(attr(name("pd"), "read_csv"), [str("sales.csv")])),
      exprStmt(call("print", [callOf(attr(name("df"), "head"), [])])),
      assign("x", subscript(name("df"), str("day"))),
      assign("y", subscript(name("df"), str("sales"))),
      exprStmt(callOf(attr(name("plt"), "plot"), [name("x"), name("y")])),
      exprStmt(callOf(attr(name("plt"), "show"), [])),
    ]),
  ],
};

const packBots: TemplateDef = {
  id: "pack-bots-telegram-discord",
  icon: "🤖",
  category: "bot",
  pack: "bots",
  level: "intermediate",
  minutes: 10,
  dependencies: ["python-telegram-bot>=21.0", "discord.py>=2.3", "python-dotenv>=1.0"],
  env: ["TELEGRAM_BOT_TOKEN", "DISCORD_BOT_TOKEN"],
  name: { en: "Telegram & Discord Bot Pack", fa: "بسته ربات تلگرام و دیسکورد" },
  desc: {
    en: "Shared reply logic plus Telegram and Discord integration files whose tokens come only from .env.",
    fa: "منطق پاسخ مشترک به‌همراه فایل‌های اتصال تلگرام و دیسکورد که توکن‌هایشان فقط از ‎.env‎ می‌آید.",
  },
  tags: ["telegram", "discord", "bots", "dotenv", "secrets", "pack"],
  tour: [
    {
      title: { en: "Tokens stay in .env", fa: "توکن‌ها در ‎.env‎ می‌مانند" },
      body: {
        en: "The bot-token block only contains the environment variable name. Exported .env.example lists TELEGRAM_BOT_TOKEN and DISCORD_BOT_TOKEN — never real keys.",
        fa: "بلوک توکن ربات فقط نام متغیر محیطی را دارد. فایل ‎.env.example‎ خروجی نام TELEGRAM_BOT_TOKEN و DISCORD_BOT_TOKEN را فهرست می‌کند — هرگز کلید واقعی را نه.",
      },
    },
    {
      title: { en: "Edit reply handlers", fa: "کنترلرهای پاسخ را ویرایش کن" },
      body: {
        en: "The send-reply block builds the await context.bot.send_message and await channel.send calls for Telegram and Discord.",
        fa: "بلوک ارسال پاسخ، فراخوانی‌های await context.bot.send_message و await channel.send را برای تلگرام و دیسکورد می‌سازد.",
      },
    },
  ],
  build: () => [
    projectFile("main", [
      fn("make_reply", [{ name: "text", type: "str" }], [ret(fstr("Echo: ", name("text")))], "str"),
      print(call("make_reply", [str("Hello bots!")])),
    ]),
    projectFile("telegram_bot", [
      importStmt("os"),
      fromImport("dotenv", ["load_dotenv"]),
      fromImport("telegram.ext", ["Application"]),
      exprStmt(call("load_dotenv", [])),
      assign("token", envGet("TELEGRAM_BOT_TOKEN")),
      fn(
        "build_bot",
        [],
        [
          ret(
            callOf(
              attr(
                callOf(
                  attr(callOf(attr(name("Application"), "builder"), []), "token"),
                  [name("token")],
                ),
                "build",
              ),
              [],
            ),
          ),
        ],
      ),
      decoratedFn(
        "start",
        [],
        ["update", "context"],
        [
          exprStmt(
            awaitCall(
              callOf(attr(attr(name("context"), "bot"), "send_message"), [], [
                { name: "chat_id", value: attr(attr(name("update"), "effective_chat"), "id") },
                { name: "text", value: str("Hi from Pythonia!") },
              ]),
            ),
          ),
        ],
        undefined,
        true,
      ),
    ]),
    projectFile("discord_bot", [
      importStmt("os"),
      fromImport("dotenv", ["load_dotenv"]),
      importStmt("discord"),
      exprStmt(call("load_dotenv", [])),
      assign("token", envGet("DISCORD_BOT_TOKEN")),
      decoratedFn(
        "send_welcome",
        [],
        ["channel"],
        [exprStmt(awaitCall(callOf(attr(name("channel"), "send"), [str("Hello from Pythonia!")])))],
        undefined,
        true,
      ),
    ]),
  ],
};

const packGames: TemplateDef = {
  id: "pack-games-pygame",
  icon: "🎮",
  category: "game",
  pack: "games",
  level: "beginner",
  minutes: 8,
  dependencies: ["pygame>=2.5"],
  env: [],
  name: { en: "Pygame Starter Pack", fa: "بسته شروع Pygame" },
  desc: {
    en: "A runnable score demo plus game.py with window, red rectangle, frame flip and clean quit blocks.",
    fa: "یک نمایش امتیاز اجرایی به‌همراه game.py با بلوک‌های پنجره، مستطیل قرمز، نمایش فریم و بستن تمیز.",
  },
  tags: ["pygame", "game", "draw", "pack"],
  tour: [
    {
      title: { en: "Open a game window", fa: "پنجره بازی را باز کن" },
      body: {
        en: "game.py starts pygame, creates a 640x480 screen, draws a rectangle and flips the frame.",
        fa: "فایل game.py پای‌گیم را شروع می‌کند، صفحه ۶۴۰ در ۴۸۰ می‌سازد، مستطیلی می‌کشد و فریم را نشان می‌دهد.",
      },
    },
    {
      title: { en: "Start with the safe demo", fa: "با نمایش امن شروع کن" },
      body: {
        en: "main.py runs without pygame installed. Add pygame from Packages when you want to run game.py.",
        fa: "فایل main.py بدون نصب pygame اجرا می‌شود. وقتی خواستی game.py را اجرا کنی، pygame را از بخش بسته‌ها اضافه کن.",
      },
    },
  ],
  build: () => [
    projectFile("main", [
      assign("score", num(3)),
      forStmt("level", call("range", [num(1), num(4)]), [
        { id: sid(), kind: "augassign", target: name("score"), op: "+", value: name("level") },
      ]),
      print(fstr("Pygame pack demo: score=", name("score"))),
    ]),
    projectFile("game", [
      importStmt("pygame"),
      exprStmt(callOf(attr(name("pygame"), "init"), [])),
      assign("screen", callOf(attr(attr(name("pygame"), "display"), "set_mode"), [tuple(num(640), num(480))])),
      exprStmt(callOf(attr(attr(name("pygame"), "draw"), "rect"), [name("screen"), str("red"), tuple(num(100), num(100), num(80), num(60))])),
      exprStmt(callOf(attr(attr(name("pygame"), "display"), "flip"), [])),
      exprStmt(callOf(attr(name("pygame"), "quit"), [])),
    ]),
  ],
};

const packAutomation: TemplateDef = {
  id: "pack-automation-files-http",
  icon: "🗂️",
  category: "automation",
  pack: "automation",
  level: "beginner",
  minutes: 8,
  dependencies: ["requests>=2.31"],
  env: [],
  name: { en: "Files & HTTP Automation Pack", fa: "بسته خودکارسازی فایل و HTTP" },
  desc: {
    en: "A runnable filename demo plus automation.py that reads a text file, fetches a URL and writes a result file.",
    fa: "یک نمایش نام فایل اجرایی به‌همراه automation.py که فایل متنی می‌خواند، نشانی وب را می‌گیرد و فایل نتیجه را می‌نویسد.",
  },
  tags: ["automation", "files", "requests", "http", "pack"],
  tour: [
    {
      title: { en: "Read, fetch, write", fa: "بخوان، بگیر، بنویس" },
      body: {
        en: "Three blocks cover the automation loop: read a text file, fetch a URL with requests, and write text inside a safe with block.",
        fa: "سه بلوک چرخه خودکارسازی را پوشش می‌دهند: خواندن فایل متنی، گرفتن نشانی با requests و نوشتن متن داخل بلوک امن with.",
      },
    },
    {
      title: { en: "Only trusted URLs", fa: "فقط نشانی‌های مورد اعتماد" },
      body: {
        en: "requests can reach the internet. Only fetch addresses you trust, and keep tokens in .env — never in blocks.",
        fa: "بسته requests می‌تواند به اینترنت وصل شود. فقط به نشانی‌های مورد اعتماد وصل شو و توکن‌ها را در ‎.env‎ نگه دار — هرگز در بلوک‌ها.",
      },
    },
  ],
  build: () => [
    projectFile("main", [
      assign("names", list(str("notes.txt"), str("report.pdf"), str("data.csv"))),
      forStmt("name", name("names"), [print(fstr("Automation pack demo: ", name("name")))]),
    ]),
    projectFile("automation", [
      importStmt("requests"),
      fromImport("pathlib", ["Path"]),
      assign("notes", callOf(attr(callOf(name("Path"), [str("notes.txt")]), "read_text"), [], [{ name: "encoding", value: str("utf-8") }])),
      assign("response", attr(callOf(attr(name("requests"), "get"), [str("https://example.com")]), "text")),
      withStmt(
        callOf(name("open"), [str("output.txt"), str("w")], [{ name: "encoding", value: str("utf-8") }]),
        "f",
        [exprStmt(callOf(attr(name("f"), "write"), [name("response")]))],
      ),
    ]),
  ],
};

const packAi: TemplateDef = {
  id: "pack-ai-openai",
  icon: "🧠",
  category: "ai",
  pack: "ai",
  level: "intermediate",
  minutes: 10,
  dependencies: ["openai>=1.30", "python-dotenv>=1.0"],
  env: ["OPENAI_API_KEY", "OPENAI_BASE_URL", "OPENAI_MODEL"],
  name: { en: "AI Client Pack (OpenAI-compatible)", fa: "بسته کلاینت هوش مصنوعی (سازگار با OpenAI)" },
  desc: {
    en: "A safe offline demo plus ai_client.py with an OpenAI-compatible client and ask block; keys live only in .env.",
    fa: "یک نمایش آفلاین امن به‌همراه ai_client.py با کلاینت سازگار OpenAI و بلوک پرسش؛ کلیدها فقط در ‎.env‎ هستند.",
  },
  tags: ["ai", "openai", "dotenv", "secrets", "pack"],
  tour: [
    {
      title: { en: "No keys in blocks", fa: "هیچ کلیدی در بلوک‌ها نیست" },
      body: {
        en: "The AI client block only names OPENAI_API_KEY and OPENAI_BASE_URL. Real values go into a local .env file; exports contain only .env.example.",
        fa: "بلوک کلاینت هوش مصنوعی فقط نام OPENAI_API_KEY و OPENAI_BASE_URL را دارد. مقدار واقعی در فایل ‎.env‎ محلی می‌رود؛ خروجی فقط ‎.env.example‎ دارد.",
      },
    },
    {
      title: { en: "Ask block", fa: "بلوک پرسش" },
      body: {
        en: "The ask-AI expression calls chat.completions.create with a model from .env and returns the text answer for print or variables.",
        fa: "عبارت پرسش از هوش مصنوعی با مدلی از ‎.env‎ تابع chat.completions.create را صدا می‌زند و جواب متنی را برای چاپ یا متغیر برمی‌گرداند.",
      },
    },
  ],
  build: () => [
    projectFile("main", [
      assign("prompt", str("Say hello")),
      assign("mock_reply", fstr("[demo] You asked: ", name("prompt"))),
      print(name("mock_reply")),
    ]),
    projectFile("ai_client", [
      importStmt("os"),
      fromImport("dotenv", ["load_dotenv"]),
      fromImport("openai", ["OpenAI"]),
      exprStmt(call("load_dotenv", [])),
      assign(
        "client",
        callOf(name("OpenAI"), [], [
          { name: "api_key", value: envGet("OPENAI_API_KEY") },
          { name: "base_url", value: envGet("OPENAI_BASE_URL") },
        ]),
      ),
      assign("prompt", str("Say hello in one short sentence.")),
      assign("answer", aiAnswer("client", name("prompt"))),
      print(name("answer")),
    ]),
  ],
};

export const TEMPLATES: TemplateDef[] = [
  greeter, todo, guessing, dataReport, webApi, telegramBot, fileOrganizer,
  simpleWebsite, game2d, weatherDashboard,
  packWeb, packData, packBots, packGames, packAutomation, packAi,
];

/** Templates highlighted as v4 real projects with one-click customize. */
export const REAL_PROJECT_TEMPLATES = [
  "telegram-bot", "simple-website", "game-2d", "file-organizer", "weather-dashboard", "web-api",
] as const;

export function listTemplates(): TemplateSummary[] {
  return TEMPLATES.map(({ build: _build, ...meta }) => ({ ...meta }));
}

export function getTemplate(id: string): TemplateDef | undefined {
  return TEMPLATES.find((t) => t.id === id);
}

/** Creates a fresh ProjectIR from a template with new node ids. */
export function instantiateTemplate(id: string, projectName?: string, now = new Date().toISOString()): ProjectIR | null {
  const tpl = getTemplate(id);
  if (!tpl) return null;
  const project = createProjectIR(newProjectIRId(), (projectName ?? tpl.name.en).trim() || tpl.name.en, "blank", now);
  project.description = tpl.desc.en;
  project.tree = tpl.build();
  project.settings = {
    ...project.settings,
    dependencies: [...tpl.dependencies],
    ...(tpl.env?.length ? { env: [...tpl.env] } : {}),
  };
  project.updatedAt = now;
  return project;
}

export function templateCategoryName(cat: TemplateCategory, lang: "en" | "fa"): string {
  const map: Record<TemplateCategory, { en: string; fa: string }> = {
    start: { en: "First project", fa: "اولین پروژه" },
    cli: { en: "CLI tools", fa: "ابزار خط فرمان" },
    web: { en: "Web & APIs", fa: "وب و API" },
    bot: { en: "Bots", fa: "ربات‌ها" },
    data: { en: "Data", fa: "داده" },
    game: { en: "Games", fa: "بازی‌ها" },
    automation: { en: "Automation", fa: "خودکارسازی" },
    ai: { en: "AI", fa: "هوش مصنوعی" },
  };
  return map[cat][lang];
}

export function templateLevelName(level: TemplateLevel, lang: "en" | "fa"): string {
  if (lang === "fa") return level === "beginner" ? "مبتدی" : level === "intermediate" ? "متوسط" : "پیشرفته";
  return level === "beginner" ? "Beginner" : level === "intermediate" ? "Intermediate" : "Advanced";
}

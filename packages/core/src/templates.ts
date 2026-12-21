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

export type TemplateCategory = "start" | "cli" | "web" | "bot" | "data" | "game" | "automation";
export type TemplateLevel = "beginner" | "intermediate" | "expert";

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

export const TEMPLATES: TemplateDef[] = [greeter, todo, guessing, dataReport, webApi, telegramBot, fileOrganizer];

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
  project.settings = { ...project.settings, dependencies: [...tpl.dependencies] };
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
  };
  return map[cat][lang];
}

export function templateLevelName(level: TemplateLevel, lang: "en" | "fa"): string {
  if (lang === "fa") return level === "beginner" ? "مبتدی" : level === "intermediate" ? "متوسط" : "پیشرفته";
  return level === "beginner" ? "Beginner" : level === "intermediate" ? "Intermediate" : "Advanced";
}

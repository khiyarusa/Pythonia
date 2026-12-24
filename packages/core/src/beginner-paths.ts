// Stage 63 — five 3-minute beginner paths: real blocks, real automatic check,
// common mistake + fix, and a final challenge. EN/FA parity is tested.
import type { ProjectIR } from "./ir";
import { projectBlockCount, projectHasBlockKind } from "./curriculum";

export interface Bi { en: string; fa: string; }

export interface PathStep {
  title: Bi;
  body: Bi;
  /** Real Pythonia block type used in this step (verified by tests). */
  blockType: string;
}

export interface BeginnerPath {
  id: string;
  icon: string;
  title: Bi;
  goal: Bi;
  minutes: number;
  templateId?: string;
  requiredEvents: string[];
  minBlocks?: number;
  requiredBlockKinds?: string[];
  steps: PathStep[];
  commonMistake: Bi;
  solution: Bi;
  challenge: Bi;
}

export const BEGINNER_PATHS: readonly BeginnerPath[] = [
  {
    id: "first-app",
    icon: "🚀",
    minutes: 3,
    title: { en: "My first program", fa: "اولین برنامه‌ام" },
    goal: { en: "Build and run a tiny program that says hello.", fa: "یک برنامه کوچک بساز و اجرا کن که سلام می‌کند." },
    requiredEvents: ["run-program"],
    minBlocks: 1,
    requiredBlockKinds: ["expr"],
    steps: [
      {
        blockType: "py_print",
        title: { en: "1. Add a print block", fa: "۱. یک بلوک چاپ اضافه کن" },
        body: { en: "Drag the pink print block into main. Type any message you like in its text box.", fa: "بلوک صورتی چاپ را داخل main بکش. هر پیامی که دوست داری در جعبه متنش بنویس." },
      },
      {
        blockType: "py_assign",
        title: { en: "2. Store a word", fa: "۲. یک کلمه را نگه دار" },
        body: { en: "Add a set-variable block and name it message. Snap the text block onto it.", fa: "بلوک «متغیر بساز» را اضافه کن و اسمش را message بگذار. بلوک متن را به آن وصل کن." },
      },
      {
        blockType: "py_var",
        title: { en: "3. Show the variable", fa: "۳. متغیر را نشان بده" },
        body: { en: "Put a variable block inside print so the program shows your stored word.", fa: "بلوک متغیر را داخل چاپ بگذار تا برنامه کلمه ذخیره‌شده‌ات را نشان دهد." },
      },
      {
        blockType: "py_if",
        title: { en: "4. Run it", fa: "۴. اجرایش کن" },
        body: { en: "Press Run (or Ctrl+Enter). Watch the output, then change the message and run again.", fa: "دکمه اجرا را بزن (یا Ctrl+Enter). خروجی را ببین، بعد پیام را عوض کن و دوباره اجرا کن." },
      },
    ],
    commonMistake: { en: "Putting text inside quotes in the wrong place, so the print block shows nothing.", fa: "گذاشتن متن در جای اشتباه، طوری که بلوک چاپ چیزی نشان نمی‌دهد." },
    solution: { en: "Snap a text block directly into print's slot instead of typing into the block name.", fa: "بلوک متن را مستقیم داخل جای خالی چاپ بگذار، نه داخل اسم بلوک." },
    challenge: { en: "Ask for the user's name with the ask block and print a friendly greeting.", fa: "با بلوک بپرس اسم کاربر را بپرس و یک سلام دوستانه چاپ کن." },
  },
  {
    id: "telegram-bot",
    icon: "🤖",
    minutes: 3,
    templateId: "telegram-bot",
    title: { en: "Simple Telegram bot", fa: "ربات تلگرام ساده" },
    goal: { en: "See the real blocks behind a bot that answers a message.", fa: "بلوک‌های واقعی پشت رباتی که به پیام جواب می‌دهد را ببین." },
    requiredEvents: ["use-template"],
    requiredBlockKinds: ["expr"],
    steps: [
      {
        blockType: "py_bot_token",
        title: { en: "1. Read the bot token", fa: "۱. توکن ربات را بخوان" },
        body: { en: "The token block reads your bot secret from the .env file — never from a block.", fa: "بلوک توکن، رمز ربات را از فایل محیطی (.env) می‌خواند — هرگز از داخل بلوک." },
      },
      {
        blockType: "py_from_import",
        title: { en: "2. Import the bot tools", fa: "۲. ابزارهای ربات را وارد کن" },
        body: { en: "The import block brings in the Telegram library so the bot can talk to Telegram.", fa: "بلوک واردکردن کتابخانه تلگرام را می‌آورد تا ربات بتواند با تلگرام حرف بزند." },
      },
      {
        blockType: "py_bot_send",
        title: { en: "3. Send a reply", fa: "۳. یک جواب بفرست" },
        body: { en: "The send block answers a chat with a short message. Put it inside an if block to check the text.", fa: "بلوک ارسال با یک پیام کوتاه به گفتگو جواب می‌دهد. آن را داخل بلوک اگر بگذار تا متن را بررسی کند." },
      },
      {
        blockType: "py_if",
        title: { en: "4. Open the template", fa: "۴. قالب را باز کن" },
        body: { en: "Press Try this template to put the ready bot project in your studio, then look through its blocks.", fa: "دکمه امتحان این قالب را بزن تا پروژه آماده ربات در کارگاهت باز شود، بعد بلوک‌هایش را ببین." },
      },
    ],
    commonMistake: { en: "Pasting the bot token directly into a text block or sharing it in a screenshot.", fa: "چسباندن توکن ربات مستقیم داخل بلوک متن یا نشان‌دادنش در عکس." },
    solution: { en: "Keep secrets only in .env (use the .env.example file) and never in blocks or project files.", fa: "رمزها را فقط در ‎.env‎ نگه دار (از فایل ‎.env.example‎ استفاده کن) و هرگز در بلوک یا فایل پروژه نگذار." },
    challenge: { en: "Change the reply text and add a second if block for another command.", fa: "متن جواب را عوض کن و یک بلوک اگر دوم برای دستور دیگر اضافه کن." },
  },
  {
    id: "simple-website",
    icon: "🌐",
    minutes: 3,
    templateId: "simple-website",
    title: { en: "Simple website", fa: "سایت ساده" },
    goal: { en: "Build a one-page website maker with your own title and theme.", fa: "یک سازنده وب‌سایت تک‌صفحه‌ای با عنوان و رنگ خودت بساز." },
    requiredEvents: ["use-template"],
    requiredBlockKinds: ["assign", "expr"],
    steps: [
      {
        blockType: "py_assign",
        title: { en: "1. Store the title", fa: "۱. عنوان را ذخیره کن" },
        body: { en: "Two set-variable blocks hold SITE_TITLE and HEADLINE — change the words and the page follows.", fa: "دو بلوک «متغیر بساز» عنوان و تیتر را نگه می‌دارند — کلمه‌ها را عوض کن تا صفحه هم عوض شود." },
      },
      {
        blockType: "py_text",
        title: { en: "2. Pick a theme", fa: "۲. یک رنگ انتخاب کن" },
        body: { en: "The THEME text block chooses a page style like sunset. Snap in any short style name.", fa: "بلوک متن THEME یک سبک صفحه مثل sunset انتخاب می‌کند. هر نام سبک کوتاهی را داخلش بگذار." },
      },
      {
        blockType: "py_fstring",
        title: { en: "3. Print the page", fa: "۳. صفحه را چاپ کن" },
        body: { en: "Fill-text blocks put the title and theme inside the HTML the builder prints.", fa: "بلوک‌های پر کردن متن، عنوان و رنگ را داخل HTML ای می‌گذارند که سازنده چاپ می‌کند." },
      },
      {
        blockType: "py_print",
        title: { en: "4. Open and run", fa: "۴. باز کن و اجرا کن" },
        body: { en: "Press Try this template, change the title in the customize wizard, then Run to see the built page.", fa: "دکمه امتحان این قالب را بزن، عنوان را در جادوگر شخصی‌سازی عوض کن، بعد اجرا را بزن تا صفحه ساخته‌شده را ببینی." },
      },
    ],
    commonMistake: { en: "Editing the HTML print block by hand and forgetting the SITE_TITLE blocks.", fa: "دست‌کاری بلوک چاپ HTML و فراموش کردن بلوک‌های عنوان." },
    solution: { en: "Change SITE_TITLE, HEADLINE and THEME, or use the customize wizard so the code updates safely.", fa: "عنوان، تیتر و رنگ را عوض کن، یا از جادوگر شخصی‌سازی استفاده کن تا کد امن به‌روز شود." },
    challenge: { en: "Add a second sentence to HEADLINE and check the printed page parts.", fa: "یک جمله دوم به تیتر اضافه کن و بخش‌های صفحه چاپ‌شده را ببین." },
  },
  {
    id: "guessing-game",
    icon: "🎲",
    minutes: 3,
    templateId: "guessing",
    title: { en: "Guessing game", fa: "بازی حدس عدد" },
    goal: { en: "Build a game that picks a secret number and checks your guess.", fa: "بازی‌ای بساز که یک عدد پنهان انتخاب می‌کند و حدس تو را بررسی می‌کند." },
    requiredEvents: ["use-template"],
    requiredBlockKinds: ["if"],
    steps: [
      {
        blockType: "py_number",
        title: { en: "1. Pick a secret number", fa: "۱. یک عدد پنهان انتخاب کن" },
        body: { en: "A number block stores the secret (or use random to pick one). Keep it in a variable.", fa: "بلوک عدد، عدد پنهان را نگه می‌دارد (یا از random برای انتخاب استفاده کن). آن را در یک متغیر بگذار." },
      },
      {
        blockType: "py_input",
        title: { en: "2. Ask for a guess", fa: "۲. یک حدس بپرس" },
        body: { en: "The ask block reads what the player types. Turn it into a number before comparing.", fa: "بلوک بپرس آنچه بازیکن تایپ می‌کند را می‌خواند. قبل از مقایسه آن را به عدد تبدیل کن." },
      },
      {
        blockType: "py_ifelse",
        title: { en: "3. Check the guess", fa: "۳. حدس را بررسی کن" },
        body: { en: "Use if/else with compare blocks to say too high, too low, or you got it!", fa: "با اگر/وگرنه و بلوک مقایسه بگو خیلی زیاد، خیلی کم، یا درست حدس زدی!" },
      },
      {
        blockType: "py_print",
        title: { en: "4. Open the template", fa: "۴. قالب را باز کن" },
        body: { en: "Press Try this template to get the ready game, change the secret number and press Run.", fa: "دکمه امتحان این قالب را بزن تا بازی آماده را بگیری، عدد پنهان را عوض کن و اجرا را بزن." },
      },
    ],
    commonMistake: { en: "Comparing typed text with a number without using as-number first.", fa: "مقایسه متن تایپی با عدد بدون تبدیل به عدد." },
    solution: { en: "Snap the as-number block around the ask block before the compare block.", fa: "بلوک «به عدد» را دور بلوک بپرس بگذار، بعد داخل بلوک مقایسه." },
    challenge: { en: "Let the player guess again in a short loop until the number is right.", fa: "بگذار بازیکن در یک حلقه کوتاه دوباره حدس بزند تا عدد درست شود." },
  },
  {
    id: "file-work",
    icon: "📄",
    minutes: 3,
    templateId: "file-organizer",
    title: { en: "Work with files", fa: "کار با فایل" },
    goal: { en: "Plan where filenames should go, safely, without moving anything.", fa: "امن برنامه‌ریزی کن هر نام فایلی کجا باید برود، بدون جابه‌جا کردن چیزی." },
    requiredEvents: ["use-template"],
    requiredBlockKinds: ["functiondef"],
    steps: [
      {
        blockType: "py_method",
        title: { en: "1. Write a helper", fa: "۱. یک تابع کمکی بنویس" },
        body: { en: "The function block classify looks at one filename and returns the folder name for it.", fa: "بلوک تابع classify یک نام فایل را نگاه می‌کند و نام پوشه‌اش را برمی‌گرداند." },
      },
      {
        blockType: "py_if",
        title: { en: "2. Check the ending", fa: "۲. پسوند را بررسی کن" },
        body: { en: "If blocks check endswith values like .jpg or .pdf and return Pictures or Documents.", fa: "بلوک‌های اگر پسوندهایی مثل ‎.jpg‎ یا ‎.pdf‎ را بررسی می‌کنند و Pictures یا Documents برمی‌گردانند." },
      },
      {
        blockType: "py_for",
        title: { en: "3. Loop through the list", fa: "۳. روی فهرست تکرار کن" },
        body: { en: "A repeat-for-each block walks the files list and prints the plan for each item.", fa: "بلوک تکرار برای هر عضو روی فهرست فایل‌ها می‌رود و نقشه هر مورد را چاپ می‌کند." },
      },
      {
        blockType: "py_fstring",
        title: { en: "4. Open and run", fa: "۴. باز کن و اجرا کن" },
        body: { en: "Press Try this template to open the sorter, then Run — it only prints the plan, so it is safe.", fa: "دکمه امتحان این قالب را بزن تا مرتب‌کننده باز شود، بعد اجرا کن — فقط نقشه را چاپ می‌کند، پس امن است." },
      },
    ],
    commonMistake: { en: "Forgetting the final fallback return, so unknown file endings give nothing.", fa: "فراموش کردن برگرداندن حالت پیش‌فرض، طوری که پسوندهای ناشناخته چیزی برنمی‌گردانند." },
    solution: { en: "Keep the last return block Other at the bottom of classify so every file gets a folder.", fa: "بلوک برگرداندن Other را آخر تابع classify نگه دار تا هر فایل پوشه‌ای بگیرد." },
    challenge: { en: "Add a .mp3 rule that returns Music, then try a new filename in the list.", fa: "یک قانون ‎.mp3‎ اضافه کن که Music برمی‌گرداند، بعد یک نام فایل تازه در فهرست امتحان کن." },
  },
] as const;

export function findBeginnerPath(id: string): BeginnerPath | undefined {
  return BEGINNER_PATHS.find((p) => p.id === id);
}

export interface PathCheckContext {
  events: Record<string, string>;
  project?: ProjectIR | null;
  templateId?: string | null;
}

/** Real automatic check: progress events + actual latest project blocks/template. */
export function checkBeginnerPath(path: BeginnerPath, ctx: PathCheckContext): { ok: boolean; missing: string[] } {
  const missing: string[] = [];
  for (const event of path.requiredEvents) {
    if (!ctx.events[event]) missing.push(event);
  }
  if (path.templateId) {
    const usedTemplate = ctx.templateId === path.templateId || !!ctx.events[`use-template-${path.templateId}`] || (path.id === "simple-website" && !!ctx.events["use-template-website"]);
    if (!usedTemplate) missing.push(`template:${path.templateId}`);
  }
  if (path.minBlocks && projectBlockCount(ctx.project) < path.minBlocks) missing.push(`blocks>=${path.minBlocks}`);
  for (const kind of path.requiredBlockKinds ?? []) {
    if (!projectHasBlockKind(ctx.project, kind)) missing.push(`block:${kind}`);
  }
  return { ok: missing.length === 0, missing };
}

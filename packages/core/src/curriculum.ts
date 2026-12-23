// Stage 44: Persian-first quest curriculum — 24 quests from first steps to
// real projects, local-only rewards/streaks, check-my-work validators and
// certificate data. EN/FA parity is enforced by tests and i18n audit.
import { dependenciesOf } from "./packages";
import type { ProjectIR } from "./ir";

export interface Bi { en: string; fa: string; }

export interface CurriculumChapter {
  id: string;
  icon: string;
  title: Bi;
  subtitle: Bi;
}

export interface CurriculumTask {
  id: string;
  event: string;
  title: Bi;
  hint: Bi;
  xp: number;
  rule?: CheckRule;
  action?: "open-wizard" | "open-templates" | "open-learn" | "open-import" | "open-packages";
}

export type CheckRule =
  | { kind: "event" }
  | { kind: "has-file"; min?: number }
  | { kind: "min-blocks"; min: number }
  | { kind: "block-kind"; blockKind: string }
  | { kind: "dependency"; name: string }
  | { kind: "template"; id: string };

export interface CurriculumQuest {
  id: string;
  chapter: string;
  icon: string;
  xp: number;
  title: Bi;
  desc: Bi;
  tasks: CurriculumTask[];
}

export interface CheckContext {
  events: Record<string, string>;
  project?: ProjectIR | null;
  templateId?: string | null;
}

function walkBlocks(stmts: any[], out: any[] = []): any[] {
  for (const s of stmts ?? []) {
    out.push(s);
    if (Array.isArray(s.body)) walkBlocks(s.body, out);
    if (Array.isArray(s.orelse)) walkBlocks(s.orelse, out);
    if (Array.isArray(s.handlers)) for (const h of s.handlers) walkBlocks(h.body ?? [], out);
    if (Array.isArray(s.cases)) for (const c of s.cases) walkBlocks(c.body ?? [], out);
    if (s.finalbody) walkBlocks(s.finalbody, out);
  }
  return out;
}

export function projectBlockCount(project?: ProjectIR | null): number {
  if (!project) return 0;
  let count = 0;
  const walk = (nodes: any[]) => {
    for (const n of nodes ?? []) {
      if (n.kind === "file") count += walkBlocks(n.body ?? []).length;
      else walk(n.children ?? []);
    }
  };
  walk(project.tree);
  return count;
}

export function projectFileCount(project?: ProjectIR | null): number {
  if (!project) return 0;
  let count = 0;
  const walk = (nodes: any[]) => {
    for (const n of nodes ?? []) {
      if (n.kind === "file") count += 1;
      else walk(n.children ?? []);
    }
  };
  walk(project.tree);
  return count;
}

export function projectHasBlockKind(project: ProjectIR | null | undefined, kind: string): boolean {
  if (!project) return false;
  let found = false;
  const walk = (nodes: any[]) => {
    for (const n of nodes ?? []) {
      if (n.kind === "file" && walkBlocks(n.body ?? []).some((s) => s.kind === kind)) found = true;
      else walk(n.children ?? []);
    }
  };
  walk(project.tree);
  return found;
}

export function checkRule(rule: CheckRule | undefined, task: CurriculumTask, ctx: CheckContext): boolean {
  if (!rule) return !!ctx.events[task.event];
  switch (rule.kind) {
    case "event": return !!ctx.events[task.event];
    case "has-file": return projectFileCount(ctx.project) >= (rule.min ?? 1);
    case "min-blocks": return projectBlockCount(ctx.project) >= rule.min;
    case "block-kind": return projectHasBlockKind(ctx.project, rule.blockKind);
    case "dependency": return !!ctx.project && dependenciesOf(ctx.project).includes(rule.name);
    case "template": return (ctx.templateId ?? ctx.events[`use-template:${rule.id}`] ?? "").includes(rule.id) || !!ctx.events[`use-template-${rule.id}`] || !!ctx.events["use-template"];
    default: return false;
  }
}

export const CHAPTERS: readonly CurriculumChapter[] = [
  { id: "start", icon: "🌱", title: { en: "First steps", fa: "قدم‌های اول" }, subtitle: { en: "Make a project and say hello to Python.", fa: "یک پروژه بساز و به پایتون سلام کن." } },
  { id: "blocks", icon: "🧩", title: { en: "Block power", fa: "قدرت بلوک‌ها" }, subtitle: { en: "Variables, choices and loops.", fa: "متغیرها، تصمیم‌ها و حلقه‌ها." } },
  { id: "tools", icon: "🛠️", title: { en: "Studio tools", fa: "ابزارهای کارگاه" }, subtitle: { en: "Problems, code, files and sharing.", fa: "مشکل‌ها، کد، فایل‌ها و هم‌رسانی." } },
  { id: "real", icon: "🚀", title: { en: "Real projects", fa: "پروژه‌های واقعی" }, subtitle: { en: "Bot, website, game and automation.", fa: "ربات، وب‌سایت، بازی و خودکارسازی." } },
  { id: "master", icon: "🏆", title: { en: "Pythonia master", fa: "استاد پایتونیا" }, subtitle: { en: "Packages, data, tests and certificates.", fa: "بسته‌ها، داده، تست و گواهی‌نامه." } },
] as const;

const t = (id: string, event: string, en: string, fa: string, hintEn: string, hintFa: string, xp: number, rule?: CheckRule, action?: CurriculumTask["action"]): CurriculumTask => ({
  id, event, xp, rule, action,
  title: { en, fa }, hint: { en: hintEn, fa: hintFa },
});

export const CURRICULUM: readonly CurriculumQuest[] = [
  // ---- chapter: start (4) ----
  { id: "q-hello", chapter: "start", icon: "👋", xp: 30,
    title: { en: "Say hello", fa: "سلام کن" }, desc: { en: "Create your very first project.", fa: "اولین پروژه‌ات را بساز." },
    tasks: [t("hello-create", "create-project", "Create a project", "یک پروژه بساز", "Press Start building and pick a name.", "دکمه شروع ساختن را بزن و یک اسم انتخاب کن.", 30, { kind: "event" }, "open-wizard")] },
  { id: "q-drawer-tour", chapter: "start", icon: "🎓", xp: 40,
    title: { en: "Follow a living tutorial", fa: "یک آموزش زنده را دنبال کن" }, desc: { en: "Watch the ghost cursor and finish a tutorial.", fa: "نشانگر شبح را ببین و یک آموزش را تمام کن." },
    tasks: [
      t("tour-open", "open-tutorial", "Open a tutorial", "یک آموزش را باز کن", "Use the 🎓 Tutorial button in the workspace.", "دکمه 🎓 آموزش را در کارگاه بزن.", 15),
      t("tour-finish", "complete-tutorial", "Finish the tutorial", "آموزش را تمام کن", "Go all the way to Finish.", "تا دکمه پایان پیش برو.", 25),
    ] },
  { id: "q-first-block", chapter: "start", icon: "🧱", xp: 40,
    title: { en: "First block", fa: "اولین بلوک" }, desc: { en: "Snap a real block into a file.", fa: "یک بلوک واقعی را داخل فایل بچسبان." },
    tasks: [
      t("block-add", "add-block", "Add a block", "یک بلوک اضافه کن", "Open Files and add a block or file.", "فایل‌ها را باز کن و بلوک یا فایل اضافه کن.", 15),
      t("block-present", "check-block", "Have a block in your project", "یک بلوک در پروژه داشته باش", "Press Check my work after snapping a block.", "بعد از چسباندن بلوک دکمه بررسی کارم را بزن.", 25, { kind: "min-blocks", min: 1 }),
    ] },
  { id: "q-first-run", chapter: "start", icon: "▶️", xp: 50,
    title: { en: "Run it!", fa: "اجرایش کن!" }, desc: { en: "Run your program and see real output.", fa: "برنامه‌ات را اجرا کن و خروجی واقعی ببین." },
    tasks: [
      t("run-once", "run-program", "Press Run", "دکمه اجرا را بزن", "Open the Run panel and press Run.", "پنل اجرا را باز کن و دکمه اجرا را بزن.", 30),
      t("run-tutorial", "complete-tutorial", "Finish a tutorial", "یک آموزش را تمام کن", "The first tutorial includes Run.", "آموزش اول شامل اجرا است.", 20),
    ] },

  // ---- chapter: blocks (5) ----
  { id: "q-text", chapter: "blocks", icon: "🔤", xp: 50,
    title: { en: "Words and numbers", fa: "کلمه‌ها و عددها" }, desc: { en: "Edit blocks to change what your program says.", fa: "بلوک‌ها را عوض کن تا برنامه‌ات چیز دیگری بگوید." },
    tasks: [
      t("text-edit", "edit-blocks", "Change a block", "یک بلوک را عوض کن", "Save changes in the workspace.", "تغییرات را در کارگاه ذخیره کن.", 25),
      t("text-block", "check-edit", "Make your program original", "برنامه‌ات را متفاوت کن", "Press Check my work.", "دکمه بررسی کارم را بزن.", 25, { kind: "min-blocks", min: 1 }),
    ] },
  { id: "q-files", chapter: "blocks", icon: "📁", xp: 55,
    title: { en: "Folders and files", fa: "پوشه‌ها و فایل‌ها" }, desc: { en: "Add another Python file to your project.", fa: "یک فایل پایتون دیگر به پروژه‌ات اضافه کن." },
    tasks: [
      t("files-add", "add-file", "Add a file", "یک فایل اضافه کن", "Open Files → Add file.", "فایل‌ها → افزودن فایل.", 25),
      t("files-count", "check-files", "Have two files", "دو فایل داشته باش", "Press Check my work.", "دکمه بررسی کارم را بزن.", 30, { kind: "has-file", min: 2 }),
    ] },
  { id: "q-choice", chapter: "blocks", icon: "🔀", xp: 60,
    title: { en: "Make a choice", fa: "یک انتخاب بساز" }, desc: { en: "Use an if block so your program decides.", fa: "از بلوک اگر استفاده کن تا برنامه‌ات تصمیم بگیرد." },
    tasks: [
      t("choice-block", "check-if", "Add an if block", "یک بلوک اگر اضافه کن", "Search for 'if' and add it, then Check my work.", "کلمه if را جستجو و اضافه کن، بعد بررسی کارم را بزن.", 35, { kind: "block-kind", blockKind: "if" }),
      t("choice-edit", "edit-blocks", "Change your program", "برنامه‌ات را تغییر بده", "Edit any block.", "هر بلوکی را ویرایش کن.", 25),
    ] },
  { id: "q-loop", chapter: "blocks", icon: "🔁", xp: 60,
    title: { en: "Repeat and repeat", fa: "تکرار و تکرار" }, desc: { en: "Use a for loop to do something many times.", fa: "از حلقه for استفاده کن تا کاری چند بار انجام شود." },
    tasks: [
      t("loop-block", "check-for", "Add a for loop", "یک حلقه for اضافه کن", "Search 'for' and snap it on the canvas.", "کلمه for را جستجو و روی بوم بچسبان.", 35, { kind: "block-kind", blockKind: "for" }),
      t("loop-run", "run-program", "Run it again", "دوباره اجرا کن", "Press Run.", "دکمه اجرا را بزن.", 25),
    ] },
  { id: "q-fix", chapter: "blocks", icon: "🛠️", xp: 60,
    title: { en: "Fix a problem", fa: "یک مشکل را درست کن" }, desc: { en: "Use the friendly fix button.", fa: "از دکمه دوستانه رفع استفاده کن." },
    tasks: [
      t("fix-once", "fix-problem", "Fix one problem", "یک مشکل را رفع کن", "Click a fix button in the problems panel.", "دکمه رفع را در پنل مشکل‌ها بزن.", 35),
      t("fix-tutorial", "complete-tutorial", "Finish a tutorial", "یک آموزش را تمام کن", "Try the fix-a-problem tutorial.", "آموزش رفع مشکل را امتحان کن.", 25),
    ] },

  // ---- chapter: tools (5) ----
  { id: "q-code", chapter: "tools", icon: "🐍", xp: 55,
    title: { en: "Peek at the Python", fa: "نگاهی به پایتون بینداز" }, desc: { en: "Open the code drawer and see real code.", fa: "پنل کد را باز کن و کد واقعی را ببین." },
    tasks: [t("code-open", "open-code-drawer", "Open the Code panel", "پنل کد را باز کن", "Press 🐍 Code on the canvas.", "دکمه 🐍 کد را روی بوم بزن.", 25, { kind: "event" })],
  },
  { id: "q-share", chapter: "tools", icon: "🔗", xp: 60,
    title: { en: "Share your work", fa: "کارت را هم‌رسانی کن" }, desc: { en: "Export the exact project or make a share link.", fa: "پروژه را خروجی بگیر یا لینک هم‌رسانی بساز." },
    tasks: [
      t("share-export", "export-project", "Export the project", "پروژه را خروجی بگیر", "Press Export on the toolbar.", "دکمه خروجی را روی نوار ابزار بزن.", 30),
      t("share-link", "share-project", "Share a link", "یک لینک هم‌رسانی کن", "Open More tools → Share.", "ابزارهای بیشتر → هم‌رسانی.", 30),
    ] },
  { id: "q-version", chapter: "tools", icon: "🕰️", xp: 55,
    title: { en: "Save a version", fa: "یک نسخه ذخیره کن" }, desc: { en: "Keep a safe snapshot you can restore.", fa: "یک نسخه امن نگه دار تا بتوانی برگردانی." },
    tasks: [t("version-save", "save-version", "Save a snapshot", "یک نسخه ذخیره کن", "Open History and press Save.", "تاریخچه را باز کن و ذخیره را بزن.", 30)],
  },
  { id: "q-import", chapter: "tools", icon: "📥", xp: 70,
    title: { en: "Bring existing Python", fa: "پایتون آماده را بیاور" }, desc: { en: "Import a real .py file into blocks.", fa: "یک فایل واقعی ‎.py‎ را به بلوک‎ها وارد کن." },
    tasks: [t("import-py", "import-python", "Import Python code", "کد پایتون را وارد کن", "Use Import on Home.", "از خانه گزینه ورود را بزن.", 35)],
  },
  { id: "q-library", chapter: "tools", icon: "📦", xp: 70,
    title: { en: "Add a library", fa: "یک کتابخانه اضافه کن" }, desc: { en: "Pick a package your project needs.", fa: "بسته‌ای را که پروژه‌ات لازم دارد انتخاب کن." },
    tasks: [
      t("lib-add", "add-package", "Add a package", "یک بسته اضافه کن", "Open Packages from More tools.", "از ابزارهای بیشتر بسته‌ها را باز کن.", 35),
      t("lib-dep", "check-requests", "Use a real package", "از یک بسته واقعی استفاده کن", "Add requests, then Check my work.", "requests را اضافه کن، بعد بررسی کارم را بزن.", 35, { kind: "dependency", name: "requests" }),
    ] },

  // ---- chapter: real (6) ----
  { id: "q-telegram", chapter: "real", icon: "🤖", xp: 90,
    title: { en: "Telegram bot", fa: "ربات تلگرام" }, desc: { en: "Customize and run a Telegram bot project.", fa: "یک پروژه ربات تلگرام را شخصی‌سازی و اجرا کن." },
    tasks: [
      t("tg-template", "use-template-telegram-bot", "Start the bot template", "قالب ربات را شروع کن", "Templates → Telegram bot.", "قالب‌ها → ربات تلگرام.", 45),
      t("tg-run", "run-program", "Run the bot", "ربات را اجرا کن", "Press Run.", "دکمه اجرا را بزن.", 45),
    ] },
  { id: "q-website", chapter: "real", icon: "🌐", xp: 90,
    title: { en: "Simple website", fa: "وب‌سایت ساده" }, desc: { en: "Build a little site with your own title.", fa: "یک سایت کوچک با عنوان خودت بساز." },
    tasks: [
      t("web-template", "use-template-website", "Start the website template", "قالب وب‌سایت را شروع کن", "Templates → Simple website.", "قالب‌ها → وب‌سایت ساده.", 45),
      t("web-run", "run-program", "Run the website", "وب‌سایت را اجرا کن", "Press Run.", "دکمه اجرا را بزن.", 45),
    ] },
  { id: "q-game", chapter: "real", icon: "🎮", xp: 95,
    title: { en: "2D game", fa: "بازی دوبعدی" }, desc: { en: "Make and run a tiny 2D game.", fa: "یک بازی کوچک دوبعدی بساز و اجرا کن." },
    tasks: [
      t("game-template", "use-template-game", "Start the game template", "قالب بازی را شروع کن", "Templates → 2D game.", "قالب‌ها → بازی دوبعدی.", 45),
      t("game-run", "run-program", "Play your game", "بازی‌ات را اجرا کن", "Press Run.", "دکمه اجرا را بزن.", 50),
    ] },
  { id: "q-automation", chapter: "real", icon: "🗂️", xp: 90,
    title: { en: "File automation", fa: "خودکارسازی فایل" }, desc: { en: "Organize files with a Python helper.", fa: "با یک کمک‌کننده پایتونی فایل‌ها را مرتب کن." },
    tasks: [
      t("auto-template", "use-template-automation", "Start the automation template", "قالب خودکارسازی را شروع کن", "Templates → File automation.", "قالب‌ها → خودکارسازی فایل.", 45),
      t("auto-run", "run-program", "Run the helper", "کمک‌کننده را اجرا کن", "Press Run.", "دکمه اجرا را بزن.", 45),
    ] },
  { id: "q-weather", chapter: "real", icon: "🌦️", xp: 85,
    title: { en: "Weather dashboard", fa: "داشبورد آب‌وهوا" }, desc: { en: "Explore the weather template project.", fa: "پروژه قالب آب‌وهوا را کشف کن." },
    tasks: [
      t("weather-template", "use-template-weather", "Start the weather template", "قالب آب‌وهوا را شروع کن", "Templates → Weather dashboard.", "قالب‌ها → داشبورد آب‌وهوا.", 45),
      t("weather-run", "run-program", "Run the dashboard", "داشبورد را اجرا کن", "Press Run.", "دکمه اجرا را بزن.", 40),
    ] },
  { id: "q-customize", chapter: "real", icon: "🎨", xp: 85,
    title: { en: "Make it yours", fa: "از خودت بساز" }, desc: { en: "Use the one-click customize wizard.", fa: "از جادوگر شخصی‌سازی یک‌کلیکی استفاده کن." },
    tasks: [t("customize-once", "customize-template", "Customize a template", "یک قالب را شخصی‌سازی کن", "Pick a template and change its name or theme.", "یک قالب انتخاب کن و اسم یا رنگش را عوض کن.", 45)],
  },

  // ---- chapter: master (4) ----
  { id: "q-packs", chapter: "master", icon: "🛡️", xp: 100,
    title: { en: "Trusted library packs", fa: "بسته‌های کتابخانه مطمئن" }, desc: { en: "Install a curated pack in one click.", fa: "یک بسته گلچین‌شده را با یک کلیک نصب کن." },
    tasks: [
      t("pack-install", "install-pack", "Install a pack", "یک بسته نصب کن", "Open Marketplace and press Install.", "بازار را باز کن و نصب را بزن.", 50),
      t("pack-verify", "verify-pack", "Verify a signed pack", "یک بسته امضاشده را بررسی کن", "Paste a signed pack code.", "کد بسته امضاشده را وارد کن.", 50),
    ] },
  { id: "q-data", chapter: "master", icon: "🗄️", xp: 95,
    title: { en: "Design data", fa: "طراحی داده" }, desc: { en: "Design a table with the data designer.", fa: "با طراح داده یک جدول طراحی کن." },
    tasks: [t("data-design", "design-data", "Design a table", "یک جدول طراحی کن", "Open Data from More tools.", "از ابزارهای بیشتر داده را باز کن.", 45)],
  },
  { id: "q-tests", chapter: "master", icon: "✅", xp: 100,
    title: { en: "Test your program", fa: "برنامه‌ات را تست کن" }, desc: { en: "Run automated tests inside Pythonia.", fa: "تست‌های خودکار را داخل پایتونیا اجرا کن." },
    tasks: [
      t("tests-run", "run-tests", "Run the test panel", "پنل تست را اجرا کن", "More tools → Tests.", "ابزارهای بیشتر → تست‌ها.", 50),
      t("tests-share", "export-project", "Export a complete project", "یک پروژه کامل خروجی بگیر", "Press Export.", "دکمه خروجی را بزن.", 50),
    ] },
  { id: "q-certificate", chapter: "master", icon: "🎖️", xp: 120,
    title: { en: "Your certificate", fa: "گواهی‌نامه تو" }, desc: { en: "Finish quests and download your certificate image.", fa: "مأموریت‌ها را تمام کن و تصویر گواهی‌نامه‌ات را دانلود کن." },
    tasks: [
      t("cert-quests", "complete-quests", "Complete 6 quests", "۶ مأموریت را تمام کن", "Finish any six quests.", "هر شش مأموریت را تمام کن.", 60),
      t("cert-export", "export-project", "Share a finished project", "یک پروژه تمام‌شده را هم‌رسانی کن", "Export or share your project.", "پروژه‌ات را خروجی بگیر یا هم‌رسانی کن.", 60),
    ] },
] as const;

export function validateCurriculum(list: readonly CurriculumQuest[] = CURRICULUM): { ok: boolean; errors: string[]; count: number } {
  const errors: string[] = [];
  if (list.length < 20) errors.push(`need at least 20 quests, got ${list.length}`);
  const ids = new Set<string>();
  const chapterIds = new Set(CHAPTERS.map((c) => c.id));
  for (const q of list) {
    if (ids.has(q.id)) errors.push(`duplicate quest id: ${q.id}`);
    ids.add(q.id);
    if (!chapterIds.has(q.chapter)) errors.push(`${q.id}: unknown chapter ${q.chapter}`);
    if (!q.title.en.trim() || !q.title.fa.trim() || !/[\u0600-\u06FF]/.test(q.title.fa)) errors.push(`${q.id}: title EN/FA missing`);
    if (!q.desc.en.trim() || !q.desc.fa.trim() || !/[\u0600-\u06FF]/.test(q.desc.fa)) errors.push(`${q.id}: desc EN/FA missing`);
    if (!(q.xp > 0)) errors.push(`${q.id}: xp must be positive`);
    if (!q.tasks.length) errors.push(`${q.id}: no tasks`);
    for (const task of q.tasks) {
      if (!task.title.en.trim() || !task.title.fa.trim() || !/[\u0600-\u06FF]/.test(task.title.fa)) errors.push(`${q.id}/${task.id}: title`);
      if (!task.hint.en.trim() || !task.hint.fa.trim() || !/[\u0600-\u06FF]/.test(task.hint.fa)) errors.push(`${q.id}/${task.id}: hint`);
      if (!(task.xp > 0)) errors.push(`${q.id}/${task.id}: xp`);
    }
  }
  for (const c of CHAPTERS) {
    if (!list.some((q) => q.chapter === c.id)) errors.push(`chapter ${c.id} has no quests`);
  }
  return { ok: errors.length === 0, errors, count: list.length };
}

export function questById(id: string): CurriculumQuest | null {
  return CURRICULUM.find((q) => q.id === id) ?? null;
}

export interface TaskState { task: CurriculumTask; done: boolean; }

export function evaluateQuest(quest: CurriculumQuest, ctx: CheckContext): { done: number; total: number; percent: number; completed: boolean; states: TaskState[]; xpEarned: number } {
  const states = quest.tasks.map((task) => ({ task, done: checkRule(task.rule, task, ctx) }));
  const done = states.filter((s) => s.done).length;
  const total = quest.tasks.length;
  const xpEarned = states.filter((s) => s.done).reduce((a, s) => a + s.task.xp, 0);
  return { done, total, percent: total ? Math.round((done / total) * 100) : 0, completed: done === total, states, xpEarned };
}

export interface CurriculumSummary {
  quests: Array<{ quest: CurriculumQuest; done: number; total: number; percent: number; completed: boolean; xpEarned: number; states: TaskState[] }>;
  completedQuests: number;
  totalQuests: number;
  earnedXp: number;
  maxXp: number;
  streakDays: number;
  badges: string[];
  chapterProgress: Record<string, { done: number; total: number }>;
}

function dayKey(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function computeStreak(events: Record<string, string>, now: Date = new Date()): number {
  const days = new Set<string>();
  for (const iso of Object.values(events)) {
    const d = new Date(iso);
    if (!Number.isNaN(d.getTime())) days.add(dayKey(d));
  }
  if (days.size === 0) return 0;
  let streak = 0;
  const cursor = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  if (!days.has(dayKey(cursor))) cursor.setUTCDate(cursor.getUTCDate() - 1);
  while (days.has(dayKey(cursor))) {
    streak += 1;
    cursor.setUTCDate(cursor.getUTCDate() - 1);
  }
  return streak;
}

export function summarizeCurriculum(events: Record<string, string>, project?: ProjectIR | null, templateId?: string | null, now: Date = new Date()): CurriculumSummary {
  const ctx: CheckContext = { events, project, templateId };
  const quests = CURRICULUM.map((quest) => {
    const ev = evaluateQuest(quest, ctx);
    return { quest, done: ev.done, total: ev.total, percent: ev.percent, completed: ev.completed, xpEarned: ev.xpEarned, states: ev.states };
  });
  const completedQuests = quests.filter((q) => q.completed).length;
  const earnedXp = quests.reduce((a, q) => a + q.xpEarned, 0);
  const maxXp = quests.reduce((a, q) => a + q.quest.tasks.reduce((b, task) => b + task.xp, 0), 0);
  const streakDays = computeStreak(events, now);
  const badges: string[] = [];
  if (completedQuests >= 1) badges.push("first-quest");
  if (completedQuests >= 6) badges.push("six-quests");
  if (completedQuests >= 12) badges.push("halfway");
  if (completedQuests >= 20) badges.push("twenty-quests");
  if (streakDays >= 3) badges.push("streak-3");
  if (streakDays >= 7) badges.push("streak-7");
  const chapterProgress: Record<string, { done: number; total: number }> = {};
  for (const c of CHAPTERS) {
    const list = quests.filter((q) => q.quest.chapter === c.id);
    chapterProgress[c.id] = { done: list.filter((q) => q.completed).length, total: list.length };
  }
  return { quests, completedQuests, totalQuests: quests.length, earnedXp, maxXp, streakDays, badges, chapterProgress };
}

export interface CertificateModel {
  name: string;
  lang: "en" | "fa";
  questsDone: number;
  totalQuests: number;
  xp: number;
  streak: number;
  issuedAt: string;
  title: string;
  body: string;
  signature: string;
}

export function certificateModel(input: { name: string; lang: "en" | "fa"; summary: CurriculumSummary; issuedAt?: string }): CertificateModel {
  const { name, lang, summary } = input;
  const issuedAt = input.issuedAt ?? new Date().toISOString();
  const cleanName = (name || (lang === "fa" ? "دانش‌آموز پایتونیا" : "Pythonia Learner")).slice(0, 60);
  return lang === "fa"
    ? {
        name: cleanName, lang, questsDone: summary.completedQuests, totalQuests: summary.totalQuests,
        xp: summary.earnedXp, streak: summary.streakDays, issuedAt,
        title: "گواهی‌نامه پایتونیا",
        body: `این گواهی به ${cleanName} به خاطر تمام کردن ${summary.completedQuests} مأموریت و جمع‌آوری ${summary.earnedXp} امتیاز تجربه اهدا می‌شود.`,
        signature: "تیم پایتونیا",
      }
    : {
        name: cleanName, lang, questsDone: summary.completedQuests, totalQuests: summary.totalQuests,
        xp: summary.earnedXp, streak: summary.streakDays, issuedAt,
        title: "Pythonia Certificate",
        body: `Awarded to ${cleanName} for completing ${summary.completedQuests} quests and earning ${summary.earnedXp} XP.`,
        signature: "The Pythonia Team",
      };
}

function escapeXml(s: string): string {
  return s.replace(/[<>&'"]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", "'": "&apos;", '"': "&quot;" }[c] as string));
}

export function certificateSvg(model: CertificateModel): string {
  const rtl = model.lang === "fa";
  const font = rtl ? "Vazirmatn, Tahoma, sans-serif" : "Georgia, serif";
  const dir = rtl ? "rtl" : "ltr";
  const anchor = rtl ? "end" : "start";
  const x = rtl ? 900 : 100;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="700" viewBox="0 0 1000 700">
  <defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f6f1ff"/><stop offset="1" stop-color="#fff7ea"/></linearGradient></defs>
  <rect width="1000" height="700" fill="url(#bg)"/>
  <rect x="28" y="28" width="944" height="644" rx="28" fill="none" stroke="#7c5cff" stroke-width="6"/>
  <rect x="44" y="44" width="912" height="612" rx="20" fill="none" stroke="#f0b429" stroke-width="2"/>
  <g font-family="${font}" direction="${dir}" text-anchor="${anchor}">
    <text x="${x}" y="140" font-size="44" font-weight="800" fill="#2d2438">${escapeXml(model.title)}</text>
    <text x="${x}" y="210" font-size="24" fill="#5c526e">${escapeXml(model.body)}</text>
    <text x="${x}" y="320" font-size="34" font-weight="800" fill="#7c5cff">${escapeXml(model.name)}</text>
    <text x="${x}" y="400" font-size="22" fill="#2d2438">${rtl ? "مأموریت‌ها" : "Quests"}: ${model.questsDone}/${model.totalQuests}</text>
    <text x="${x}" y="440" font-size="22" fill="#2d2438">XP: ${model.xp}</text>
    <text x="${x}" y="480" font-size="22" fill="#2d2438">${rtl ? "روزهای پیوسته" : "Day streak"}: ${model.streak}</text>
    <text x="${x}" y="570" font-size="20" fill="#5c526e">${escapeXml(model.issuedAt.slice(0, 10))}</text>
    <text x="${x}" y="610" font-size="20" font-weight="700" fill="#2d2438">${escapeXml(model.signature)}</text>
  </g>
</svg>`;
}

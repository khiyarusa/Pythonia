// Curated third-party package catalog and project dependency helpers.
// Pure TypeScript (safe to bundle in the UI); venv/pip execution lives in packages-manager.ts.

import type { ProjectIR } from "./ir";

export type PackageCategory = "web" | "data" | "bots" | "games" | "tools" | "testing" | "media" | "ai";

export interface PackageInfo {
  id: string;
  pip: string;
  version: string;
  category: PackageCategory;
  name: { en: string; fa: string };
  summary: { en: string; fa: string };
  size: "small" | "medium" | "large";
  warning?: { en: string; fa: string };
  example?: string;
}

export const PACKAGE_CATEGORIES: Array<{ id: PackageCategory; name: { en: string; fa: string } }> = [
  { id: "web", name: { en: "Web & APIs", fa: "وب و API" } },
  { id: "data", name: { en: "Data & Numbers", fa: "داده و اعداد" } },
  { id: "bots", name: { en: "Bots", fa: "ربات‌ها" } },
  { id: "games", name: { en: "Games & Pictures", fa: "بازی و تصویر" } },
  { id: "ai", name: { en: "AI helpers", fa: "کمک‌کننده‌های هوش مصنوعی" } },
  { id: "tools", name: { en: "Helpers", fa: "ابزارها" } },
  { id: "testing", name: { en: "Testing", fa: "آزمون" } },
];

export const PACKAGE_CATALOG: PackageInfo[] = [
  {
    id: "requests",
    pip: "requests",
    version: ">=2.31",
    category: "web",
    name: { en: "requests", fa: "requests" },
    summary: {
      en: "Fetch web pages and talk to web APIs easily.",
      fa: "صفحه‌های وب را بگیر و راحت با APIهای وب حرف بزن.",
    },
    size: "small",
    warning: {
      en: "This package can connect to the internet. Only call trusted addresses.",
      fa: "این بسته می‌تواند به اینترنت وصل شود. فقط به نشانی‌های مورد اعتماد وصل شو.",
    },
    example: 'requests.get("https://example.com")',
  },
  {
    id: "flask",
    pip: "flask",
    version: ">=3.0",
    category: "web",
    name: { en: "Flask", fa: "Flask" },
    summary: {
      en: "Build small websites and web APIs with routes.",
      fa: "با مسیرها، وب‌سایت‌ها و APIهای کوچک بساز.",
    },
    size: "medium",
    warning: {
      en: "A web server listens for visitors. Don't share your private files or secrets through it.",
      fa: "سرور وب منتظر بازدیدکننده‌ها می‌ماند. فایل‌ها یا اطلاعات خصوصی‌ات را از طریق آن به اشتراک نگذار.",
    },
    example: "Flask(__name__)",
  },
  {
    id: "fastapi",
    pip: "fastapi",
    version: ">=0.110",
    category: "web",
    name: { en: "FastAPI", fa: "FastAPI" },
    summary: {
      en: "Modern, fast web APIs with automatic docs.",
      fa: "APIهای وب مدرن و سریع با مستندات خودکار.",
    },
    size: "medium",
    example: "FastAPI()",
  },
  {
    id: "python-telegram-bot",
    pip: "python-telegram-bot",
    version: ">=21.0",
    category: "bots",
    name: { en: "Telegram Bot", fa: "ربات تلگرام" },
    summary: {
      en: "Build Telegram bots that reply to messages.",
      fa: "ربات‌های تلگرامی بساز که به پیام‌ها جواب می‌دهند.",
    },
    size: "medium",
    warning: {
      en: "You'll need a bot token from Telegram. Keep it in .env and never paste it into blocks or project files.",
      fa: "به یک توکن ربات از تلگرام نیاز داری. آن را در ‎.env‎ نگه دار و هرگز داخل بلوک‌ها یا فایل پروژه نگذار.",
    },
    example: "Application.builder().token(...).build()",
  },
  {
    id: "rich",
    pip: "rich",
    version: ">=13.7",
    category: "tools",
    name: { en: "Rich", fa: "Rich" },
    summary: {
      en: "Beautiful colors, tables and progress bars in the console.",
      fa: "رنگ‌ها، جدول‌ها و نوارهای پیشرفت زیبا در کنسول.",
    },
    size: "small",
    example: 'rich.print("[bold green]Hello![/]")',
  },
  {
    id: "python-dotenv",
    pip: "python-dotenv",
    version: ">=1.0",
    category: "tools",
    name: { en: "python-dotenv", fa: "python-dotenv" },
    summary: {
      en: "Load settings and secrets from a .env file safely.",
      fa: "تنظیمات و اطلاعات حساس را با خیال راحت از فایل ‎.env‎ بخوان.",
    },
    size: "small",
    warning: {
      en: "Never commit your real .env file. Pythonia projects only export .env.example by convention — keep real secrets out of blocks.",
      fa: "فایل ‎.env‎ واقعی را هرگز منتشر نکن. پروژه‌های پایتونیا فقط ‎.env.example‎ را خروجی می‌دهند — اطلاعات حساس را بیرون از بلوک‌ها نگه دار.",
    },
    example: 'load_dotenv(); os.getenv("TOKEN")',
  },
  {
    id: "pandas",
    pip: "pandas",
    version: ">=2.2",
    category: "data",
    name: { en: "pandas", fa: "pandas" },
    summary: {
      en: "Work with tables of data like spreadsheets.",
      fa: "با جدول‌های داده مثل صفحه‌گسترده کار کن.",
    },
    size: "large",
    warning: {
      en: "Large download (tens of megabytes). Make sure you have disk space and a good connection.",
      fa: "دانلود حجیم (چند ده مگابایت). مطمئن شو فضای دیسک و اینترنت خوب داری.",
    },
    example: "pandas.DataFrame(data)",
  },
  {
    id: "matplotlib",
    pip: "matplotlib",
    version: ">=3.8",
    category: "data",
    name: { en: "Matplotlib", fa: "Matplotlib" },
    summary: {
      en: "Draw charts and plots from your data.",
      fa: "از داده‌هایت نمودار و شکل بکش.",
    },
    size: "large",
    warning: {
      en: "Large download. Plot windows open as desktop windows; close them to let your program finish.",
      fa: "دانلود حجیم. پنجره نمودار به‌صورت پنجره دسکتاپ باز می‌شود؛ برای تمام شدن برنامه ببندش.",
    },
    example: "plt.plot([1, 2, 3])\nplt.show()",
  },
  {
    id: "discord.py",
    pip: "discord.py",
    version: ">=2.3",
    category: "bots",
    name: { en: "discord.py", fa: "discord.py" },
    summary: {
      en: "Build Discord bots that reply in servers.",
      fa: "ربات‌های دیسکورد بساز که در سرورها جواب می‌دهند.",
    },
    size: "medium",
    warning: {
      en: "You'll need a Discord bot token. Keep it in .env and never paste it into blocks or project files.",
      fa: "به توکن ربات دیسکورد نیاز داری. آن را در ‎.env‎ نگه دار و هرگز داخل بلوک‌ها یا فایل پروژه نگذار.",
    },
    example: "discord.Client()",
  },
  {
    id: "openai",
    pip: "openai",
    version: ">=1.30",
    category: "ai",
    name: { en: "OpenAI-compatible client", fa: "کلاینت سازگار با OpenAI" },
    summary: {
      en: "Talk to OpenAI and compatible AI endpoints from Python.",
      fa: "از پایتون با OpenAI و سرویس‌های سازگار هوش مصنوعی حرف بزن.",
    },
    size: "medium",
    warning: {
      en: "API calls can cost money and send your prompt to a remote service. Keep OPENAI_API_KEY in .env — never in blocks or project files.",
      fa: "تماس‌های API ممکن است هزینه داشته باشند و پرامپت را به سرویس بیرونی بفرستند. کلید OPENAI_API_KEY را در ‎.env‎ نگه دار — هرگز داخل بلوک‌ها یا فایل پروژه نگذار.",
    },
    example: "OpenAI(api_key=os.getenv(\"OPENAI_API_KEY\"))",
  },
  {
    id: "numpy",
    pip: "numpy",
    version: ">=1.26",
    category: "data",
    name: { en: "NumPy", fa: "NumPy" },
    summary: {
      en: "Fast numbers, arrays and math for data projects.",
      fa: "اعداد، آرایه‌ها و ریاضی سریع برای پروژه‌های داده.",
    },
    size: "large",
    example: "numpy.array([1, 2, 3])",
  },
  {
    id: "pygame",
    pip: "pygame",
    version: ">=2.5",
    category: "games",
    name: { en: "Pygame", fa: "Pygame" },
    summary: {
      en: "Make 2D games with pictures, sound and keyboard control.",
      fa: "بازی‌های دوبعدی با تصویر، صدا و کنترل کیبورد بساز.",
    },
    size: "medium",
    example: "pygame.display.set_mode((800, 600))",
  },
  {
    id: "pillow",
    pip: "pillow",
    version: ">=10.0",
    category: "games",
    name: { en: "Pillow (PIL)", fa: "Pillow (PIL)" },
    summary: {
      en: "Open, resize, draw and save pictures.",
      fa: "تصویرها را باز کن، تغییر اندازه بده، بکش و ذخیره کن.",
    },
    size: "medium",
    example: 'Image.open("photo.png")',
  },
  {
    id: "pytest",
    pip: "pytest",
    version: ">=8.0",
    category: "testing",
    name: { en: "pytest", fa: "pytest" },
    summary: {
      en: "Write and run automatic tests for your functions.",
      fa: "برای تابع‌هایت آزمون‌های خودکار بنویس و اجرا کن.",
    },
    size: "small",
    warning: {
      en: "Tests run code automatically. Only run tests from projects you trust.",
      fa: "آزمون‌ها کد را خودکار اجرا می‌کنند. فقط آزمون‌های پروژه‌های مورد اعتمادت را اجرا کن.",
    },
    example: "def test_add(): assert add(1, 2) == 3",
  },
];

export function packageById(id: string): PackageInfo | undefined {
  return PACKAGE_CATALOG.find((p) => p.id === id || p.pip === id);
}

export function requirementFor(pkg: PackageInfo): string {
  return `${pkg.pip}${pkg.version}`;
}

export function parseRequirementName(spec: string): string {
  const m = spec.trim().match(/^([A-Za-z0-9_.\-]+)/);
  return (m?.[1] ?? spec).toLowerCase().replace(/[-_.]+/g, "-");
}

const REQUIREMENT_RE = /^[A-Za-z0-9][A-Za-z0-9_.\-]*(\[[A-Za-z0-9_,.\-\s]+\])?((==|>=|<=|~=|!=|>|<)[A-Za-z0-9_.*+\-]+)?$/;

export function isValidRequirement(spec: string): boolean {
  const s = spec.trim();
  if (!s || s.length > 120) return false;
  if (/[;&|`$(){}<>\n\r]/.test(s.replace(/[<>=!~]=?[A-Za-z0-9_.*+\-]+/g, ""))) return false;
  return REQUIREMENT_RE.test(s);
}

export function normalizeDependencies(list: string[] | undefined): { ok: boolean; dependencies: string[]; invalid: string[] } {
  const deps: string[] = [];
  const invalid: string[] = [];
  const seen = new Set<string>();
  for (const raw of list ?? []) {
    const spec = String(raw ?? "").trim();
    if (!spec) continue;
    if (!isValidRequirement(spec)) {
      invalid.push(spec);
      continue;
    }
    const key = parseRequirementName(spec);
    if (seen.has(key)) continue;
    seen.add(key);
    deps.push(spec);
  }
  return { ok: invalid.length === 0, dependencies: deps, invalid };
}

export function dependenciesOf(project: ProjectIR): string[] {
  return normalizeDependencies(project.settings?.dependencies ?? []).dependencies;
}

export function withDependencies(project: ProjectIR, raw: string[]): ProjectIR {
  const { dependencies, invalid } = normalizeDependencies(raw);
  if (invalid.length > 0) return project;
  return {
    ...project,
    settings: { ...project.settings, dependencies },
    updatedAt: new Date().toISOString(),
  };
}

export function hasPackage(project: ProjectIR, pkg: PackageInfo): boolean {
  const target = parseRequirementName(pkg.pip);
  return dependenciesOf(project).some((d) => parseRequirementName(d) === target);
}

export function addPackage(project: ProjectIR, pkg: PackageInfo): ProjectIR {
  if (hasPackage(project, pkg)) return project;
  return withDependencies(project, [...dependenciesOf(project), requirementFor(pkg)]);
}

export function removePackage(project: ProjectIR, pkg: PackageInfo): ProjectIR {
  const target = parseRequirementName(pkg.pip);
  return withDependencies(
    project,
    dependenciesOf(project).filter((d) => parseRequirementName(d) !== target),
  );
}

export function searchCatalog(query: string): PackageInfo[] {
  const q = query.trim().toLowerCase();
  if (!q) return PACKAGE_CATALOG;
  return PACKAGE_CATALOG.filter((p) => {
    return [p.id, p.pip, p.name.en, p.name.fa, p.summary.en, p.summary.fa, p.category, p.example ?? ""]
      .some((s) => s.toLowerCase().includes(q));
  });
}

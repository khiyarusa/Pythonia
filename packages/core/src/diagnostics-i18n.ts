// Plain-language EN/FA explanations for validator diagnostics.
import type { Diagnostic } from "./validator";

export interface DiagnosticText {
  title: string;
  detail: string;
}

const fill = (template: string, params: Record<string, string> = {}) =>
  template.replace(/\{(\w+)\}/g, (_, k) => params[k] ?? `{${k}}`);

export const DIAGNOSTIC_TEMPLATES: Record<string, { en: [string, string]; fa: [string, string] }> = {
  "invalid-name": {
    en: [
      "Invalid Python name “{name}”",
      "“{name}” can’t be used as a Python {kind} name. Use letters, numbers and underscores, and don’t start with a number.",
    ],
    fa: [
      "نام پایتونی نامعتبر «{name}»",
      "«{name}» نمی‌تواند نام یک {kind} در پایتون باشد. از حروف، عدد و زیرخط استفاده کن و با عدد شروع نکن.",
    ],
  },
  "duplicate-name": {
    en: [
      "Two blocks share the name “{name}”",
      "Two {kind} blocks in the same place are both called “{name}”. Give one a different name so exported files don’t collide.",
    ],
    fa: [
      "دو بلوک نام «{name}» دارند",
      "دو بلوک {kind} در یک جا هر دو «{name}» نام دارند. یکی را تغییر نام بده تا فایل‌های خروجی با هم تداخل نکنند.",
    ],
  },
  "keyword-name": {
    en: [
      "“{name}” is reserved by Python",
      "Python uses “{name}” as a keyword, so it can’t be a {kind} name. Pick a slightly different name.",
    ],
    fa: [
      "«{name}» در پایتون رزرو شده است",
      "پایتون از «{name}» به‌عنوان کلمه کلیدی استفاده می‌کند، پس نمی‌تواند نام {kind} باشد. نام کمی متفاوتی انتخاب کن.",
    ],
  },
  "reserved-name": {
    en: [
      "“__init__” is created automatically",
      "Packages get their own __init__.py file automatically. Pick a different name for this {kind}.",
    ],
    fa: [
      "«__init__» خودکار ساخته می‌شود",
      "بسته‌ها فایل __init__.py خودشان را خودکار دریافت می‌کنند. برای این {kind} نام دیگری انتخاب کن.",
    ],
  },
  "missing-module": {
    en: [
      "Import target “{module}” was not found",
      "This import points to “{module}”, but no matching file or folder exists in your project yet. Create it or remove the import.",
    ],
    fa: [
      "مقصد import یعنی «{module}» پیدا نشد",
      "این import به «{module}» اشاره می‌کند، اما هنوز فایل یا پوشه‌ای با این نام در پروژه‌ات نیست. بسازش یا import را حذف کن.",
    ],
  },
  "invalid-relative-import": {
    en: [
      "Relative import goes too far up",
      "This relative import climbs higher than the top of your project. Check the number of dots or use a full import.",
    ],
    fa: [
      "import نسبی بیش از حد بالا می‌رود",
      "این import نسبی از بالاترین پوشه پروژه هم بالاتر می‌رود. تعداد نقطه‌ها را بررسی کن یا از import کامل استفاده کن.",
    ],
  },
  "missing-symbol": {
    en: [
      "“{module}” doesn’t define “{name}”",
      "The file “{module}” doesn’t seem to define “{name}”. It may be a typo, or the name is defined inside raw code.",
    ],
    fa: [
      "«{module}» چیزی به نام «{name}» ندارد",
      "به نظر می‌رسد فایل «{module}» «{name}» را تعریف نکرده است. شاید غلط املایی باشد یا در کد خام تعریف شده باشد.",
    ],
  },
  "circular-import": {
    en: [
      "Circular import loop",
      "{path} — these files import each other in a loop, so Python can get confused when starting. Remove one import to break the loop.",
    ],
    fa: [
      "حلقه import چرخشی",
      "{path} — این فایل‌ها در یک حلقه همدیگر را import می‌کنند و پایتون هنگام شروع گیج می‌شود. با حذف یک import حلقه را بشکن.",
    ],
  },
  "missing-entry": {
    en: [
      "Start file “{entry}” is missing",
      "The project is set to start from “{entry}”, but that file isn’t in the tree anymore. Pick an existing file as the start file.",
    ],
    fa: [
      "فایل شروع «{entry}» پیدا نشد",
      "پروژه تنظیم شده از «{entry}» شروع کند، اما این فایل دیگر در درخت نیست. یک فایل موجود را به‌عنوان فایل شروع انتخاب کن.",
    ],
  },
  "no-files": {
    en: [
      "No Python files yet",
      "This project has no File blocks yet. Add a file so it can be exported and run.",
    ],
    fa: [
      "هنوز فایل پایتونی نداری",
      "این پروژه هنوز بلوک فایل ندارد. یک فایل اضافه کن تا بتواند خروجی بگیرد و اجرا شود.",
    ],
  },
  "duplicate-definition": {
    en: [
      "“{name}” is defined more than once",
      "“{name}” is defined twice in the same scope. The later definition replaces the earlier one, so only the last one will be used.",
    ],
    fa: [
      "«{name}» بیش از یک بار تعریف شده است",
      "«{name}» دو بار در یک محدوده تعریف شده است. تعریف دوم جای اولی را می‌گیرد و فقط آخری استفاده می‌شود.",
    ],
  },
  "duplicate-parameter": {
    en: [
      "Parameter “{name}” is repeated",
      "The parameter “{name}” appears more than once in this function. Each parameter needs a different name.",
    ],
    fa: [
      "پارامتر «{name}» تکراری است",
      "پارامتر «{name}» بیش از یک بار در این تابع آمده است. هر پارامتر باید نام متفاوتی داشته باشد.",
    ],
  },
  "unsupported-schema": {
    en: [
      "Unsupported project version",
      "This project was saved by a different version of Pythonia (schema {version}). Update the app or open a different project.",
    ],
    fa: [
      "نسخه پروژه پشتیبانی نمی‌شود",
      "این پروژه با نسخه دیگری از پایتونیا ذخیره شده است (طرح‌واره {version}). برنامه را به‌روز کن یا پروژه دیگری باز کن.",
    ],
  },
  "invalid-ir": {
    en: [
      "Some block data is damaged",
      "Part of this project file contains block data Pythonia can’t read. Open a backup or import the Python file again to rebuild those blocks.",
    ],
    fa: [
      "بخشی از داده‌های بلوک‌ها آسیب دیده است",
      "بخشی از این فایل پروژه داده‌ای دارد که پایتونیا نمی‌تواند بخواند. یک نسخه پشتیبان باز کن یا فایل پایتون را دوباره import کن تا بلوک‌ها ساخته شوند.",
    ],
  },
};

const KIND_FA: Record<string, string> = {
  folder: "پوشه",
  package: "بسته",
  file: "فایل",
  function: "تابع",
  class: "کلاس",
  parameter: "پارامتر",
};

export function diagnosticText(d: Diagnostic, lang: "en" | "fa"): DiagnosticText {
  const tpl = DIAGNOSTIC_TEMPLATES[d.code] ?? {
    en: ["Project problem", "Something needs attention in this project."],
    fa: ["مشکل در پروژه", "چیزی در این پروژه نیاز به بررسی دارد."],
  };
  const params = { ...(d.params ?? {}) };
  if (lang === "fa" && params.kind) params.kind = KIND_FA[params.kind] ?? params.kind;
  const [title, detail] = tpl[lang];
  return { title: fill(title, params), detail: fill(detail, params) };
}

export function fixLabel(d: Diagnostic, lang: "en" | "fa"): string | null {
  if (!d.fix) return null;
  return lang === "fa" ? d.fix.labelFa : d.fix.labelEn;
}

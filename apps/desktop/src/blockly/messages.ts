// Localized metadata for Pythonia's Blockly blocks and toolbox families.

export type BlockFamily = "data" | "modules" | "text" | "flow" | "io" | "raw";
export type BlockLang = "en" | "fa";

export interface FamilyMeta {
  id: BlockFamily;
  name: string;
  colour: string;
}

export interface BlockMeta {
  type: string;
  family: BlockFamily;
  name: string;
  desc: string;
}

const FAMILIES: Record<BlockLang, Array<{ id: BlockFamily; name: string; colour: string }>> = {
  en: [
    { id: "data", name: "Data", colour: "#7fe0b0" },
    { id: "modules", name: "Modules & Imports", colour: "#b9a7ff" },
    { id: "text", name: "Text & Numbers", colour: "#ffd36e" },
    { id: "flow", name: "Flow", colour: "#ffb37c" },
    { id: "io", name: "Input & Output", colour: "#ff9fc7" },
    { id: "raw", name: "Raw Code", colour: "#c9ced8" },
  ],
  fa: [
    { id: "data", name: "داده‌ها", colour: "#7fe0b0" },
    { id: "modules", name: "ماژول‌ها و import", colour: "#b9a7ff" },
    { id: "text", name: "متن و عدد", colour: "#ffd36e" },
    { id: "flow", name: "روال کار", colour: "#ffb37c" },
    { id: "io", name: "ورودی و خروجی", colour: "#ff9fc7" },
    { id: "raw", name: "کد خام", colour: "#c9ced8" },
  ],
};

export function familyMeta(lang: BlockLang): FamilyMeta[] {
  return FAMILIES[lang];
}

const BLOCK_NAMES: Record<BlockLang, Record<string, { name: string; desc: string }>> = {
  en: {
    py_print: { name: "print", desc: "Show a value on the screen." },
    py_input: { name: "ask", desc: "Ask the user to type something; gives text." },
    py_assign: { name: "set variable", desc: "Store a value in a variable." },
    py_var: { name: "variable", desc: "Read the value of a variable." },
    py_text: { name: "text", desc: "A piece of text (string)." },
    py_number: { name: "number", desc: "A number: whole or decimal." },
    py_bool: { name: "true / false", desc: "A yes/no value." },
    py_math: { name: "math", desc: "Add, subtract, multiply or divide numbers." },
    py_compare: { name: "compare", desc: "Compare two values; gives true or false." },
    py_list: { name: "number list", desc: "A list of numbers, separated by commas." },
    py_if: { name: "if", desc: "Run the blocks inside only when the condition is true." },
    py_for: { name: "repeat for each", desc: "Run the body once for every item in a list." },
    py_while: { name: "repeat while", desc: "Keep repeating while the condition is true." },
    py_return: { name: "return", desc: "Give a value back and finish the function." },
    py_raw: { name: "raw Python code", desc: "Any Python statements, kept exactly as written." },
    py_raw_expr: { name: "raw expression", desc: "Any Python expression, kept exactly as written." },
    py_import: { name: "import module", desc: "Bring another file or library into this file." },
    py_from_import: { name: "from module import names", desc: "Bring chosen names from another module." },
  },
  fa: {
    py_print: { name: "چاپ کن", desc: "یک مقدار را روی صفحه نشان بده." },
    py_input: { name: "بپرس", desc: "از کاربر چیزی بپرس؛ متن برمی‌گرداند." },
    py_assign: { name: "متغیر بساز", desc: "یک مقدار را در متغیر ذخیره کن." },
    py_var: { name: "متغیر", desc: "مقدار یک متغیر را بخوان." },
    py_text: { name: "متن", desc: "یک تکه متن (رشته)." },
    py_number: { name: "عدد", desc: "یک عدد: صحیح یا اعشاری." },
    py_bool: { name: "درست / نادرست", desc: "یک مقدار بله/خیر." },
    py_math: { name: "محاسبه", desc: "اعداد را جمع، تفریق، ضرب یا تقسیم کن." },
    py_compare: { name: "مقایسه", desc: "دو مقدار را مقایسه کن؛ درست یا نادرست می‌دهد." },
    py_list: { name: "لیست اعداد", desc: "لیستی از اعداد که با ویرگول جدا شده‌اند." },
    py_if: { name: "اگر", desc: "بلوک‌های داخل را فقط وقتی شرط درست است اجرا کن." },
    py_for: { name: "برای هر عضو تکرار کن", desc: "برای هر عضو لیست، بلوک‌های داخل را یک بار اجرا کن." },
    py_while: { name: "تا وقتی تکرار کن", desc: "تا وقتی شرط درست است تکرار کن." },
    py_return: { name: "برگردان", desc: "یک مقدار برگردان و تابع را تمام کن." },
    py_raw: { name: "کد خام پایتون", desc: "هر دستور پایتون، دقیقاً همان‌طور که نوشته شده." },
    py_raw_expr: { name: "عبارت خام", desc: "هر عبارت پایتون، دقیقاً همان‌طور که نوشته شده." },
    py_import: { name: "import ماژول", desc: "یک فایل یا کتابخانه دیگر را به این فایل بیاور." },
    py_from_import: { name: "از ماژول نام‌ها را import کن", desc: "نام‌های انتخاب‌شده را از ماژول دیگری بیاور." },
  },
};

const BLOCK_FAMILY: Record<string, BlockFamily> = {
  py_print: "io",
  py_input: "io",
  py_assign: "data",
  py_var: "data",
  py_list: "data",
  py_text: "text",
  py_number: "text",
  py_bool: "text",
  py_math: "text",
  py_compare: "text",
  py_if: "flow",
  py_for: "flow",
  py_while: "flow",
  py_return: "flow",
  py_raw: "raw",
  py_raw_expr: "raw",
  py_import: "modules",
  py_from_import: "modules",
};

export function blockMeta(lang: BlockLang): BlockMeta[] {
  return Object.keys(BLOCK_FAMILY).map((type) => ({
    type,
    family: BLOCK_FAMILY[type],
    name: BLOCK_NAMES[lang][type].name,
    desc: BLOCK_NAMES[lang][type].desc,
  }));
}

export const BLOCK_MESSAGES: Record<BlockLang, Record<string, any>> = {
  en: {
    print: "print %1",
    assign: "set %1 to %2",
    varName: "name",
    var: "variable %1",
    text: "text %1",
    number: "number %1",
    bool: "value %1",
    math: "%1 %2 %3",
    compare: "%1 %2 %3",
    list: "number list %1",
    if: "if %1",
    ifBody: "do %1",
    for: "for each %1 in %2",
    forBody: "do %1",
    while: "while %1",
    whileBody: "do %1",
    return: "return %1",
    input: "ask %1",
    raw: "Raw Python code",
    rawExpr: "raw expr %1",
    importMod: "import %1",
    fromImport: "from %1 import %2",
    trueLabel: "true",
    falseLabel: "false",
    opsMath: [["+", "+"], ["-", "−"], ["*", "×"], ["/", "÷"], ["//", "whole ÷"], ["%", "remainder"], ["**", "power"]],
    opsCompare: [["==", "="], ["!=", "≠"], ["<", "<"], [">", ">"], ["<=", "≤"], [">=", "≥"]],
  },
  fa: {
    print: "چاپ کن %1",
    assign: "%1 را برابر بگذار با %2",
    varName: "نام",
    var: "متغیر %1",
    text: "متن %1",
    number: "عدد %1",
    bool: "مقدار %1",
    math: "%1 %2 %3",
    compare: "%1 %2 %3",
    list: "لیست اعداد %1",
    if: "اگر %1",
    ifBody: "انجام بده %1",
    for: "برای هر %1 در %2",
    forBody: "انجام بده %1",
    while: "تا وقتی %1",
    whileBody: "انجام بده %1",
    return: "برگردان %1",
    input: "بپرس %1",
    raw: "کد خام پایتون",
    rawExpr: "عبارت خام %1",
    importMod: "import %1",
    fromImport: "از %1 این‌ها را import کن: %2",
    trueLabel: "درست",
    falseLabel: "نادرست",
    opsMath: [["+", "+"], ["-", "−"], ["*", "×"], ["/", "÷"], ["//", "تقسیم صحیح"], ["%", "باقیمانده"], ["**", "توان"]],
    opsCompare: [["==", "="], ["!=", "≠"], ["<", "<"], [">", ">"], ["<=", "≤"], [">=", "≥"]],
  },
};

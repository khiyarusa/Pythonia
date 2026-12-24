// Stage 64 — fast bilingual block search with plain-language synonyms.
// Users can type "چاپ کن", "show text", "loop", "اگر" and find the real block.
import { blockMeta, familyMeta, type BlockLang, type BlockMeta } from "./messages";

export interface BlockSearchResult extends BlockMeta {
  familyName: string;
  score: number;
}

const SYNONYMS: Record<string, string[]> = {
  py_print: ["چاپ کن", "چاپ", "نشان بده", "show", "say", "write", "display", "output", "سلام", "hello"],
  py_input: ["بپرس", "سوال", "پرسیدن", "ask", "question", "read input", "type"],
  py_assign: ["متغیر", "جعبه", "ذخیره", "store", "set", "variable", "remember"],
  py_var: ["مقدار متغیر", "variable value", "use variable", "خواندن متغیر"],
  py_list: ["لیست", "فهرست", "آرایه", "array", "items", "numbers"],
  py_augassign: ["اضافه کن", "کم کن", "add", "increase", "decrease", "plus", "minus", "counter"],
  py_if: ["اگر", "شرط", "if", "condition", "decide", "check"],
  py_ifelse: ["اگر وگرنه", "انتخاب", "if else", "choice", "either", "branch"],
  py_for: ["تکرار", "حلقه", "برای هر", "repeat", "loop", "each", "every"],
  py_while: ["تا وقتی", "حلقه شرطی", "while", "until", "keep going"],
  py_math: ["ریاضی", "حساب", "محاسبه", "calculate", "add numbers", "sum", "multiply"],
  py_compare: ["مقایسه", "برابر", "بزرگتر", "compare", "equal", "bigger", "smaller"],
  py_text: ["متن", "جمله", "کلمه", "string", "words", "sentence", "text"],
  py_number: ["عدد", "رقم", "number", "digit", "count"],
  py_bool: ["درست", "غلط", "true", "false", "yes no"],
  py_fstring: ["پر کردن متن", "قالب متن", "fill text", "template text", "format", "f-string"],
  py_join: ["چسباندن متن", "join", "combine text", "concat", "glue"],
  py_bot_send: ["ربات", "تلگرام", "پیام", "bot", "telegram", "send message", "reply"],
  py_bot_token: ["توکن", "رمز ربات", "token", "secret", "bot key"],
  py_web_app: ["سایت", "وب", "برنامه وب", "website", "web app", "server", "fastapi", "flask"],
  py_web_route: ["مسیر وب", "آدرس", "route", "url", "page", "endpoint"],
  py_game_init: ["بازی", "game", "start game", "pygame"],
  py_game_window: ["پنجره بازی", "game window", "screen"],
  py_file_read: ["خواندن فایل", "فایل", "read file", "open file", "text file"],
  py_file_write: ["نوشتن فایل", "ذخیره فایل", "write file", "save file"],
  py_with: ["با فایل", "with", "open safely", "close file"],
  py_import: ["وارد کردن", "کتابخانه", "import", "library", "package"],
  py_from_import: ["از کتابخانه", "from import", "bring in"],
  py_class: ["کلاس", "الگو", "class", "blueprint", "object"],
  py_method: ["تابع", "کار", "function", "def", "action", "method"],
  py_return: ["برگرداندن", "نتیجه", "return", "answer back", "give back"],
  py_assert: ["بررسی", "تست", "assert", "test", "check true"],
  py_env_get: ["رمز", "تنظیمات مخفی", "env", "secret key", "environment variable"],
  py_pd_csv: ["جدول", "داده", "csv", "table", "data", "pandas"],
  py_plot: ["نمودار", "گراف", "chart", "plot", "graph"],
};

function norm(v: string): string {
  return v
    .toLowerCase()
    .replace(/[ي]/g, "ی")
    .replace(/[ك]/g, "ک")
    .replace(/[\u200c\u200f\u200e]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const STARTER_TYPES = ["py_print", "py_assign", "py_if", "py_for", "py_text"];

// Contract: searchBlocks(query, lang, limit)
// requires: query any string (empty, Persian, mixed, 500 chars, regex chars)
// ensures:  never throws; empty/whitespace query returns a small curated
//           starter set (never the whole catalog); results are real blocks
//           from blockMeta(lang) only; synonym matches rank below exact name
//           matches (exact name = 100, exact synonym = 95, startsWith = 80);
//           no duplicates; deterministic order for same query/lang/catalog;
//           <=50ms for the full catalog on the CI profile.
export function searchBlocks(query: string, lang: BlockLang, limit = 8): BlockSearchResult[] {
  const q = norm(typeof query === "string" ? query : "");
  const fams = familyMeta(lang);
  if (!q) {
    const metas = blockMeta(lang);
    const starters = STARTER_TYPES
      .map((type) => metas.find((m) => m.type === type))
      .filter((m): m is BlockMeta => !!m)
      .map((b) => ({ ...b, familyName: fams.find((f) => f.id === b.family)?.name ?? "", score: 10 }));
    return starters.slice(0, Math.max(0, Math.min(limit, 8)));
  }
  const out: BlockSearchResult[] = [];
  for (const b of blockMeta(lang)) {
    const familyName = fams.find((f) => f.id === b.family)?.name ?? "";
    const fields = [b.name, b.desc, b.type, familyName].map(norm);
    const syns = (SYNONYMS[b.type] ?? []).map(norm);
    let score = 0;
    if (fields.some((f) => f === q)) score = 100;
    else if (fields.some((f) => f.startsWith(q))) score = 80;
    else if (fields.some((f) => f.includes(q))) score = 60;
    if (syns.some((s) => s === q)) score = Math.max(score, 95);
    else if (syns.some((s) => s.includes(q) || q.includes(s))) score = Math.max(score, 75);
    if (score > 0) out.push({ ...b, familyName, score });
  }
  out.sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));
  return out.slice(0, limit);
}

// Stage 73 (v7): contextual right-rail tips engine (docs/121 §5).
// Pure selection: no DOM/Date/random reads. Tips are bilingual (fa/en) and
// carry at most 3 tips and at most 3 actions in total.

export interface LocalizedText {
  en: string;
  fa: string;
}

export interface TipAction {
  id: string;
  label: LocalizedText;
}

export interface Tip {
  id: string;
  kind: "error" | "tutorial" | "selection" | "discovery";
  rank: number;
  title: LocalizedText;
  body: LocalizedText;
  example?: { code: string; note: LocalizedText };
  actions: TipAction[];
  requiresBlock?: string;
  requiresFile?: boolean;
}

export interface TipsContext {
  language: "en" | "fa" | "es";
  selection?: { blockType: string; name: LocalizedText; desc: LocalizedText; example: LocalizedText } | null;
  error?: { id: string; title: LocalizedText; detail: LocalizedText; fixable?: boolean } | null;
  tutorial?: { step: number; active: boolean } | null;
  canvasEmpty: boolean;
  hasFile: boolean;
  hasRun?: boolean;
  android?: boolean;
  dismissed?: string[];
  availableBlockTypes?: string[];
}

export interface TipsResult {
  tips: Tip[];
  actionCount: number;
  contextKey: string;
}

// Contract: tipContextKey(context)
// requires: any context shape (invalid fields ignored/coerced).
// ensures:  deterministic string; two selections with the same relevant
//           state (block, error, tutorial step, emptiness, run, android,
//           file presence) get the same key; dismissal storage keyed by it.
export function tipContextKey(ctx: TipsContext): string {
  return JSON.stringify({
    block: ctx.selection?.blockType ?? null,
    error: ctx.error?.id ?? null,
    tutorial: ctx.tutorial?.active ? ctx.tutorial.step : null,
    canvasEmpty: !!ctx.canvasEmpty,
    hasFile: !!ctx.hasFile,
    hasRun: !!ctx.hasRun,
    android: !!ctx.android,
  });
}

function tutorialTip(step: number): Tip {
  const s = Math.max(0, Math.min(3, Math.floor(Number.isFinite(step) ? step : 0)));
  const titles: LocalizedText[] = [
    { en: "First project · step 1 of 4", fa: "اولین پروژه · قدم ۱ از ۴" },
    { en: "First project · step 2 of 4", fa: "اولین پروژه · قدم ۲ از ۴" },
    { en: "First project · step 3 of 4", fa: "اولین پروژه · قدم ۳ از ۴" },
    { en: "First project · step 4 of 4", fa: "اولین پروژه · قدم ۴ از ۴" },
  ];
  const bodies: LocalizedText[] = [
    { en: "Add your first block, then run it to see real Python work.", fa: "اولین بلوک را اضافه کن، بعد اجرایش کن تا پایتون واقعی را ببینی." },
    { en: "Press Run and wait for the message. If something breaks, Pythonia explains it in plain words.", fa: "اجرا را بزن و منتظر پیام بمان. اگر چیزی خراب شد، پایتونیا با زبان ساده توضیح می‌دهد." },
    { en: "Change the message in the guide card, then look at the code change with it.", fa: "پیام را در کارت راهنما عوض کن و تغییر کد را همراه‌اش ببین." },
    { en: "Finish the guide and celebrate. Your project is saved on this device.", fa: "راهنما را تمام کن و جشن بگیر. پروژه‌ات روی همین دستگاه ذخیره شده است." },
  ];
  const mainActionIds = ["add-first-block", "run", "focus-guide", "finish-guide"];
  const mainActionLabels: LocalizedText[] = [
    { en: "Add my first block", fa: "اولین بلوکم را اضافه کن" },
    { en: "Run my program", fa: "برنامه‌ام را اجرا کن" },
    { en: "Show the guide", fa: "راهنما را نشان بده" },
    { en: "Finish the guide", fa: "راهنما را تمام کن" },
  ];
  const skipAction: TipAction = { id: "skip-guide", label: { en: "Skip for now", fa: "فعلاً رد کن" } };
  return {
    id: `tutorial-step-${s}`,
    kind: "tutorial",
    rank: 1,
    title: titles[s],
    body: bodies[s],
    actions: [{ id: mainActionIds[s], label: mainActionLabels[s] }, skipAction],
  };
}

function discoveryTips(ctx: TipsContext): Tip[] {
  const out: Tip[] = [];
  if (!ctx.hasFile) {
    out.push({
      id: "no-file",
      kind: "discovery",
      rank: 3,
      title: { en: "Add a file block", fa: "یک بلوک فایل اضافه کن" },
      body: { en: "Open Files and add a file. Blocks in that file become the Python file you export.", fa: "فایل‌ها را باز کن و یک فایل اضافه کن. بلوک‌های آن فایل همان فایل پایتونی می‌شوند که خروجی می‌گیری." },
      actions: [{ id: "open-files", label: { en: "Open Files", fa: "باز کردن فایل‌ها" } }],
      requiresFile: false,
    });
    return out;
  }
  if (ctx.canvasEmpty) {
    out.push({
      id: "empty-canvas",
      kind: "discovery",
      rank: 3,
      title: { en: "Your canvas is empty", fa: "بوم تو خالی است" },
      body: { en: "Add a print block to show a message. You can drag it anywhere on the canvas.", fa: "یک بلوک چاپ اضافه کن تا پیامی نشان بدهد. می‌توانی آن را هر جای بوم بکشی." },
      actions: [{ id: "add-first-block", label: { en: "Add a print block", fa: "افزودن بلوک چاپ" } }],
      requiresFile: true,
    });
  } else if (!ctx.hasRun) {
    out.push({
      id: "first-run",
      kind: "discovery",
      rank: 3,
      title: { en: "Run your program", fa: "برنامه‌ات را اجرا کن" },
      body: { en: "Press Run to see the output. A computer runs the Python; this phone app only edits and exports on Android.", fa: "اجرا را بزن تا خروجی را ببینی. پایتون روی کامپیوتر اجرا می‌شود؛ این اپ روی اندروید فقط ویرایش و خروجی می‌گیرد." },
      actions: [{ id: "run", label: { en: "Run", fa: "اجرا" } }],
      requiresFile: true,
    });
  } else {
    out.push({
      id: "export-project",
      kind: "discovery",
      rank: 3,
      title: { en: "Export your project", fa: "از پروژه‌ات خروجی بگیر" },
      body: { en: "Export gives you the same folders and files you built. Run them with Python on a computer.", fa: "خروجی همان پوشه‌ها و فایل‌هایی است که ساختی. آن‌ها را روی کامپیوتر با پایتون اجرا کن." },
      actions: [{ id: "open-export", label: { en: "Export", fa: "خروجی" } }],
      requiresFile: true,
    });
  }
  if (ctx.android) {
    out.unshift({
      id: "android-run-on-computer",
      kind: "discovery",
      rank: 3,
      title: { en: "Run it on a computer", fa: "روی کامپیوتر اجرایش کن" },
      body: { en: "This app does not run Python on the phone. Export the project and run it on a computer.", fa: "این اپ روی گوشی پایتون اجرا نمی‌کند. پروژه را خروجی بگیر و روی کامپیوتر اجرا کن." },
      actions: [{ id: "open-export", label: { en: "Export", fa: "خروجی" } }],
      requiresFile: true,
    });
  }
  return out;
}

// Contract: selectTips(context)
// requires: context may be partial/invalid (arrays coerced, booleans coerced).
// ensures:  <= 3 tips; <= 3 actions total across shown tips;
//           error rank < tutorial rank < selection rank < discovery rank;
//           every tip title/body (and action label) has non-empty en + fa;
//           dismissed tip ids never reappear in the same context key;
//           no tip requiring a block/file not present in the context;
//           deterministic: same context => same result.
export function selectTips(ctx: TipsContext): TipsResult {
  const c: TipsContext = ctx && typeof ctx === "object" ? ctx : { language: "en", canvasEmpty: true, hasFile: false };
  const available = new Set(Array.isArray(c.availableBlockTypes) ? c.availableBlockTypes : []);
  const dismissed = new Set(Array.isArray(c.dismissed) ? c.dismissed : []);
  const candidates: Tip[] = [];

  if (c.error && c.error.id) {
    candidates.push({
      id: `error-${c.error.id}`,
      kind: "error",
      rank: 0,
      title: { en: "One thing needs a fix", fa: "یک مورد نیاز به درست کردن دارد" },
      body: c.error.detail && (c.error.detail.en || c.error.detail.fa)
        ? { en: c.error.detail.en || c.error.detail.fa, fa: c.error.detail.fa || c.error.detail.en }
        : { en: "Something in this project needs attention.", fa: "چیزی در این پروژه نیاز به بررسی دارد." },
      actions: c.error.fixable ? [{ id: "fix-error", label: { en: "Fix it", fa: "درستش کن" } }] : [],
    });
  }
  if (c.tutorial?.active) candidates.push(tutorialTip(c.tutorial.step ?? 0));
  if (c.selection?.blockType && available.has(c.selection.blockType)) {
    const name = c.selection.name && c.selection.name.en && c.selection.name.fa ? c.selection.name : { en: c.selection.blockType, fa: c.selection.blockType };
    const desc = c.selection.desc && c.selection.desc.en && c.selection.desc.fa ? c.selection.desc : { en: "A block in your project.", fa: "یک بلوک در پروژه‌ات." };
    candidates.push({
      id: `block-${c.selection.blockType}`,
      kind: "selection",
      rank: 2,
      title: { en: `About this block: ${name.en}`, fa: `دربارهٔ این بلوک: ${name.fa}` },
      body: desc,
      example: c.selection.example?.en || c.selection.example?.fa
        ? { code: c.selection.example.en || c.selection.example.fa || "", note: { en: "Example", fa: "نمونه" } }
        : undefined,
      actions: [],
      requiresBlock: c.selection.blockType,
    });
  }
  candidates.push(...discoveryTips({ ...c, hasFile: !!c.hasFile, canvasEmpty: !!c.canvasEmpty }));

  const rankOrder = { error: 0, tutorial: 1, selection: 2, discovery: 3 } as const;
  const seen = new Set<string>();
  const filtered = candidates
    .filter((tip) => {
      if (!tip || seen.has(tip.id) || dismissed.has(tip.id)) return false;
      if (tip.requiresBlock && !available.has(tip.requiresBlock)) return false;
      if (tip.requiresFile && !c.hasFile) return false;
      seen.add(tip.id);
      return true;
    })
    .map((tip, idx) => ({ tip, idx }))
    .sort((a, b) => rankOrder[a.tip.kind] - rankOrder[b.tip.kind] || a.idx - b.idx)
    .map((x) => x.tip)
    .slice(0, 3);

  // Cap total actions at 3 across shown tips (highest ranked tips keep theirs).
  let actionCount = 0;
  const tips: Tip[] = filtered.map((tip) => {
    const kept: TipAction[] = [];
    for (const action of tip.actions) {
      if (actionCount >= 3) break;
      kept.push(action);
      actionCount++;
    }
    return { ...tip, actions: kept };
  });

  return { tips, actionCount, contextKey: tipContextKey(c) };
}

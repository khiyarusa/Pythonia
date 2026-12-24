#!/usr/bin/env bun
// Stage 70 (v7) voice inventory: counts docs/122 banned phrases and near-misses
// across i18n, READMEs, templates, quests/lessons, beginner paths, curriculum,
// errors and diagnostics. Inventory only; rewrites happen in stage 76.
import { writeFileSync, readFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { en } from "../apps/desktop/src/i18n/en";
import { fa } from "../apps/desktop/src/i18n/fa";
import { es } from "../apps/desktop/src/i18n/es";
import { LESSONS, QUESTS } from "../packages/core/src/learning";
import { FRIENDLY_ERROR_CATALOG } from "../packages/core/src/friendly-errors";
import { DIAGNOSTIC_TEMPLATES } from "../packages/core/src/diagnostics-i18n";
import { BEGINNER_PATHS } from "../packages/core/src/beginner-paths";
import { CURRICULUM } from "../packages/core/src/curriculum";
import { listTemplates } from "../packages/core/src/templates";

const ROOT = join(import.meta.dir, "..");
mkdirSync(join(ROOT, "docs/perf"), { recursive: true });

function flatten(obj: unknown, prefix = ""): Record<string, string> {
  const out: Record<string, string> = {};
  if (!obj || typeof obj !== "object") return out;
  if (Array.isArray(obj)) {
    obj.forEach((v, i) => {
      if (typeof v === "string") out[`${prefix}[${i}]`] = v;
      else Object.assign(out, flatten(v, `${prefix}[${i}]`));
    });
    return out;
  }
  for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
    const key = prefix ? `${prefix}.${k}` : k;
    if (typeof v === "string") out[key] = v;
    else Object.assign(out, flatten(v, key));
  }
  return out;
}

// Doc 122 §2 banned list (whole phrase where practical) + near-miss heuristics.
const EN_BANNED = [
  "made with care", "made with love", "works offline on", "completely offline", "fully offline",
  "seamless", "seamlessly", "effortless", "effortlessly", "powerful", "supercharge", "unlock",
  "revolutionary", "world-class", "cutting-edge", "state-of-the-art", "empower", "delve", "robust",
  "comprehensive solution", "in today's world", "whether you're a beginner or", "to the next level",
  "game-changer", "blazing fast", "lightning fast", "leverage", "utilize", "in order to",
];
const FA_BANNED = [
  "با عشق ساخته شده", "کاملاً آفلاین", "قدرتمند", "حرفه‌ای‌ترین", "بی‌نظیر", "تجربه‌ای متفاوت",
  "به‌راحتی و بدون دردسر", "در دنیای امروز", "چه مبتدی باشید چه حرفه‌ای", "سطح بعدی", "انقلابی",
  "فوق‌العاده", "به‌سادگی هرچه تمام‌تر", "بهره‌گیری", "می‌باشد", "لطفاً توجه داشته باشید",
];
const EN_NEAR = ["with love", "with care", "works offline", "without knowing", "ready to run", "precisely", "exactly", "simply", "just ", "fast", "easy", "no internet", "never"];
const FA_NEAR = ["بدون نیاز به اینترنت", "آفلاین", "به‌راحتی", "راحت", "دقیقاً", "سریع", "آسان", "هرگز", "نگران نباش"];

const surfaces: Record<string, { key: string; text: string }[]> = {
  "i18n/en": Object.entries(flatten(en)).map(([key, text]) => ({ key, text })),
  "i18n/fa": Object.entries(flatten(fa)).map(([key, text]) => ({ key, text })),
  "i18n/es": Object.entries(flatten(es)).map(([key, text]) => ({ key, text })),
  "README.md": readFileSync(join(ROOT, "README.md"), "utf8").split("\n").map((text, i) => ({ key: `line ${i + 1}`, text })),
  "README.fa.md": readFileSync(join(ROOT, "README.fa.md"), "utf8").split("\n").map((text, i) => ({ key: `line ${i + 1}`, text })),
  templates: listTemplates().flatMap((t) => [
    { key: `${t.id}.name.en`, text: t.name.en }, { key: `${t.id}.name.fa`, text: t.name.fa },
    { key: `${t.id}.desc.en`, text: t.desc.en }, { key: `${t.id}.desc.fa`, text: t.desc.fa },
    ...t.tags.map((tag, i) => ({ key: `${t.id}.tag[${i}]`, text: tag })),
  ]),
  lessons: LESSONS.flatMap((l) => [
    { key: `${l.id}.title.en`, text: l.title.en }, { key: `${l.id}.title.fa`, text: l.title.fa },
    { key: `${l.id}.desc.en`, text: l.desc.en }, { key: `${l.id}.desc.fa`, text: l.desc.fa },
    ...l.slides.flatMap((s, i) => [
      { key: `${l.id}.slide${i}.title.en`, text: s.title.en }, { key: `${l.id}.slide${i}.title.fa`, text: s.title.fa },
      { key: `${l.id}.slide${i}.body.en`, text: s.body.en }, { key: `${l.id}.slide${i}.body.fa`, text: s.body.fa },
    ]),
  ]),
  quests: QUESTS.flatMap((q) => [
    { key: `${q.id}.title.en`, text: q.title.en }, { key: `${q.id}.title.fa`, text: q.title.fa },
    { key: `${q.id}.desc.en`, text: q.desc.en }, { key: `${q.id}.desc.fa`, text: q.desc.fa },
    ...q.tasks.flatMap((t) => [
      { key: `${q.id}.${t.id}.title.en`, text: t.title.en }, { key: `${q.id}.${t.id}.title.fa`, text: t.title.fa },
      { key: `${q.id}.${t.id}.hint.en`, text: t.hint.en }, { key: `${q.id}.${t.id}.hint.fa`, text: t.hint.fa },
    ]),
  ]),
  "beginner-paths": BEGINNER_PATHS.flatMap((p) => [
    { key: `${p.id}.title.en`, text: p.title.en }, { key: `${p.id}.title.fa`, text: p.title.fa },
    { key: `${p.id}.goal.en`, text: p.goal.en }, { key: `${p.id}.goal.fa`, text: p.goal.fa },
  ]),
  curriculum: CURRICULUM.flatMap((q) => [
    { key: `${q.id}.title.en`, text: q.title.en }, { key: `${q.id}.title.fa`, text: q.title.fa },
    { key: `${q.id}.desc.en`, text: q.desc.en }, { key: `${q.id}.desc.fa`, text: q.desc.fa },
  ]),
  "friendly-errors": Object.entries(FRIENDLY_ERROR_CATALOG).flatMap(([k, v]) => [
    { key: `${k}.title.en`, text: v.title[0] }, { key: `${k}.title.fa`, text: v.title[1] },
    { key: `${k}.detail.en`, text: v.detail[0] }, { key: `${k}.detail.fa`, text: v.detail[1] },
    { key: `${k}.hint.en`, text: v.hint[0] }, { key: `${k}.hint.fa`, text: v.hint[1] },
  ]),
  "diagnostics-i18n": Object.entries(DIAGNOSTIC_TEMPLATES).flatMap(([k, v]) => [
    ...v.en.map((text, i) => ({ key: `${k}.en[${i}]`, text })),
    ...v.fa.map((text, i) => ({ key: `${k}.fa[${i}]`, text })),
  ]),
};

function findMatches(items: { key: string; text: string }[]) {
  const hits: { key: string; phrase: string; kind: "banned" | "near-miss"; text: string }[] = [];
  for (const { key, text } of items) {
    const low = text.toLowerCase();
    for (const p of EN_BANNED) if (low.includes(p)) hits.push({ key, phrase: p, kind: "banned", text });
    for (const p of FA_BANNED) if (text.includes(p)) hits.push({ key, phrase: p, kind: "banned", text });
    for (const p of EN_NEAR) if (low.includes(p)) hits.push({ key, phrase: p, kind: "near-miss", text });
    for (const p of FA_NEAR) if (text.includes(p)) hits.push({ key, phrase: p, kind: "near-miss", text });
  }
  return hits;
}

const report: any = { stage: 70, surfaces: {}, exactStringsToDelete: [] };
for (const [name, items] of Object.entries(surfaces)) {
  const hits = findMatches(items);
  const banned = hits.filter((h) => h.kind === "banned");
  const near = hits.filter((h) => h.kind === "near-miss");
  report.surfaces[name] = {
    scannedStrings: items.length,
    bannedCount: banned.length,
    nearMissCount: near.length,
    bannedPhrases: [...new Set(banned.map((h) => h.phrase))],
    bannedExamples: banned.slice(0, 25),
    nearMissExamples: near.slice(0, 30),
  };
  console.log(`${name}: scanned=${items.length} banned=${banned.length} near-miss=${near.length}${banned.length ? " [" + [...new Set(banned.map((h) => h.phrase))].join(", ") + "]" : ""}`);
}
report.exactStringsToDelete = [
  { key: "en.footer.made", location: "apps/desktop/src/i18n/en.ts", text: (en as any).footer?.made ?? "(removed stage 76)", surface: "home footer (removed stage 76)" },
  { key: "fa.footer.made", location: "apps/desktop/src/i18n/fa.ts", text: (fa as any).footer?.made ?? "(removed stage 76)", surface: "home footer (removed stage 76)" },
  { key: "es.footer.made", location: "apps/desktop/src/i18n/es.ts", text: (es as any).footer?.made ?? "(removed stage 76)", surface: "es fallback footer" },
];
writeFileSync(join(ROOT, "docs/perf/voice-inventory.json"), JSON.stringify(report, null, 2) + "\n");
console.log("Wrote docs/perf/voice-inventory.json");

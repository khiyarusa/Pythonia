#!/usr/bin/env bun
// Stage 76 (v7) voice audit: banned phrases + near-marketing + Persian
// consistency checks across i18n, READMEs, templates, quests/lessons,
// beginner paths, curriculum, errors, diagnostics, glossary, tips and new
// release notes. Historical release notes <=6.0.0 are explicitly exempt.
import { readFileSync, existsSync, readdirSync } from "node:fs";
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
import { GLOSSARY, GLOSSARY_KEYS } from "../apps/desktop/src/glossary";
import { selectTips } from "../packages/core/src/tips";

const ROOT = join(import.meta.dir, "..");

export const EN_BANNED: string[] = [
  "made with care", "made with love", "works offline on", "completely offline", "fully offline",
  "seamless", "seamlessly", "effortless", "effortlessly", "powerful", "supercharge", "unlock",
  "revolutionary", "world-class", "cutting-edge", "state-of-the-art", "empower", "delve", "robust",
  "comprehensive solution", "in today's world", "whether you're a beginner or", "to the next level",
  "game-changer", "blazing fast", "lightning fast", "leverage", "utilize", "in order to",
  "simply", "just", "with love", "with care",
];
export const FA_BANNED: string[] = [
  "با عشق ساخته شده", "کاملاً آفلاین", "بدون نیاز به اینترنت", "قدرتمند", "حرفه‌ای‌ترین", "بی‌نظیر",
  "تجربه‌ای متفاوت", "به‌راحتی و بدون دردسر", "در دنیای امروز", "چه مبتدی باشید چه حرفه‌ای",
  "سطح بعدی", "انقلابی", "فوق‌العاده", "به‌سادگی هرچه تمام‌تر", "بهره‌گیری", "می‌باشد",
  "لطفاً توجه داشته باشید", "با عشق",
];
// Explicit allowlist: historical release notes for versions <=6.0.0 only.
// This list may only shrink; new release notes (7.0.0+) are always scanned.
export const HISTORICAL_RELEASE_ALLOWLIST = [
  "docs/release-notes-1.0-en.md", "docs/release-notes-1.0-fa.md",
  "docs/release-notes-2.0-en.md", "docs/release-notes-2.0-fa.md",
  "docs/release-notes-2.0.0-en.md", "docs/release-notes-2.0.0-fa.md",
  "docs/release-notes-3.0-en.md", "docs/release-notes-3.0-fa.md",
  "docs/release-notes-3.0.0-en.md", "docs/release-notes-3.0.0-fa.md",
  "docs/release-notes-4.0-en.md", "docs/release-notes-4.0-fa.md",
  "docs/release-notes-4.0.0-en.md", "docs/release-notes-4.0.0-fa.md",
  "docs/release-notes-5.0-en.md", "docs/release-notes-5.0-fa.md",
  "docs/release-notes-5.0.0-en.md", "docs/release-notes-5.0.0-fa.md",
  "docs/release-notes-6.0.0-en.md", "docs/release-notes-6.0.0-fa.md",
];
export const EXEMPT_PATHS = [
  "docs/122-v7-text-and-voice.md",
  "docs/voice-inventory-v7.md",
  "scripts/fixtures/voice-banned.txt",
];

function escapeRe(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
function enRegex(phrase: string): RegExp {
  return new RegExp(`\\b${escapeRe(phrase)}\\b`, "i");
}

export interface VoiceViolation { surface: string; key: string; rule: string; phrase: string; text: string; }

export function scanVoiceText(surface: string, key: string, text: string): VoiceViolation[] {
  const out: VoiceViolation[] = [];
  if (typeof text !== "string" || !text.trim()) return out;
  const low = text.toLowerCase();
  for (const phrase of EN_BANNED) {
    const m = low.match(enRegex(phrase));
    if (m) out.push({ surface, key, rule: "banned-en", phrase, text: text.slice(0, 120) });
  }
  for (const phrase of FA_BANNED) {
    if (text.includes(phrase)) out.push({ surface, key, rule: "banned-fa", phrase, text: text.slice(0, 120) });
  }
  // Persian consistency: use بلوک, no Arabic-only ة/ي/ك, ZWNJ for می/نمی + verb
  if (/[\u0600-\u06FF]/.test(text)) {
    if (text.includes("بلاک")) out.push({ surface, key, rule: "fa-uses-بلاک", phrase: "بلاک", text: text.slice(0, 120) });
    if (/[ةيك]/.test(text)) out.push({ surface, key, rule: "fa-arabic-char", phrase: "ة/ي/ك", text: text.slice(0, 120) });
    const zwnjBad = text.match(/(^|\s)(ن?می) (شود|شوند|کند|کنند|کند|تواند|توانند|گیرد|گیرند|دهد|دهند|بیند|بینند|آید|آیند|ماند|مانند|خواهد)/);
    if (zwnjBad) out.push({ surface, key, rule: "fa-missing-zwnj", phrase: zwnjBad[0].trim(), text: text.slice(0, 120) });
  }
  return out;
}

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

export function collectSurfaces(): Array<{ surface: string; key: string; text: string }> {
  const items: Array<{ surface: string; key: string; text: string }> = [];
  for (const [name, obj] of [["i18n/en", en], ["i18n/fa", fa], ["i18n/es", es]] as const) {
    for (const [key, text] of Object.entries(flatten(obj))) items.push({ surface: name, key, text });
  }
  for (const [name, file] of [["README.md", "README.md"], ["README.fa.md", "README.fa.md"]] as const) {
    const txt = readFileSync(join(ROOT, file), "utf8");
    txt.split("\n").forEach((line, i) => items.push({ surface: name, key: `line ${i + 1}`, text: line }));
  }
  for (const t of listTemplates()) {
    items.push({ surface: "templates", key: `${t.id}.name.en`, text: t.name.en });
    items.push({ surface: "templates", key: `${t.id}.name.fa`, text: t.name.fa });
    items.push({ surface: "templates", key: `${t.id}.desc.en`, text: t.desc.en });
    items.push({ surface: "templates", key: `${t.id}.desc.fa`, text: t.desc.fa });
    t.tags.forEach((tag, i) => items.push({ surface: "templates", key: `${t.id}.tag[${i}]`, text: tag }));
  }
  for (const l of LESSONS) {
    items.push({ surface: "lessons", key: `${l.id}.title.en`, text: l.title.en });
    items.push({ surface: "lessons", key: `${l.id}.title.fa`, text: l.title.fa });
    items.push({ surface: "lessons", key: `${l.id}.desc.en`, text: l.desc.en });
    items.push({ surface: "lessons", key: `${l.id}.desc.fa`, text: l.desc.fa });
    l.slides.forEach((s, i) => {
      for (const field of ["title", "body", "tip"] as const) {
        const val: any = (s as any)[field];
        if (val?.en) items.push({ surface: "lessons", key: `${l.id}.slide${i}.${field}.en`, text: val.en });
        if (val?.fa) items.push({ surface: "lessons", key: `${l.id}.slide${i}.${field}.fa`, text: val.fa });
      }
    });
  }
  for (const q of QUESTS) {
    items.push({ surface: "quests", key: `${q.id}.title.en`, text: q.title.en });
    items.push({ surface: "quests", key: `${q.id}.title.fa`, text: q.title.fa });
    items.push({ surface: "quests", key: `${q.id}.desc.en`, text: q.desc.en });
    items.push({ surface: "quests", key: `${q.id}.desc.fa`, text: q.desc.fa });
    for (const task of q.tasks) {
      items.push({ surface: "quests", key: `${q.id}.${task.id}.title.en`, text: task.title.en });
      items.push({ surface: "quests", key: `${q.id}.${task.id}.title.fa`, text: task.title.fa });
      items.push({ surface: "quests", key: `${q.id}.${task.id}.hint.en`, text: task.hint.en });
      items.push({ surface: "quests", key: `${q.id}.${task.id}.hint.fa`, text: task.hint.fa });
    }
  }
  for (const p of BEGINNER_PATHS) {
    items.push({ surface: "beginner-paths", key: `${p.id}.title.en`, text: p.title.en });
    items.push({ surface: "beginner-paths", key: `${p.id}.title.fa`, text: p.title.fa });
    items.push({ surface: "beginner-paths", key: `${p.id}.goal.en`, text: p.goal.en });
    items.push({ surface: "beginner-paths", key: `${p.id}.goal.fa`, text: p.goal.fa });
  }
  for (const q of CURRICULUM) {
    items.push({ surface: "curriculum", key: `${q.id}.title.en`, text: q.title.en });
    items.push({ surface: "curriculum", key: `${q.id}.title.fa`, text: q.title.fa });
    items.push({ surface: "curriculum", key: `${q.id}.desc.en`, text: q.desc.en });
    items.push({ surface: "curriculum", key: `${q.id}.desc.fa`, text: q.desc.fa });
  }
  for (const [k, v] of Object.entries(FRIENDLY_ERROR_CATALOG)) {
    for (const field of ["title", "detail", "hint"] as const) {
      items.push({ surface: "friendly-errors", key: `${k}.${field}.en`, text: v[field][0] });
      items.push({ surface: "friendly-errors", key: `${k}.${field}.fa`, text: v[field][1] });
    }
  }
  for (const [k, v] of Object.entries(DIAGNOSTIC_TEMPLATES)) {
    v.en.forEach((text, i) => items.push({ surface: "diagnostics", key: `${k}.en[${i}]`, text }));
    v.fa.forEach((text, i) => items.push({ surface: "diagnostics", key: `${k}.fa[${i}]`, text }));
  }
  for (const id of GLOSSARY_KEYS) {
    const g: any = GLOSSARY[id];
    for (const field of Object.keys(g)) {
      if (typeof g[field] === "string") items.push({ surface: "glossary", key: `${id}.${field}`, text: g[field] });
      else if (g[field]?.en || g[field]?.fa) {
        if (g[field].en) items.push({ surface: "glossary", key: `${id}.${field}.en`, text: g[field].en });
        if (g[field].fa) items.push({ surface: "glossary", key: `${id}.${field}.fa`, text: g[field].fa });
      }
    }
  }
  // Tips catalog via representative contexts
  const tipSamples = [
    { language: "en" as const, canvasEmpty: true, hasFile: false, availableBlockTypes: ["py_print"] },
    { language: "en" as const, canvasEmpty: true, hasFile: true, availableBlockTypes: ["py_print"] },
    { language: "en" as const, canvasEmpty: false, hasFile: true, hasRun: false, availableBlockTypes: ["py_print"], android: true },
    { language: "en" as const, canvasEmpty: false, hasFile: true, hasRun: true, availableBlockTypes: ["py_print"] },
    { language: "en" as const, canvasEmpty: false, hasFile: true, availableBlockTypes: ["py_print"], tutorial: { step: 1, active: true } },
    { language: "en" as const, canvasEmpty: false, hasFile: true, availableBlockTypes: ["py_print"], error: { id: "x", title: { en: "x", fa: "x" }, detail: { en: "x", fa: "x" }, fixable: true } },
  ];
  for (const ctx of tipSamples) {
    const res = selectTips(ctx);
    for (const tip of res.tips) {
      items.push({ surface: "tips", key: `${tip.id}.title.en`, text: tip.title.en });
      items.push({ surface: "tips", key: `${tip.id}.title.fa`, text: tip.title.fa });
      items.push({ surface: "tips", key: `${tip.id}.body.en`, text: tip.body.en });
      items.push({ surface: "tips", key: `${tip.id}.body.fa`, text: tip.body.fa });
      for (const a of tip.actions) {
        items.push({ surface: "tips", key: `${tip.id}.action.${a.id}.en`, text: a.label.en });
        items.push({ surface: "tips", key: `${tip.id}.action.${a.id}.fa`, text: a.label.fa });
      }
    }
  }
  // New release notes (historical <=6.0.0 allowlisted)
  try {
    const docsDir = join(ROOT, "docs");
    for (const f of readdirSync(docsDir)) {
      const rel = `docs/${f}`;
      if (!/^release-notes-/.test(f) || !f.endsWith(".md")) continue;
      if (HISTORICAL_RELEASE_ALLOWLIST.includes(rel)) continue;
      if (EXEMPT_PATHS.includes(rel)) continue;
      const txt = readFileSync(join(docsDir, f), "utf8");
      txt.split("\n").forEach((line, i) => items.push({ surface: rel, key: `line ${i + 1}`, text: line }));
    }
  } catch { /* docs dir may be absent */ }
  return items;
}

export function runVoiceAudit(extraItems: Array<{ surface: string; key: string; text: string }> = []): VoiceViolation[] {
  const all = [...collectSurfaces(), ...extraItems];
  const violations: VoiceViolation[] = [];
  const seen = new Set<string>();
  for (const item of all) {
    for (const v of scanVoiceText(item.surface, item.key, item.text)) {
      const sig = `${v.surface}|${v.key}|${v.rule}|${v.phrase}`;
      if (seen.has(sig)) continue;
      seen.add(sig);
      violations.push(v);
    }
  }
  return violations;
}

const EXCLAMATION_ALLOW = /(settings|about|footer|creator|updates)\./i;

if (import.meta.main) {
  const args = process.argv.slice(2);
  const fixturePath = args.includes("--fixture") ? args[args.indexOf("--fixture") + 1] : null;
  if (fixturePath) {
    const text = readFileSync(join(ROOT, fixturePath), "utf8");
    const fixtureViolations = text.split("\n").flatMap((line, i) => scanVoiceText(fixturePath, `line ${i + 1}`, line));
    console.log(`Voice fixture ${fixturePath}: ${fixtureViolations.length} violation(s)`);
    for (const v of fixtureViolations) console.log(` - [${v.rule}] ${v.phrase}: ${v.text.slice(0, 70)}`);
    if (fixtureViolations.length === 0) {
      console.error("Voice audit fixture did not fail: banned phrase list or matcher is broken.");
      process.exit(2);
    }
    process.exit(1);
  }
  // Built-in guarantee: the audit must detect the committed fixture with banned phrases.
  const fixtureText = readFileSync(join(ROOT, "scripts/fixtures/voice-banned.txt"), "utf8");
  const fixtureHits = fixtureText.split("\n").flatMap((line, i) => scanVoiceText("scripts/fixtures/voice-banned.txt", `line ${i + 1}`, line));
  const violations = runVoiceAudit();
  // Exclamation marks in settings/about/footer text
  const flatEn = flatten(en);
  const flatFa = flatten(fa);
  for (const [name, obj] of [["i18n/en", flatEn], ["i18n/fa", flatFa]] as const) {
    for (const [key, text] of Object.entries(obj)) {
      if (EXCLAMATION_ALLOW.test(key) && /[!！]/.test(text)) {
        violations.push({ surface: name, key, rule: "exclamation-settings", phrase: "!", text: text.slice(0, 120) });
      }
    }
  }
  if (fixtureHits.length < 2) {
    console.error("Voice audit failed: built-in banned fixture was not detected (matcher regression).");
    process.exit(2);
  }
  console.log(`Voice audit: scanned ${collectSurfaces().length} strings; fixture detected ${fixtureHits.length} violations.`);
  if (violations.length) {
    console.error(`Voice audit failed with ${violations.length} violation(s):`);
    for (const v of violations.slice(0, 120)) console.error(` - ${v.surface} ${v.key} [${v.rule}] "${v.phrase}" — ${v.text.slice(0, 90)}`);
    process.exit(1);
  }
  console.log("Voice audit passed: no banned/marketing phrases, Persian uses بلوک/ZWNJ, no Arabic-only chars, no settings/about exclamation marks.");
}

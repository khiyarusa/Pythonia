#!/usr/bin/env bun
// Stage 34 plain-language gate: no banned jargon in user-facing strings
// without a glossary explanation; glossary entries are bilingual and non-empty.
import { en } from "../apps/desktop/src/i18n/en";
import { fa } from "../apps/desktop/src/i18n/fa";
import { GLOSSARY, GLOSSARY_KEYS, glossaryText } from "../apps/desktop/src/glossary";
import { LESSONS, QUESTS } from "../packages/core/src/learning";
import { FRIENDLY_ERROR_CATALOG } from "../packages/core/src/friendly-errors";
import { DIAGNOSTIC_TEMPLATES } from "../packages/core/src/diagnostics-i18n";
import { BEGINNER_PATHS } from "../packages/core/src/beginner-paths";
import { CURRICULUM } from "../packages/core/src/curriculum";
import { listTemplates } from "../packages/core/src/templates";
import { existsSync } from "node:fs";

const BANNED = /\b(venv|virtual environment|traceback|module|modules|dependency|dependencies|runtime|repository|stdout|stderr|interpreter|executable|compiler|environment|compile|deploy|deployment|virtualenv)\b/i;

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

const errors: string[] = [];
const enFlat = flatten(en);
const faFlat = flatten(fa);
const stripPlaceholders = (v: string) => v.replace(/\{[a-zA-Z0-9_]+\}/g, "");
for (const [k, v] of Object.entries(enFlat)) {
  const m = stripPlaceholders(v).match(BANNED);
  if (m) errors.push(`banned jargon in EN ${k}: “${m[0]}” — ${v.slice(0, 90)}`);
}
for (const [k, rawV] of Object.entries(faFlat)) {
  const v = stripPlaceholders(rawV);
  if (/\b(venv|traceback|stdlib|runtime)\b/i.test(v)) errors.push(`banned Latin jargon in FA ${k}: ${v.slice(0, 80)}`);
  if (/ماژول|وابستگی|محیط اجرا|محیط پایتون|ردپا|کامپایل|دیپلوی/.test(v)) errors.push(`scary Persian jargon in FA ${k}: ${v.slice(0, 80)}`);
}

// Long-form lesson, quest, friendly-error and diagnostic copy.
const enValues: string[] = [];
for (const l of LESSONS) {
  enValues.push(l.title.en, l.desc.en);
  for (const sl of l.slides) enValues.push(sl.title.en, sl.body.en, sl.tip?.en ?? "");
}
for (const q of QUESTS) {
  enValues.push(q.title.en, q.desc.en);
  for (const t of q.tasks) enValues.push(t.title.en, t.hint.en);
}
for (const v of Object.values(FRIENDLY_ERROR_CATALOG)) enValues.push(v.title[0], v.detail[0], v.hint[0]);
for (const v of Object.values(DIAGNOSTIC_TEMPLATES)) enValues.push(...v.en);
for (const value of enValues) {
  const m = stripPlaceholders(value).match(BANNED);
  if (m) errors.push(`banned jargon in long-form EN copy: “${m[0]}” — ${value.slice(0, 80)}`);
}
const faValues: string[] = [];
for (const l of LESSONS) {
  faValues.push(l.title.fa, l.desc.fa);
  for (const sl of l.slides) faValues.push(sl.title.fa, sl.body.fa, sl.tip?.fa ?? "");
}
for (const q of QUESTS) {
  faValues.push(q.title.fa, q.desc.fa);
  for (const t of q.tasks) faValues.push(t.title.fa, t.hint.fa);
}
for (const v of Object.values(FRIENDLY_ERROR_CATALOG)) faValues.push(v.title[1], v.detail[1], v.hint[1]);
for (const v of Object.values(DIAGNOSTIC_TEMPLATES)) faValues.push(...v.fa);
for (const rawValue of faValues) {
  const value = stripPlaceholders(rawValue);
  if (/ماژول|وابستگی|محیط اجرا|محیط پایتون|ردپا/.test(value)) errors.push(`scary Persian jargon in long-form FA copy: ${value.slice(0, 80)}`);
}

// Beginner 3-minute paths, curriculum and template visible copy.
for (const p of BEGINNER_PATHS) {
  for (const v of [p.title.en, p.goal.en, p.commonMistake.en, p.solution.en, p.challenge.en, ...p.steps.flatMap((st) => [st.title.en, st.body.en])]) {
    const m = stripPlaceholders(v).match(BANNED);
    if (m) errors.push(`banned jargon in beginner path ${p.id} EN: “${m[0]}” — ${v.slice(0, 80)}`);
  }
  for (const rawV of [p.title.fa, p.goal.fa, p.commonMistake.fa, p.solution.fa, p.challenge.fa, ...p.steps.flatMap((st) => [st.title.fa, st.body.fa])]) {
    const v = stripPlaceholders(rawV);
    if (/ماژول|وابستگی|محیط اجرا|محیط پایتون|ردپا|کامپایل|دیپلوی/.test(v)) errors.push(`scary Persian jargon in beginner path ${p.id} FA: ${v.slice(0, 80)}`);
    if (BANNED.test(v)) errors.push(`banned jargon in beginner path ${p.id} FA: ${v.slice(0, 80)}`);
  }
}
for (const q of CURRICULUM) {
  for (const v of [q.title.en, q.desc.en, ...q.tasks.flatMap((tk) => [tk.title.en, tk.hint.en])]) {
    const m = stripPlaceholders(v).match(BANNED);
    if (m) errors.push(`banned jargon in curriculum ${q.id} EN: “${m[0]}” — ${v.slice(0, 80)}`);
  }
  for (const rawV of [q.title.fa, q.desc.fa, ...q.tasks.flatMap((tk) => [tk.title.fa, tk.hint.fa])]) {
    const v = stripPlaceholders(rawV);
    if (/ماژول|وابستگی|محیط اجرا|محیط پایتون|ردپا|کامپایل|دیپلوی/.test(v)) errors.push(`scary Persian jargon in curriculum ${q.id} FA: ${v.slice(0, 80)}`);
    if (BANNED.test(v)) errors.push(`banned jargon in curriculum ${q.id} FA: ${v.slice(0, 80)}`);
  }
}
for (const tpl of listTemplates()) {
  const visible = [tpl.name.en, tpl.desc.en, ...tpl.tags];
  for (const v of visible) {
    const m = stripPlaceholders(v).match(BANNED);
    if (m) errors.push(`banned jargon in template ${tpl.id} EN: “${m[0]}” — ${v.slice(0, 80)}`);
  }
  for (const rawV of [tpl.name.fa, tpl.desc.fa, ...tpl.tags]) {
    const v = stripPlaceholders(rawV);
    if (/ماژول|وابستگی|محیط اجرا|محیط پایتون|ردپا|کامپایل|دیپلوی/.test(v)) errors.push(`scary Persian jargon in template ${tpl.id} FA: ${v.slice(0, 80)}`);
    if (BANNED.test(v)) errors.push(`banned jargon in template ${tpl.id} FA: ${v.slice(0, 80)}`);
  }
}

// Glossary entries must be bilingual and plain.
for (const key of GLOSSARY_KEYS) {
  const entry = GLOSSARY[key];
  for (const lang of ["en", "fa"] as const) {
    const { term, plain } = glossaryText(key as any, lang);
    if (!term.trim() || !plain.trim()) errors.push(`glossary ${key}.${lang} empty`);
    if (lang === "fa" && !/[\u0600-\u06FF]/.test(plain)) errors.push(`glossary ${key}.fa lacks Persian`);
    const bad = plain.match(BANNED);
    if (bad && bad[0].toLowerCase() !== term.toLowerCase()) errors.push(`glossary ${key}.${lang} plain text uses banned jargon: ${bad[0]}`);
  }
}
if (!existsSync("docs/plain-language-review.md")) errors.push("docs/plain-language-review.md missing");

console.log(`Plain-language audit: ${Object.keys(enFlat).length} EN strings, ${GLOSSARY_KEYS.length} glossary terms`);
if (errors.length) {
  console.error(`Plain-language audit failed with ${errors.length} issue(s):`);
  for (const e of errors) console.error(" - " + e);
  process.exit(1);
}
console.log("Plain-language audit passed: zero unglossed banned jargon, glossary EN/FA complete.");

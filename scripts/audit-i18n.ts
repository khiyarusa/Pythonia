#!/usr/bin/env bun
// Stage 27 parity audit: verifies EN/FA UI keys, placeholder tokens, Persian
// text presence, long-form core content parity and reports dictionary sizes.
// Exit code 1 on any mismatch; run with `bun run scripts/audit-i18n.ts`.
import { en } from "../apps/desktop/src/i18n/en";
import { fa } from "../apps/desktop/src/i18n/fa";
import { es } from "../apps/desktop/src/i18n/es";
import { LESSONS, QUESTS } from "../packages/core/src/learning";
import { FRIENDLY_ERROR_CATALOG } from "../packages/core/src/friendly-errors";
import { DIAGNOSTIC_TEMPLATES } from "../packages/core/src/diagnostics-i18n";

function flatten(obj: unknown, prefix = ""): Record<string, string> {
  const out: Record<string, string> = {};
  if (!obj || typeof obj !== "object" || Array.isArray(obj)) return out;
  for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
    const key = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === "object" && !Array.isArray(v)) Object.assign(out, flatten(v, key));
    else if (typeof v === "string") out[key] = v;
  }
  return out;
}

function placeholders(text: string): string[] {
  return [...String(text).matchAll(/\{[a-zA-Z0-9_]+\}/g)].map((m) => m[0]).sort();
}

const enFlat = flatten(en);
const faFlat = flatten(fa);
const errors: string[] = [];
const enKeys = Object.keys(enFlat).sort();
const faKeys = Object.keys(faFlat).sort();
for (const k of enKeys) if (!(k in faFlat)) errors.push(`missing FA key: ${k}`);
for (const k of faKeys) if (!(k in enFlat)) errors.push(`missing EN key: ${k}`);
for (const k of enKeys) {
  const e = enFlat[k];
  const f = faFlat[k];
  if (!e?.trim()) errors.push(`empty EN value: ${k}`);
  if (f !== undefined && !f.trim()) errors.push(`empty FA value: ${k}`);
  if (f !== undefined) {
    const ep = placeholders(e).join(",");
    const fp = placeholders(f).join(",");
    if (ep !== fp) errors.push(`placeholder mismatch at ${k}: EN[${ep}] vs FA[${fp}]`);
    const allowLatin = new Set(["meta.name", "meta.lang", "meta.dir", "a11y.runShortcut", "data.engines.postgres", "data.tabs.sql", "gallery.ratingSummary", "marketplace.ratingSummary", "marketplace.packCodePlaceholder", "shell.langSwitch"]);
    if (!allowLatin.has(k) && !/[\u0600-\u06FF]/.test(f) && !/^[\s\d.,:;!?()\-+/%#@&*+=<>|"'`~^_$\\[\]{}]*$/.test(f)) {
      errors.push(`FA value lacks Persian text: ${k} = ${f.slice(0, 40)}`);
    }
  }
}

for (const lesson of LESSONS) {
  if (!lesson.title.fa?.trim() || !/[\u0600-\u06FF]/.test(lesson.title.fa)) errors.push(`lesson ${lesson.id}: title.fa missing Persian`);
  if (!lesson.desc.fa?.trim() || !/[\u0600-\u06FF]/.test(lesson.desc.fa)) errors.push(`lesson ${lesson.id}: desc.fa missing Persian`);
  for (const [i, slide] of lesson.slides.entries()) {
    if (!slide.title.en?.trim() || !slide.title.fa?.trim()) errors.push(`lesson ${lesson.id} slide ${i}: title missing`);
    if (!slide.body.en?.trim() || !slide.body.fa?.trim()) errors.push(`lesson ${lesson.id} slide ${i}: body missing`);
    if (slide.tip && (!slide.tip.en?.trim() || !slide.tip.fa?.trim())) errors.push(`lesson ${lesson.id} slide ${i}: tip missing`);
    if (!/[\u0600-\u06FF]/.test(slide.body.fa ?? "")) errors.push(`lesson ${lesson.id} slide ${i}: body.fa lacks Persian`);
    const ep = placeholders(slide.body.en).join(",");
    const fp = placeholders(slide.body.fa).join(",");
    if (ep !== fp) errors.push(`lesson ${lesson.id} slide ${i}: placeholder mismatch`);
  }
}
for (const quest of QUESTS) {
  if (!/[\u0600-\u06FF]/.test(quest.title.fa) || !/[\u0600-\u06FF]/.test(quest.desc.fa)) errors.push(`quest ${quest.id}: FA copy missing`);
  for (const task of quest.tasks) {
    if (!task.title.en || !task.title.fa || !task.hint.en || !task.hint.fa) errors.push(`quest ${quest.id}/${task.id}: bilingual copy missing`);
    if (!/[\u0600-\u06FF]/.test(task.title.fa) || !/[\u0600-\u06FF]/.test(task.hint.fa)) errors.push(`quest ${quest.id}/${task.id}: FA copy lacks Persian`);
    if (placeholders(task.title.en).join(",") !== placeholders(task.title.fa).join(",")) errors.push(`quest ${quest.id}/${task.id}: title placeholder mismatch`);
    if (placeholders(task.hint.en).join(",") !== placeholders(task.hint.fa).join(",")) errors.push(`quest ${quest.id}/${task.id}: hint placeholder mismatch`);
  }
}
for (const [type, entry] of Object.entries(FRIENDLY_ERROR_CATALOG)) {
  for (const field of ["title", "detail", "hint"] as const) {
    const [enText, faText] = entry[field];
    if (!enText?.trim() || !faText?.trim()) errors.push(`friendly error ${type}.${field}: missing EN/FA`);
    else if (!/[\u0600-\u06FF]/.test(faText)) errors.push(`friendly error ${type}.${field}: FA lacks Persian`);
    if (placeholders(enText).join(",") !== placeholders(faText).join(",")) errors.push(`friendly error ${type}.${field}: placeholder mismatch`);
  }
}
for (const [code, entry] of Object.entries(DIAGNOSTIC_TEMPLATES)) {
  for (const lang of ["en", "fa"] as const) {
    for (const text of entry[lang]) {
      if (!text?.trim()) errors.push(`diagnostic ${code}.${lang}: empty text`);
    }
  }
  if (!/[\u0600-\u06FF]/.test(entry.fa.join(" "))) errors.push(`diagnostic ${code}: FA lacks Persian`);
  for (let i = 0; i < 2; i++) {
    if (placeholders(entry.en[i]).join(",") !== placeholders(entry.fa[i]).join(",")) errors.push(`diagnostic ${code}.slot${i}: placeholder mismatch`);
  }
}

console.log(`UI keys: EN=${enKeys.length} FA=${faKeys.length} (${enKeys.length === faKeys.length ? "parity" : "MISMATCH"})`);
console.log(`Lessons: ${LESSONS.length}, Quests: ${QUESTS.length}, friendly errors: ${Object.keys(FRIENDLY_ERROR_CATALOG).length}, diagnostics: ${Object.keys(DIAGNOSTIC_TEMPLATES).length}`);
console.log(`Spanish override keys: ${Object.keys(flatten(es)).length} (rest falls back to English)`);

if (errors.length) {
  console.error(`i18n audit failed with ${errors.length} issue(s):`);
  for (const e of errors) console.error(" - " + e);
  process.exit(1);
}
console.log("i18n audit passed: EN/FA parity, placeholders, Persian coverage and long-form content verified.");

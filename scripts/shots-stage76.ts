#!/usr/bin/env bun
// Stage 76 browser evidence: Settings -> About creator corner exact EN/FA
// strings + link, small muted style, handle absent from home/other screens,
// plus desktop+phone screenshots.
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { startServer } from "../packages/core/src/server";
import { capture } from "./screenshot";

const ROOT = join(import.meta.dir, "..");
const OUT = join(ROOT, "docs/perf/v7-voice-evidence.json");
mkdirSync(join(ROOT, "docs/screenshots"), { recursive: true });
mkdirSync(join(ROOT, "docs/perf"), { recursive: true });
const port = 4980;
const server = startServer(port);
const base = `http://127.0.0.1:${port}`;
const failures: string[] = [];
const evidence: any = { stage: 76, about: [], home: [] };
const EXPECT = {
  en: "Made by Amin · Telegram: @mozrd",
  fa: "ساختهٔ امین · تلگرام: \u200e@mozrd",
};
const CHECK = `(() => {
  const card = document.querySelector('[data-testid=about-card]');
  const corner = document.querySelector('[data-testid=creator-corner]');
  const link = document.querySelector('[data-testid=creator-link]');
  const cs = corner ? getComputedStyle(corner) : null;
  const a = link ? getComputedStyle(link) : null;
  const handleCount = (document.body.innerText.match(/@mozrd/g) || []).length;
  return JSON.stringify({
    hasCard: !!card,
    cornerText: (corner?.textContent || '').trim(),
    cornerTextRaw: corner?.textContent || '',
    href: link?.getAttribute('href') || '',
    target: link?.getAttribute('target') || '',
    rel: link?.getAttribute('rel') || '',
    fontSize: cs ? parseFloat(cs.fontSize) : 0,
    color: cs?.color || '',
    bg: cs?.backgroundColor || '',
    border: cs?.borderStyle || '',
    handleCount,
    dir: document.documentElement.dir,
    overflowX: document.documentElement.scrollWidth > innerWidth + 1,
  });
})()`;

try {
  for (const lang of ["en", "fa"]) {
    for (const vp of [{ label: "desktop", width: 1366, height: 768 }, { label: "phone", width: 390, height: 844 }]) {
      const label = `${vp.label}-${lang}`;
      const res = await capture(`${base}/?skipTour=1&guided=0&view=settings&lang=${lang}`, `docs/screenshots/stage76-about-${label}.png`, vp.width, vp.height, {
        waitMs: 400,
        steps: [
          { type: "waitFor", selector: "[data-testid=about-card]", timeoutMs: 10000 },
          { type: "evaluate", expression: CHECK },
        ],
      });
      if (res.errors.length) failures.push(`${label}: page errors ${res.errors.join("; ")}`);
      const out = JSON.parse(String(res.evaluations[res.evaluations.length - 1] ?? "{}"));
      if (!out.hasCard) failures.push(`${label}: about card missing`);
      if (out.cornerTextRaw !== EXPECT[lang as "en" | "fa"]) failures.push(`${label}: creator text mismatch ${JSON.stringify(out.cornerTextRaw)} expected ${JSON.stringify(EXPECT[lang as "en" | "fa"])}`);
      if (out.href !== "https://t.me/mozrd") failures.push(`${label}: href ${out.href}`);
      if (out.target !== "_blank") failures.push(`${label}: target ${out.target}`);
      if (!out.rel.includes("noopener")) failures.push(`${label}: rel ${out.rel}`);
      if (!(out.fontSize > 0 && out.fontSize <= 13)) failures.push(`${label}: font-size ${out.fontSize} > 13px`);
      if (out.bg !== "rgba(0, 0, 0, 0)" && out.bg !== "transparent") failures.push(`${label}: creator corner has card background ${out.bg}`);
      if (out.border !== "none") failures.push(`${label}: creator corner has border ${out.border}`);
      if (out.handleCount !== 1) failures.push(`${label}: @mozrd appears ${out.handleCount} times on settings`);
      if (out.overflowX) failures.push(`${label}: horizontal overflow`);
      if (lang === "fa" && out.dir !== "rtl") failures.push(`${label}: not RTL`);
      evidence.about.push({ label, ...out, expected: EXPECT[lang as "en" | "fa"] });
      console.log(`stage76 about ${label}: text=${JSON.stringify(out.cornerTextRaw)} fs=${out.fontSize} href=${out.href} handles=${out.handleCount}`);
    }
    // Home must not contain the handle or old marketing footer string.
    const resHome = await capture(`${base}/?skipTour=1&guided=0&lang=${lang}`, `docs/screenshots/stage76-home-${lang}.png`, 1366, 768, {
      waitMs: 350,
      steps: [{ type: "waitFor", selector: "[data-testid=home-screen]", timeoutMs: 10000 }, { type: "evaluate", expression: `(() => JSON.stringify({ text: document.body.innerText, handle: /@mozrd/.test(document.body.innerText), oldFooter: /Made with care|Works offline on|با عشق ساخته شده|آفلاین روی ویندوز/.test(document.body.innerText), footer: !!document.querySelector('footer.footer') }))()` }],
    });
    if (resHome.errors.length) failures.push(`home-${lang}: page errors ${resHome.errors.join("; ")}`);
    const h = JSON.parse(String(resHome.evaluations[0] ?? "{}"));
    if (h.handle) failures.push(`home-${lang}: creator handle appears on home`);
    if (h.oldFooter) failures.push(`home-${lang}: old marketing footer text still visible`);
    if (h.footer) failures.push(`home-${lang}: old footer element still rendered`);
    evidence.home.push({ lang, handle: h.handle, oldFooter: h.oldFooter, footer: h.footer });
    console.log(`stage76 home ${lang}: handle=${h.handle} oldFooter=${h.oldFooter} footer=${h.footer}`);
  }
} finally {
  server.stop(true);
}
writeFileSync(OUT, JSON.stringify(evidence, null, 2) + "\n");
console.log("Wrote", OUT);
if (failures.length) { console.error("Stage 76 failures:", failures); process.exit(1); }
console.log("Stage 76 about/creator corner passed (exact EN/FA strings, href/rel, muted style, handle absent from home).");

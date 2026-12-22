#!/usr/bin/env bun
// Stage 25 browser evidence: share links/bundles, block comments + badges,
// version history with visual diff/restore, classroom mode + link import,
// and local-first collaboration readiness (EN/FA).
import { startServer } from "../packages/core/src/server";
import { capture } from "./screenshot";
import { mkdirSync } from "node:fs";

const server = startServer(4891);
mkdirSync("docs/screenshots", { recursive: true });
const base = "http://127.0.0.1:4891";

const setup = `
  window.__fails = [];
  window.__check = (cond, msg) => { if (!cond) window.__fails.push(msg); };
  window.__wait = (ms) => new Promise(r => setTimeout(r, ms));
  window.__waitUntil = async (fn, ms = 12000) => { const s = Date.now(); while (Date.now() - s < ms) { try { if (fn()) return true; } catch {} await __wait(70); } return false; };
  window.__setVal = (el, v) => { const proto = el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : el.tagName === 'SELECT' ? HTMLSelectElement.prototype : HTMLInputElement.prototype; Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); };
  true;
`;

const newProject = (name: string) => `
  (async () => {
    const click = (sel) => { const el = document.querySelector(sel); if (!el) throw new Error('missing ' + sel); el.click(); };
    click('[data-testid=start-building]'); await __wait(220);
    __setVal(document.querySelector('[data-testid=wizard-name]'), ${JSON.stringify(name)}); await __wait(100);
    click('[data-testid=starter-blank]'); await __wait(100);
    click('[data-testid=wizard-create]'); await __wait(250);
    click('[data-testid=wizard-open-workspace]'); await __wait(1300);
    const ws = window.__pythoniaWorkspace;
    const mk = (type, fields = {}) => {
      const b = ws.newBlock(type); b.initSvg(); b.render();
      for (const [k, v] of Object.entries(fields)) b.setFieldValue(v, k);
      return b;
    };
    const num = mk('py_number', { NUM: '3' });
    const assign = mk('py_assign', { NAME: 'x' });
    assign.getInput('VALUE').connection.connect(num.outputConnection);
    const v = mk('py_var', { NAME: 'x' });
    const pr = mk('py_print');
    pr.getInput('VALUE').connection.connect(v.outputConnection);
    assign.nextConnection.connect(pr.previousConnection);
    window.__testIds = { num: num.id, assign: assign.id, print: pr.id };
    await __wait(800);
    try { ws.zoomToFit(); } catch {}
    return JSON.stringify(window.__fails);
  })()
`;

const checkComments = (lang: string) => `
  (async () => {
    const click = (sel) => { const el = document.querySelector(sel); if (!el) throw new Error('missing ' + sel); el.click(); };
    const ws = window.__pythoniaWorkspace;
    const pr = ws.getBlockById(window.__testIds.print);
    try { pr.select(); } catch (e) { window.__fails.push('select block failed: ' + e); }
    await __wait(250);
    click('[data-testid=comments-open]');
    let ok = await __waitUntil(() => document.querySelector('[data-testid=comments-dialog]'), 4000);
    __check(ok, 'comments dialog did not open');
    const heading = document.querySelector('#comments-title')?.textContent || '';
    if (${JSON.stringify(lang)} === 'fa') __check(/[\\u0600-\\u06FF]/.test(heading), 'comments title not Persian: ' + heading);
    else __check(heading.includes('Comments'), 'comments title not English: ' + heading);
    const sel = document.querySelector('[data-testid=comment-selected-block]')?.textContent || '';
    const cleanId = (s) => String(s).replace(/[^A-Za-z0-9]/g, '');
    __check(cleanId(sel).includes(cleanId(window.__testIds.print).slice(0, 6)), 'selected block not shown in comments dialog: ' + sel);
    __check((document.querySelector('[data-testid=comment-add]')?.disabled ?? true), 'add button should be disabled before text');
    __setVal(document.querySelector('[data-testid=comment-author]'), 'Ms. Sara'); await __wait(60);
    __setVal(document.querySelector('[data-testid=comment-input]'), 'Nice print block!'); await __wait(60);
    click('[data-testid=comment-add]');
    ok = await __waitUntil(() => document.querySelector('[data-testid=comment-item]'), 4000);
    __check(ok, 'comment was not added');
    const item = document.querySelector('[data-testid=comment-item]');
    __check((item?.textContent || '').includes('Ms. Sara'), 'comment author missing');
    __check((item?.textContent || '').includes('Nice print block!'), 'comment text missing');
    __check(item?.getAttribute('data-resolved') === 'false', 'new comment should be open');
    __check(localStorage.getItem('pythonia.comments.v1')?.includes('Nice print block!'), 'comment not persisted');
    click('[data-testid=comments-close]'); await __wait(350);
    __check(!!document.querySelector('[data-testid=block-comment-badge]'), 'block comment badge missing');
    const badge = document.querySelector('[data-testid=block-comment-badge]');
    __check(badge?.getAttribute('data-block') === window.__testIds.print, 'comment badge attached to wrong block');
    click('[data-testid=comments-open]');
    await __waitUntil(() => document.querySelector('[data-testid=comment-item]'), 4000);
    click('[data-testid=comment-resolve]');
    ok = await __waitUntil(() => document.querySelector('[data-testid=comment-item]')?.getAttribute('data-resolved') === 'true', 3000);
    __check(ok, 'comment did not resolve');
    click('[data-testid=comments-close]'); await __wait(400);
    __check(!document.querySelector('[data-testid=block-comment-badge]'), 'resolved comment badge should disappear');
    return JSON.stringify(window.__fails);
  })()
`;

const checkHistory = (lang: string) => `
  (async () => {
    const click = (sel) => { const el = document.querySelector(sel); if (!el) throw new Error('missing ' + sel); el.click(); };
    click('[data-testid=history-open]');
    let ok = await __waitUntil(() => document.querySelector('[data-testid=history-dialog]'), 4000);
    __check(ok, 'history dialog did not open');
    const heading = document.querySelector('#history-title')?.textContent || '';
    if (${JSON.stringify(lang)} === 'fa') __check(/[\\u0600-\\u06FF]/.test(heading), 'history title not Persian: ' + heading);
    else __check(heading.includes('Version history'), 'history title not English: ' + heading);
    __check(!!document.querySelector('[data-testid=history-empty]'), 'history should start empty');
    __setVal(document.querySelector('[data-testid=history-label]'), 'Before edit'); await __wait(80);
    click('[data-testid=history-save]');
    ok = await __waitUntil(() => document.querySelector('[data-testid=history-item]'), 4000);
    __check(ok, 'version snapshot not listed');
    __check((document.querySelector('[data-testid=history-item]')?.textContent || '').includes('Before edit'), 'snapshot label missing');
    __check(localStorage.getItem('pythonia.history.v1')?.includes('Before edit'), 'snapshot not persisted');
    click('[data-testid=history-close]'); await __wait(350);

    const ws = window.__pythoniaWorkspace;
    ws.getBlockById(window.__testIds.num).setFieldValue('9', 'NUM');
    ok = await __waitUntil(() => (document.querySelector('.live-code-scroll')?.textContent || '').includes('x = 9'), 6000);
    __check(ok, 'live code did not update to x = 9');
    await __wait(500);

    click('[data-testid=history-open]');
    await __waitUntil(() => document.querySelector('[data-testid=history-item]'), 4000);
    click('[data-testid=history-compare]');
    ok = await __waitUntil(() => document.querySelectorAll('[data-testid=history-diff-line]').length > 0, 5000);
    __check(ok, 'history diff did not render');
    const lines = [...document.querySelectorAll('[data-testid=history-diff-line]')];
    __check(lines.some(el => el.dataset.kind === 'del' && (el.textContent || '').includes('x = 3')), 'diff missing removed x = 3 line');
    __check(lines.some(el => el.dataset.kind === 'add' && (el.textContent || '').includes('x = 9')), 'diff missing added x = 9 line');
    const summary = document.querySelector('[data-testid=history-summary]')?.textContent || '';
    __check(/\\+1/.test(summary) && /-1/.test(summary), 'diff summary counts wrong: ' + summary);
    click('[data-testid=history-restore]');
    ok = await __waitUntil(() => !document.querySelector('[data-testid=history-dialog]'), 4000);
    __check(ok, 'history dialog did not close after restore');
    ok = await __waitUntil(() => {
      const code = document.querySelector('.live-code-scroll')?.textContent || '';
      return code.includes('x = 3') && !code.includes('x = 9');
    }, 7000);
    __check(ok, 'restore did not bring back x = 3: ' + (document.querySelector('.live-code-scroll')?.textContent || ''));
    const restored = window.__pythoniaWorkspace.getAllBlocks().find(b => b.type === 'py_number')?.getFieldValue('NUM');
    __check(restored === '3', 'restored block value should be 3, got ' + restored);
    return JSON.stringify(window.__fails);
  })()
`;

const checkClassroom = (lang: string) => `
  (async () => {
    const click = (sel) => { const el = document.querySelector(sel); if (!el) throw new Error('missing ' + sel); el.click(); };
    click('[data-testid=classroom-open]');
    let ok = await __waitUntil(() => document.querySelector('[data-testid=classroom-dialog]'), 4000);
    __check(ok, 'classroom dialog did not open');
    const heading = document.querySelector('#classroom-title')?.textContent || '';
    if (${JSON.stringify(lang)} === 'fa') __check(/[\\u0600-\\u06FF]/.test(heading), 'classroom title not Persian: ' + heading);
    else __check(heading.includes('Classroom mode'), 'classroom title not English: ' + heading);

    __setVal(document.querySelector('[data-testid=classroom-class-input]'), 'Python 101');
    __setVal(document.querySelector('[data-testid=classroom-teacher-input]'), 'Ms. Sara');
    __setVal(document.querySelector('[data-testid=classroom-instructions-input]'), 'Greet everyone by name.');
    __setVal(document.querySelector('[data-testid=classroom-tasks-input]'), 'Change the greeting\\nAdd a loop');
    await __wait(100);
    click('[data-testid=classroom-create]');
    ok = await __waitUntil(() => (document.querySelector('[data-testid=classroom-link]')?.value || '').includes('classroom=PYIA-CLASS1.'), 5000);
    __check(ok, 'classroom link was not generated');
    const link = document.querySelector('[data-testid=classroom-link]')?.value || '';
    window.__classroomLink = link;
    __check(localStorage.getItem('pythonia.classroom.v1')?.includes('Python 101'), 'classroom kit not persisted');
    click('[data-testid=classroom-start]');
    ok = await __waitUntil(() => document.querySelector('[data-testid=classroom-banner]'), 4000);
    __check(ok, 'classroom banner did not appear after start');
    const banner = document.querySelector('[data-testid=classroom-banner]');
    __check((banner?.textContent || '').includes('Python 101'), 'banner missing class name');
    __check((banner?.textContent || '').includes('Ms. Sara'), 'banner missing teacher');
    __check((document.querySelector('[data-testid=classroom-instructions]')?.textContent || '').includes('Greet everyone by name.'), 'banner missing instructions');
    const tasks = [...document.querySelectorAll('[data-testid=classroom-task]')];
    __check(tasks.length === 2, 'banner should show 2 tasks, got ' + tasks.length);
    const first = tasks.find(t => t.dataset.task === 'Change the greeting');
    first?.click();
    ok = await __waitUntil(() => (document.querySelector('[data-testid=classroom-banner]')?.textContent || '').includes('1'), 3000);
    __check(ok && first?.checked === true, 'classroom task checkbox did not update progress');
    click('[data-testid=classroom-close]'); await __wait(300);
    return JSON.stringify(window.__fails);
  })()
`;

const checkShare = (lang: string, title: string) => `
  (async () => {
    const click = (sel) => { const el = document.querySelector(sel); if (!el) throw new Error('missing ' + sel); el.click(); };
    click('[data-testid=share-open]');
    let ok = await __waitUntil(() => document.querySelector('[data-testid=share-dialog]'), 4000);
    __check(ok, 'share dialog did not open');
    const heading = document.querySelector('#share-title')?.textContent || '';
    if (${JSON.stringify(lang)} === 'fa') __check(/[\\u0600-\\u06FF]/.test(heading), 'share title not Persian: ' + heading);
    else __check(heading.includes('Share this project'), 'share title not English: ' + heading);
    __setVal(document.querySelector('[data-testid=share-title-input]'), ${JSON.stringify(title)}); await __wait(80);
    __setVal(document.querySelector('[data-testid=share-author-input]'), 'Ada'); await __wait(80);
    __setVal(document.querySelector('[data-testid=share-note-input]'), 'Try changing the greeting!'); await __wait(80);
    click('[data-testid=share-generate]');
    ok = await __waitUntil(() => (document.querySelector('[data-testid=share-link]')?.value || '').includes('share=PYIA1.'), 5000);
    __check(ok, 'share link was not generated');
    __check(!!document.querySelector('[data-testid=share-ready]'), 'share ready notice missing');
    __check(localStorage.getItem('pythonia.author.v1') === 'Ada', 'author not persisted');
    const link = document.querySelector('[data-testid=share-link]')?.value || '';
    const beforeCount = JSON.parse(localStorage.getItem('pythonia.projects') || '[]').length;

    // Invalid import should show a friendly localized error.
    __setVal(document.querySelector('[data-testid=share-import-input]'), 'not-a-share-link'); await __wait(80);
    click('[data-testid=share-import-btn]');
    ok = await __waitUntil(() => document.querySelector('[data-testid=share-import-error]'), 3000);
    __check(ok, 'invalid share link did not show error');
    const err = document.querySelector('[data-testid=share-import-error]')?.textContent || '';
    if (${JSON.stringify(lang)} === 'fa') __check(/[\\u0600-\\u06FF]/.test(err), 'share error not Persian: ' + err);

    // Valid import creates a fresh project copy and opens it.
    __setVal(document.querySelector('[data-testid=share-import-input]'), link); await __wait(100);
    click('[data-testid=share-import-btn]');
    ok = await __waitUntil(() => !document.querySelector('[data-testid=share-dialog]') && (document.querySelector('.workspace-title')?.textContent || '') === ${JSON.stringify(title)}, 7000);
    __check(ok, 'shared project did not import/open with expected title: ' + (document.querySelector('.workspace-title')?.textContent || ''));
    const afterCount = JSON.parse(localStorage.getItem('pythonia.projects') || '[]').length;
    __check(afterCount === beforeCount + 1, 'importing share should add one project');
    __check((document.querySelector('.live-code-scroll')?.textContent || '').includes('print(x)'), 'imported project lost its blocks');

    // Re-open share dialog with a freshly generated link for the screenshot.
    click('[data-testid=share-open]');
    await __waitUntil(() => document.querySelector('[data-testid=share-dialog]'), 4000);
    __setVal(document.querySelector('[data-testid=share-title-input]'), ${JSON.stringify(title)}); await __wait(80);
    click('[data-testid=share-generate]');
    await __waitUntil(() => (document.querySelector('[data-testid=share-link]')?.value || '').includes('share=PYIA1.'), 5000);
    await __wait(350);
    return JSON.stringify({ fails: window.__fails, classroomLink: window.__classroomLink || '' });
  })()
`;

const checkClassroomImport = (lang: string) => `
  (async () => {
    const click = (sel) => { const el = document.querySelector(sel); if (!el) throw new Error('missing ' + sel); el.click(); };
    let ok = await __waitUntil(() => document.querySelector('[data-testid=workspace]'), 8000);
    __check(ok, 'classroom link did not open workspace');
    const title = document.querySelector('.workspace-title')?.textContent || '';
    __check(!!title, 'classroom imported project has no title');
    ok = await __waitUntil(() => document.querySelector('[data-testid=classroom-banner]'), 5000);
    __check(ok, 'classroom link did not activate classroom mode');
    const banner = document.querySelector('[data-testid=classroom-banner]');
    __check((banner?.textContent || '').includes('Python 101'), 'imported classroom missing class name');
    __check((banner?.textContent || '').includes('Add a loop'), 'imported classroom missing tasks');
    const tasks = [...document.querySelectorAll('[data-testid=classroom-task]')];
    __check(tasks.length === 2, 'imported classroom should have 2 tasks');
    const first = tasks.find(t => t.dataset.task === 'Change the greeting');
    first?.click();
    ok = await __waitUntil(() => first?.checked === true, 2500);
    __check(ok, 'imported classroom task toggle failed');
    __check(!location.search.includes('classroom='), 'classroom query param was not stripped after import');
    __check(localStorage.getItem('pythonia.classroom.v1')?.includes('"active":true'), 'imported classroom state not saved active');
    await __wait(350);
    return JSON.stringify(window.__fails);
  })()
`;

const checkHistoryShot = `
  (async () => {
    const click = (sel) => { const el = document.querySelector(sel); if (!el) throw new Error('missing ' + sel); el.click(); };
    click('[data-testid=history-open]');
    await __waitUntil(() => document.querySelector('[data-testid=history-dialog]'), 4000);
    __setVal(document.querySelector('[data-testid=history-label]'), 'v1: x = 3'); await __wait(80);
    click('[data-testid=history-save]');
    await __waitUntil(() => document.querySelector('[data-testid=history-item]'), 4000);
    click('[data-testid=history-close]'); await __wait(350);
    const ws = window.__pythoniaWorkspace;
    ws.getBlockById(window.__testIds.num).setFieldValue('9', 'NUM');
    await __wait(1100);
    click('[data-testid=history-open]');
    await __waitUntil(() => document.querySelector('[data-testid=history-item]'), 4000);
    click('[data-testid=history-compare]');
    await __waitUntil(() => document.querySelectorAll('[data-testid=history-diff-line]').length > 0, 5000);
    await __wait(350);
    return JSON.stringify(window.__fails);
  })()
`;

let failures: string[] = [];
try {
  for (const [lang, name, title] of [
    ["en", "Collab Lab", "Shared Hello"],
    ["fa", "آزمایشگاه همکاری", "سلام اشتراکی"],
  ] as const) {
    const res = await capture(`${base}/?skipTour=1&lang=${lang}`, `docs/screenshots/stage25-collab-${lang}.png`, 1440, 1050, {
      waitMs: 700,
      steps: [
        { type: "evaluate", expression: setup },
        { type: "evaluate", expression: newProject(name) },
        { type: "evaluate", expression: checkComments(lang) },
        { type: "evaluate", expression: checkHistory(lang) },
        { type: "evaluate", expression: checkClassroom(lang) },
        { type: "evaluate", expression: checkShare(lang, title) },
      ],
    });
    const allFails = new Set<string>();
    let classroomLink = "";
    for (const ev of res.evaluations.slice(1)) {
      try {
        const parsed = JSON.parse(String(ev));
        if (Array.isArray(parsed)) for (const m of parsed) allFails.add(m);
        else if (parsed && typeof parsed === "object") {
          for (const m of parsed.fails ?? []) allFails.add(m);
          if (parsed.classroomLink) classroomLink = parsed.classroomLink;
        }
      } catch { /* ignore non-JSON */ }
    }
    for (const m of allFails) failures.push(`${lang}: ${m}`);
    if (res.errors.length) failures.push(...res.errors.map((e: string) => `${lang} pageerror: ${e}`));
    console.log(`stage25 flow ${lang}: ${res.errors.length} page errors, ${allFails.size} failed checks`);
    if (!classroomLink) failures.push(`${lang}: classroom link not captured for import test`);

    // History visual-diff screenshot.
    const hist = await capture(`${base}/?skipTour=1&lang=${lang}`, `docs/screenshots/stage25-history-${lang}.png`, 1440, 950, {
      waitMs: 650,
      steps: [
        { type: "evaluate", expression: setup },
        { type: "evaluate", expression: newProject(`${name} History`) },
        { type: "evaluate", expression: checkHistoryShot },
      ],
    });
    if (hist.errors.length) failures.push(...hist.errors.map((e: string) => `${lang} history pageerror: ${e}`));

    // Open the generated classroom link in a fresh browser profile.
    if (classroomLink) {
      const cls = await capture(
        `${base}/?skipTour=1&lang=${lang}&classroom=${encodeURIComponent(classroomLink.split("classroom=")[1] ?? "")}`,
        `docs/screenshots/stage25-classroom-${lang}.png`,
        1440, 950,
        {
          waitMs: 1200,
          steps: [
            { type: "evaluate", expression: setup },
            { type: "evaluate", expression: checkClassroomImport(lang) },
          ],
        },
      );
      const clsFails = new Set<string>();
      for (const ev of cls.evaluations.slice(1)) {
        try {
          const parsed = JSON.parse(String(ev));
          if (Array.isArray(parsed)) for (const m of parsed) clsFails.add(m);
        } catch { /* ignore */ }
      }
      for (const m of clsFails) failures.push(`${lang} classroom-link: ${m}`);
      if (cls.errors.length) failures.push(...cls.errors.map((e: string) => `${lang} classroom-link pageerror: ${e}`));
      console.log(`stage25 classroom link ${lang}: ${cls.errors.length} page errors, ${clsFails.size} failed checks`);
    }
  }
} finally {
  server.stop(true);
}

if (failures.length) {
  console.error("Stage 25 failures:", [...new Set(failures)]);
  process.exit(1);
}
console.log("Stage 25 flow passed: share links/import, block comments + badges, version history diff/restore, classroom kits + link import, local-first presence (EN/FA)");

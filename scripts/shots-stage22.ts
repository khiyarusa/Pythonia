#!/usr/bin/env bun
// Stage 22 browser evidence: new Python-coverage blocks (walrus, f-string
// format specs, class keywords/metaclass, advanced dataclass options) map
// through Blockly -> IR -> live Python, with EN/FA screenshots.
import { startServer } from "../packages/core/src/server";
import { capture } from "./screenshot";
import { mkdirSync } from "node:fs";

const server = startServer(4887);
mkdirSync("docs/screenshots", { recursive: true });
const base = "http://127.0.0.1:4887";

const setup = `
  window.__fails = [];
  window.__check = (cond, msg) => { if (!cond) window.__fails.push(msg); };
  window.__wait = (ms) => new Promise(r => setTimeout(r, ms));
  window.__setVal = (el, v) => { const proto = HTMLInputElement.prototype; Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); };
  true;
`;

const buildBlocks = (name: string) => `
  (async () => {
    const click = (sel) => { const el = document.querySelector(sel); if (!el) throw new Error('missing ' + sel); el.click(); };
    click('[data-testid=start-building]'); await __wait(220);
    __setVal(document.querySelector('[data-testid=wizard-name]'), ${JSON.stringify(name)}); await __wait(100);
    click('[data-testid=starter-blank]'); await __wait(100);
    click('[data-testid=wizard-create]'); await __wait(250);
    click('[data-testid=wizard-open-workspace]'); await __wait(1300);
    const ws = window.__pythoniaWorkspace;
    const mk = (type, fields = {}) => {
      const b = ws.newBlock(type);
      b.initSvg(); b.render();
      for (const [k, v] of Object.entries(fields)) b.setFieldValue(v, k);
      return b;
    };
    const attach = (parent, inputName, child) => {
      const conn = parent.getInput(inputName)?.connection;
      const ok = conn ? conn.connect(child.outputConnection) : false;
      if (!ok) throw new Error('connect failed: ' + parent.type + '.' + inputName + ' <- ' + child.type);
      return parent;
    };
    const chain = (blocks) => {
      for (let i = 0; i < blocks.length - 1; i++) blocks[i].nextConnection.connect(blocks[i + 1].previousConnection);
    };

    // 1) print(n := 3)
    const walrus = mk('py_walrus', { NAME: 'n' });
    attach(walrus, 'VALUE', mk('py_number', { NUM: '3' }));
    const pWalrus = mk('py_print');
    attach(pWalrus, 'VALUE', walrus);
    pWalrus.moveBy(30, 10);

    // 2) msg = f"Total: {value:.2f}"
    const fmt = mk('py_fstring', { BEFORE: 'Total: ', FORMAT: '.2f', AFTER: '' });
    attach(fmt, 'VALUE', mk('py_number', { NUM: '3.25' }));
    const sMsg = mk('py_assign', { NAME: 'msg' });
    attach(sMsg, 'VALUE', fmt);
    sMsg.moveBy(30, 120);

    // 3) class Widget(metaclass=Meta):
    const body = mk('py_assign', { NAME: 'value' });
    attach(body, 'VALUE', mk('py_number', { NUM: '1' }));
    const cls = mk('py_class', { NAME: 'Widget', BASES: '', KEYWORDS: 'metaclass=Meta' });
    cls.getInput('DO').connection.connect(body.previousConnection);
    cls.moveBy(30, 230);

    // 4) @dataclass(frozen=True, slots=True) class Config: name: str
    const field = mk('py_field', { NAME: 'name', TYPE: 'str' });
    const dc = mk('py_dataclass', { NAME: 'Config', OPTIONS: '(frozen=True, slots=True)' });
    dc.getInput('DO').connection.connect(field.previousConnection);
    dc.moveBy(30, 430);

    await __wait(650);
    try { ws.zoomToFit(); } catch { /* ignore */ }
    await __wait(450);

    const search = document.querySelector('[data-testid=block-search]');
    __setVal(search, 'walrus'); await __wait(260);
    const hit = document.querySelector('[data-testid=search-result]');
    __check(!!hit && hit.dataset.type === 'py_walrus', 'search did not find py_walrus: ' + (hit && hit.dataset.type));
    search.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    await __wait(120);

    const code = [...document.querySelectorAll('[data-testid=code-line]')].map(el => el.textContent || '').join('\\n');
    window.__code = code;
    __check(code.includes('(n := 3)'), 'walrus code missing: ' + code);
    __check(code.includes('{3.25:.2f}'), 'f-string format code missing: ' + code);
    __check(code.includes('class Widget(metaclass=Meta):'), 'metaclass class code missing: ' + code);
    __check(code.includes('@dataclass(frozen=True, slots=True)'), 'dataclass options code missing: ' + code);
    __check(code.includes('class Config:'), 'dataclass class code missing: ' + code);
    __check(!document.querySelector('[data-testid=crash-screen]'), 'crash screen shown');
    return JSON.stringify(window.__fails);
  })()
`;

let failures: string[] = [];
try {
  for (const [lang, name] of [["en", "Coverage Lab"], ["fa", "آزمایشگاه پوشش"]] as const) {
    const res = await capture(`${base}/?skipTour=1&lang=${lang}`, `docs/screenshots/stage22-python-coverage-${lang}.png`, 1440, 1000, {
      waitMs: 700,
      steps: [
        { type: "evaluate", expression: setup },
        { type: "evaluate", expression: buildBlocks(name) },
      ],
    });
    const last = res.evaluations[res.evaluations.length - 1];
    try {
      const parsed = JSON.parse(String(last));
      for (const m of parsed) failures.push(`${lang}: ${m}`);
    } catch {
      failures.push(`${lang}: unparseable result: ${String(last)}`);
    }
    if (res.errors.length) failures.push(...res.errors.map((e: string) => `${lang} pageerror: ${e}`));
    console.log(`stage22 flow ${lang}: ${res.errors.length} page errors`);
  }
} finally {
  server.stop(true);
}

if (failures.length) {
  console.error("Stage 22 failures:", failures);
  process.exit(1);
}
console.log("Stage 22 flow passed: walrus, f-string formats, class keywords/metaclass, advanced dataclass blocks -> live Python (EN/FA)");

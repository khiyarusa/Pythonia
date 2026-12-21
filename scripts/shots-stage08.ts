#!/usr/bin/env bun
// Stage 08 screenshots + browser checks: core blocks pack bridge, live code, and run.
import { startServer } from "../packages/core/src/server";
import { capture } from "./screenshot";
import { mkdirSync } from "node:fs";

const server = startServer(4781);
mkdirSync("docs/screenshots", { recursive: true });
const base = "http://127.0.0.1:4781";

function buildFlow(name: string, searchQuery: string, searchType: string, searchExample: string): string {
  return `
    (async () => {
      const failures = [];
      const assert = (cond, msg) => { if (!cond) failures.push(msg); };
      const wait = (ms) => new Promise(r => setTimeout(r, ms));
      const waitUntil = async (fn, ms = 9000) => {
        const start = Date.now();
        while (Date.now() - start < ms) { if (fn()) return true; await wait(90); }
        return false;
      };
      const setVal = (el, v) => {
        const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
        setter.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true }));
      };
      const click = (sel) => { const el = document.querySelector(sel); if (!el) throw new Error('missing ' + sel); el.click(); };
      click('[data-testid=start-building]'); await wait(220);
      setVal(document.querySelector('[data-testid=wizard-name]'), ${JSON.stringify(name)}); await wait(100);
      click('[data-testid=starter-blank]'); await wait(100);
      click('[data-testid=wizard-create]'); await wait(250);
      click('[data-testid=wizard-open-workspace]'); await wait(1300);

      // Block search with EN/FA localized names and examples
      const search = document.querySelector('[data-testid=block-search]');
      setVal(search, ${JSON.stringify(searchQuery)}); await wait(300);
      const results = [...document.querySelectorAll('[data-testid=search-result]')];
      const hit = results.find(r => r.dataset.type === ${JSON.stringify(searchType)});
      assert(!!hit, 'search missing ${searchType}: ' + results.map(r => r.dataset.type).join(','));
      assert((hit?.textContent || '').includes(${JSON.stringify(searchExample)}), 'search example missing in ${searchType}');
      search.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      await wait(150);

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
        for (let i = 0; i < blocks.length - 1; i++) {
          const ok = blocks[i].nextConnection.connect(blocks[i + 1].previousConnection);
          if (!ok) throw new Error('chain failed: ' + blocks[i].type + ' -> ' + blocks[i + 1].type);
        }
        return blocks[0];
      };
      const varB = (n) => mk('py_var', { NAME: n });
      const numB = (n) => mk('py_number', { NUM: String(n) });
      const textB = (s) => mk('py_text', { TEXT: s });
      const printB = (expr) => { const p = mk('py_print'); attach(p, 'VALUE', expr); return p; };
      const num = (n) => mk('py_number', { NUM: String(n) });
      const text = (s) => mk('py_text', { TEXT: s });
      const v = (n) => mk('py_var', { NAME: n });
      const cmp = (a, op, b) => { const c = mk('py_compare', { OP: op }); attach(c, 'A', a); attach(c, 'B', b); return c; };

      // numbers = [3, 1, 4]
      const sNumbers = mk('py_assign', { NAME: 'numbers' });
      attach(sNumbers, 'VALUE', mk('py_list', { ITEMS: '3, 1, 4' }));
      const sTotal = mk('py_assign', { NAME: 'total' });
      attach(sTotal, 'VALUE', num(0));

      // for n in numbers: total += n; if n > 3: break; continue
      const sFor = mk('py_for', { VAR: 'n' });
      attach(sFor, 'LIST', v('numbers'));
      const sAug = mk('py_augassign', { VAR: 'total', OP: '+=' });
      attach(sAug, 'VALUE', v('n'));
      const sIfBreak = mk('py_if');
      attach(sIfBreak, 'COND', cmp(v('n'), '>', num(3)));
      const sBreak = mk('py_break');
      sIfBreak.getInput('DO').connection.connect(sBreak.previousConnection);
      const sContinue = mk('py_continue');
      chain([sAug, sIfBreak, sContinue]);
      sFor.getInput('DO').connection.connect(sAug.previousConnection);

      // numbers.append(5)
      const sAppend = mk('py_list_append');
      attach(sAppend, 'ITEM', num(5));
      attach(sAppend, 'LIST', v('numbers'));

      // greeting = f"Total is {total}"
      const sGreeting = mk('py_assign', { NAME: 'greeting' });
      const fstr = mk('py_fstring', { BEFORE: 'Total is ', AFTER: '' });
      attach(fstr, 'VALUE', v('total'));
      attach(sGreeting, 'VALUE', fstr);

      // print(greeting); print(len(numbers))
      const pGreeting = printB(v('greeting'));
      const pLen = printB(attach(mk('py_len'), 'VALUE', v('numbers')));

      // if total > 5: print("big") else: print("small")
      const sIfElse = mk('py_ifelse');
      attach(sIfElse, 'COND', cmp(v('total'), '>', num(5)));
      const pBig = printB(text('big'));
      const pSmall = printB(text('small'));
      sIfElse.getInput('DO').connection.connect(pBig.previousConnection);
      sIfElse.getInput('ELSE').connection.connect(pSmall.previousConnection);

      // print(int("7") + 1); print(str(total)); print(numbers[3])
      const sToNum = mk('py_to_num', { OP: 'int' });
      attach(sToNum, 'VALUE', text('7'));
      const sAdd = mk('py_math', { OP: '+' });
      attach(sAdd, 'A', sToNum);
      attach(sAdd, 'B', num(1));
      const pAdd = printB(sAdd);
      const pStr = printB(attach(mk('py_to_str'), 'VALUE', v('total')));
      const sGet = mk('py_list_get');
      attach(sGet, 'INDEX', num(3));
      attach(sGet, 'LIST', v('numbers'));
      const pGet = printB(sGet);

      // if not total < 5 and len(numbers) > 2: print("ok")
      const notB = mk('py_not');
      attach(notB, 'VALUE', cmp(v('total'), '<', num(5)));
      const lenB = mk('py_len');
      attach(lenB, 'VALUE', v('numbers'));
      const boolB = mk('py_boolop', { OP: 'and' });
      attach(boolB, 'A', notB);
      attach(boolB, 'B', cmp(lenB, '>', num(2)));
      const sIfOk = mk('py_if');
      attach(sIfOk, 'COND', boolB);
      const pOk = printB(text('ok'));
      sIfOk.getInput('DO').connection.connect(pOk.previousConnection);

      chain([sNumbers, sTotal, sFor, sAppend, sGreeting, pGreeting, pLen, sIfElse, pAdd, pStr, pGet, sIfOk]);
      ws.cleanUp();
      ws.zoomToFit();
      await wait(1100);

      // live code contains generated Python for all new blocks
      const code = [...document.querySelectorAll('[data-testid=code-line]')].map(l => l.textContent).join('\\n');
      for (const needle of ['numbers = [3, 1, 4]', 'total += n', 'break', 'continue', 'numbers.append(5)', 'Total is ', 'len(numbers)', 'else:', 'int("7") + 1', 'str(total)', 'numbers[3]', 'not total < 5 and len(numbers) > 2']) {
        assert(code.includes(needle), 'live code missing: ' + needle);
      }
      const saved = JSON.parse(localStorage.getItem('pythonia.ir.' + JSON.parse(localStorage.getItem('pythonia.projects'))[0].id));
      const rawIr = JSON.stringify(saved);
      for (const kind of ['augassign', 'break', 'continue', 'joinedstr', 'call', 'subscript', 'boolop', 'unaryop']) {
        assert(rawIr.includes('"kind":"' + kind + '"'), 'IR missing kind: ' + kind);
      }

      // run the generated program
      click('[data-testid=run-button]');
      assert(await waitUntil(() => document.querySelector('[data-testid=runner-status]')?.dataset.status === 'exited'), 'program did not finish');
      assert(document.querySelector('[data-testid=runner-status]')?.dataset.exit === '0', 'program exited nonzero: ' + document.querySelector('[data-testid=runner-status]')?.dataset.exit);
      const out = document.querySelector('[data-testid=console-output]')?.textContent || '';
      const lines = out.trim().split('\\n').map(l => l.trim());
      for (const expected of ['Total is 8', '4', 'big', '8', '8', '5', 'ok']) {
        assert(lines.includes(expected), 'expected output line missing: ' + expected + ' in ' + JSON.stringify(lines));
      }
      assert(!document.querySelector('[data-testid=runner-error]'), 'unexpected friendly error');
      return JSON.stringify(failures);
    })()
  `;
}

let failures: string[] = [];
try {
  const cases = [
    ["en", "Core Blocks Lab", "length", "py_len", "len(items)"],
    ["fa", "آزمایشگاه بلوک‌های پایه", "طول", "py_len", "len(items)"],
  ] as const;
  for (const [lang, name, q, type, example] of cases) {
    const res = await capture(`${base}/?skipTour=1&lang=${lang}&wizard=1`, `docs/screenshots/stage08-blocks-${lang}.png`, 1440, 1150, {
      evaluate: buildFlow(name, q, type, example),
      waitMs: 1800,
    });
    failures.push(...JSON.parse(res.evaluate ?? "[]"));
    if (res.errors.length) failures.push(...res.errors.map((e: string) => "pageerror: " + e));
    console.log("saved stage08-blocks-" + lang);
  }

  // Search dropdown with examples screenshot (EN)
  const searchFlow = `
    (async () => {
      ${buildFlow("Search Showcase", "if", "py_ifelse", "else:").slice(buildFlow("x", "if", "py_ifelse", "else:").indexOf("const failures"), buildFlow("x", "if", "py_ifelse", "else:").indexOf("// Block search"))}
      return 'ok';
    })()
  `;
  void searchFlow;
} finally {
  server.stop(true);
}

if (failures.length) {
  console.error("Stage 08 failures:", failures);
  process.exit(1);
}
console.log("Stage 08 browser flow passed: new core blocks build via Blockly -> IR -> live Python -> Run, output verified (EN+FA), search examples localized");

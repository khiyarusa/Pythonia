#!/usr/bin/env bun
// Stage 10 screenshots + browser checks: async, comprehensions, generators, with, type hints.
import { startServer } from "../packages/core/src/server";
import { capture } from "./screenshot";
import { mkdirSync } from "node:fs";

const server = startServer(4801);
mkdirSync("docs/screenshots", { recursive: true });
const base = "http://127.0.0.1:4801";

function flow(name: string, query: string): string {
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

      const search = document.querySelector('[data-testid=block-search]');
      setVal(search, ${JSON.stringify(query)}); await wait(300);
      const hits = [...document.querySelectorAll('[data-testid=search-result]')];
      const hit = hits.find(r => r.dataset.type === 'py_async_method');
      assert(!!hit, 'search did not find py_async_method: ' + hits.map(r => r.dataset.type).join(','));
      assert((hit?.textContent || '').includes('async def'), 'async example missing');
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
      const v = (n) => mk('py_var', { NAME: n });
      const text = (s) => mk('py_text', { TEXT: s });
      const num = (n) => mk('py_number', { NUM: String(n) });
      const attr = (obj, a) => { const b = mk('py_attr', { ATTR: a }); attach(b, 'VALUE', obj); return b; };
      const printB = (expr) => { const p = mk('py_print'); attach(p, 'VALUE', expr); return p; };
      const math = (op, a, b) => { const m = mk('py_math', { OP: op }); attach(m, 'A', a); attach(m, 'B', b); return m; };
      const cmp = (a, op, b) => { const c = mk('py_compare', { OP: op }); attach(c, 'A', a); attach(c, 'B', b); return c; };
      const call1 = (fnExpr, arg) => { const c = mk('py_call'); attach(c, 'FUNC', fnExpr); if (arg) attach(c, 'ARG', arg); return c; };
      const assign = (name, value) => { const a = mk('py_assign', { NAME: name }); attach(a, 'VALUE', value); return a; };
      const rangeCall = (n) => call1(v('range'), num(n));

      const sImport = mk('py_import', { MODULE: 'asyncio' });

      // squares = [n * n for n in range(5)]
      const lc1 = mk('py_listcomp', { VAR: 'n' });
      attach(lc1, 'ELT', math('*', v('n'), v('n')));
      attach(lc1, 'ITER', rangeCall(5));
      const sSquares = assign('squares', lc1);
      const pSquares = printB(v('squares'));

      // evens = [n for n in range(6) if n % 2 == 0]
      const lc2 = mk('py_listcomp', { VAR: 'n' });
      attach(lc2, 'ELT', v('n'));
      attach(lc2, 'ITER', rangeCall(6));
      attach(lc2, 'IF', cmp(math('%', v('n'), num(2)), '==', num(0)));
      const sEvens = assign('evens', lc2);
      const pEvens = printB(v('evens'));

      // lookup = {n: n * n for n in range(3)}
      const dc = mk('py_dictcomp', { VAR: 'n' });
      attach(dc, 'KEY', v('n'));
      attach(dc, 'VALUE', math('*', v('n'), v('n')));
      attach(dc, 'ITER', rangeCall(3));
      const sDict = assign('lookup', dc);
      const pDict = printB(v('lookup'));

      // unique = {n for n in range(3)}; print(len(unique))
      const sc = mk('py_setcomp', { VAR: 'n' });
      attach(sc, 'ELT', v('n'));
      attach(sc, 'ITER', rangeCall(3));
      const sSet = assign('unique', sc);
      const lenU = mk('py_len'); attach(lenU, 'VALUE', v('unique'));
      const pLen = printB(lenU);

      // total = sum(x * x for x in range(4))
      const ge = mk('py_genexp', { VAR: 'x' });
      attach(ge, 'ELT', math('*', v('x'), v('x')));
      attach(ge, 'ITER', rangeCall(4));
      const sTotal = assign('total', call1(v('sum'), ge));
      const pTotal = printB(v('total'));

      // count: int = 5
      const sCount = mk('py_field', { NAME: 'count', TYPE: 'int' });
      attach(sCount, 'VALUE', num(5));
      const pCount = printB(v('count'));

      // def double(x: int) -> int: return x * 2
      const retDouble = mk('py_return'); attach(retDouble, 'VALUE', math('*', v('x'), num(2)));
      const mDouble = mk('py_method', { NAME: 'double', PARAMS: 'x: int', RETURNS: 'int', DECORATOR: '' });
      mDouble.getInput('DO').connection.connect(retDouble.previousConnection);
      const pDouble = printB(call1(v('double'), num(5)));

      // def count_up(n: int): for i in range(n): yield i
      const yInner = mk('py_yield_stmt'); attach(yInner, 'VALUE', v('i'));
      const forGen = mk('py_for', { VAR: 'i' });
      attach(forGen, 'LIST', call1(v('range'), v('n')));
      forGen.getInput('DO').connection.connect(yInner.previousConnection);
      const mCount = mk('py_method', { NAME: 'count_up', PARAMS: 'n: int', RETURNS: '', DECORATOR: '' });
      mCount.getInput('DO').connection.connect(forGen.previousConnection);

      // for v in count_up(3): print(v)
      const forUse = mk('py_for', { VAR: 'v' });
      attach(forUse, 'LIST', call1(v('count_up'), num(3)));
      const pV = printB(v('v'));
      forUse.getInput('DO').connection.connect(pV.previousConnection);

      // with open("demo.txt", "w") as fh: fh.write("hi"); print("inside with")
      const withB = mk('py_with', { ASNAME: 'fh' });
      attach(withB, 'CONTEXT', mk('py_raw_expr', { CODE: 'open("demo.txt", "w")' }));
      const writeCall = call1(attr(v('fh'), 'write'), text('hi'));
      const exprWrite = mk('py_exprstmt'); attach(exprWrite, 'VALUE', writeCall);
      const pInside = printB(text('inside with'));
      chain([exprWrite, pInside]);
      withB.getInput('DO').connection.connect(exprWrite.previousConnection);

      // async def main() -> str: await asyncio.sleep(0); return "async ok"
      const sleepCall = call1(attr(v('asyncio'), 'sleep'), num(0));
      const awaitB = mk('py_await'); attach(awaitB, 'VALUE', sleepCall);
      const exprAwait = mk('py_exprstmt'); attach(exprAwait, 'VALUE', awaitB);
      const retMain = mk('py_return'); attach(retMain, 'VALUE', text('async ok'));
      chain([exprAwait, retMain]);
      const mMain = mk('py_async_method', { NAME: 'main', PARAMS: '', RETURNS: 'str' });
      mMain.getInput('DO').connection.connect(exprAwait.previousConnection);
      const pAsync = printB(call1(attr(v('asyncio'), 'run'), call1(v('main'))));

      // async def agen(): for i in range(2): yield i
      const yAg = mk('py_yield_stmt'); attach(yAg, 'VALUE', v('i'));
      const forAg = mk('py_for', { VAR: 'i' });
      attach(forAg, 'LIST', rangeCall(2));
      forAg.getInput('DO').connection.connect(yAg.previousConnection);
      const mAgen = mk('py_async_method', { NAME: 'agen', PARAMS: '', RETURNS: '' });
      mAgen.getInput('DO').connection.connect(forAg.previousConnection);

      // async def consume(): async for item in agen(): print(item)
      const af = mk('py_async_for', { VAR: 'item' });
      attach(af, 'LIST', call1(v('agen')));
      const pItem = printB(v('item'));
      af.getInput('DO').connection.connect(pItem.previousConnection);
      const mConsume = mk('py_async_method', { NAME: 'consume', PARAMS: '', RETURNS: '' });
      mConsume.getInput('DO').connection.connect(af.previousConnection);

      // asyncio.run(consume())
      const runConsume = call1(attr(v('asyncio'), 'run'), call1(v('consume')));
      const exprRunConsume = mk('py_exprstmt'); attach(exprRunConsume, 'VALUE', runConsume);

      chain([
        sImport, sSquares, pSquares, sEvens, pEvens, sDict, pDict, sSet, pLen, sTotal, pTotal,
        sCount, pCount, mDouble, pDouble, mCount, forUse, withB, mMain, pAsync, mAgen, mConsume, exprRunConsume,
      ]);
      ws.cleanUp();
      ws.zoomToFit();
      await wait(1300);

      const code = [...document.querySelectorAll('[data-testid=code-line]')].map(l => l.textContent).join('\\n');
      for (const needle of [
        'import asyncio', 'squares = [n * n for n in range(5)]', 'evens = [n for n in range(6) if n % 2 == 0]',
        'lookup = {n: n * n for n in range(3)}', 'unique = {n for n in range(3)}', 'sum((x * x for x in range(4)))',
        'count: int = 5', 'def double(x: int) -> int:', 'return x * 2', 'def count_up(n: int):', 'yield i',
        'for v in count_up(3):', 'with open("demo.txt", "w") as fh:', 'fh.write("hi")',
        'async def main() -> str:', 'await asyncio.sleep(0)', 'return "async ok"', 'print(asyncio.run(main()))',
        'async def agen():', 'async def consume():', 'async for item in agen():',
      ]) {
        assert(code.includes(needle), 'live code missing: ' + needle);
      }
      const saved = JSON.parse(localStorage.getItem('pythonia.ir.' + JSON.parse(localStorage.getItem('pythonia.projects'))[0].id));
      const rawIr = JSON.stringify(saved);
      for (const kind of ['listcomp', 'dictcomp', 'setcomp', 'genexp', 'with', 'await', 'yield', 'functiondef']) {
        assert(rawIr.includes('"kind":"' + kind + '"'), 'IR missing kind: ' + kind);
      }
      assert(rawIr.includes('"isAsync":true'), 'IR missing async markers');
      assert(rawIr.includes('"type":"int"'), 'IR missing type hint');

      click('[data-testid=run-button]');
      assert(await waitUntil(() => document.querySelector('[data-testid=runner-status]')?.dataset.status === 'exited'), 'program did not finish');
      assert(document.querySelector('[data-testid=runner-status]')?.dataset.exit === '0', 'exited nonzero: ' + document.querySelector('[data-testid=runner-status]')?.dataset.exit);
      const out = (document.querySelector('[data-testid=console-output]')?.textContent || '').trim();
      const lines = out.split('\\n').map(l => l.trim());
      const expected = ['[0, 1, 4, 9, 16]', '[0, 2, 4]', '{0: 0, 1: 1, 2: 4}', '3', '14', '5', '10', '0', '1', '2', 'inside with', 'async ok', '0', '1'];
      assert(JSON.stringify(lines) === JSON.stringify(expected), 'unexpected output: ' + JSON.stringify(lines));
      assert(!document.querySelector('[data-testid=runner-error]'), 'unexpected friendly error');
      return JSON.stringify(failures);
    })()
  `;
}

let failures: string[] = [];
try {
  for (const [lang, name, q] of [["en", "Advanced Lab", "async"], ["fa", "آزمایشگاه پیشرفته", "ناهمگام"]] as const) {
    const res = await capture(`${base}/?skipTour=1&lang=${lang}&wizard=1`, `docs/screenshots/stage10-advanced-${lang}.png`, 1440, 1150, {
      evaluate: flow(name, q),
      waitMs: 1800,
    });
    failures.push(...JSON.parse(res.evaluate ?? "[]"));
    if (res.errors.length) failures.push(...res.errors.map((e: string) => "pageerror: " + e));
    console.log("saved stage10-advanced-" + lang);
  }
} finally {
  server.stop(true);
}

if (failures.length) {
  console.error("Stage 10 failures:", failures);
  process.exit(1);
}
console.log("Stage 10 browser flow passed: async/await/async for, list/dict/set comprehensions + filter, generator expression, yield generator, with context manager, typed var/function -> live code -> run with exact output (EN+FA)");

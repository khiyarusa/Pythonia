#!/usr/bin/env bun
// Stage 09 screenshots + browser checks: OOP blocks -> IR -> live Python -> Run.
import { startServer } from "../packages/core/src/server";
import { capture } from "./screenshot";
import { mkdirSync } from "node:fs";

const server = startServer(4791);
mkdirSync("docs/screenshots", { recursive: true });
const base = "http://127.0.0.1:4791";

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

      // search finds OOP blocks with localized examples
      const search = document.querySelector('[data-testid=block-search]');
      setVal(search, ${JSON.stringify(query)}); await wait(300);
      const hits = [...document.querySelectorAll('[data-testid=search-result]')];
      const clsHit = hits.find(r => r.dataset.type === 'py_class');
      assert(!!clsHit, 'search did not find py_class: ' + hits.map(r => r.dataset.type).join(','));
      assert((clsHit?.textContent || '').includes('class Dog'), 'class example missing');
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
      const fstr = (before, expr, after) => { const b = mk('py_fstring', { BEFORE: before, AFTER: after }); attach(b, 'VALUE', expr); return b; };
      const printB = (expr) => { const p = mk('py_print'); attach(p, 'VALUE', expr); return p; };
      const method = (name, params, returns, decorator, bodyFirst) => {
        const m = mk('py_method', { NAME: name, PARAMS: params, RETURNS: returns, DECORATOR: decorator });
        m.getInput('DO').connection.connect(bodyFirst.previousConnection);
        return m;
      };
      const bodyStmt = (block) => block;

      // enum Color: RED = 1, BLUE = 2
      const eRed = mk('py_assign', { NAME: 'RED' }); attach(eRed, 'VALUE', num(1));
      const eBlue = mk('py_assign', { NAME: 'BLUE' }); attach(eBlue, 'VALUE', num(2));
      chain([eRed, eBlue]);
      const sEnum = mk('py_enum', { NAME: 'Color' });
      sEnum.getInput('DO').connection.connect(eRed.previousConnection);

      // @dataclass class Point: x: int; y: int = 0
      const fx = mk('py_field', { NAME: 'x', TYPE: 'int' });
      const fy = mk('py_field', { NAME: 'y', TYPE: 'int' }); attach(fy, 'VALUE', num(0));
      chain([fx, fy]);
      const sData = mk('py_dataclass', { NAME: 'Point' });
      sData.getInput('DO').connection.connect(fx.previousConnection);

      // class Greeter with __init__, greet, @staticmethod shout
      const initSet = mk('py_set_attr', { ATTR: 'name' });
      attach(initSet, 'OBJ', v('self'));
      attach(initSet, 'VALUE', v('name'));
      const mInit = method('__init__', 'self, name: str', 'None', '', initSet);
      const greetRet = mk('py_return'); attach(greetRet, 'VALUE', fstr('Hello, ', attr(v('self'), 'name'), '!'));
      const mGreet = method('greet', 'self', 'str', '', greetRet);
      const shoutRet = mk('py_return'); attach(shoutRet, 'VALUE', fstr('', v('text'), '!'));
      const mShout = method('shout', 'text: str', 'str', 'staticmethod', shoutRet);
      chain([mInit, mGreet, mShout]);
      const sGreeter = mk('py_class', { NAME: 'Greeter', BASES: '' });
      sGreeter.getInput('DO').connection.connect(mInit.previousConnection);

      // class Dog(Greeter) overrides greet
      const dogRet = mk('py_return'); attach(dogRet, 'VALUE', fstr('Woof, ', attr(v('self'), 'name'), '!'));
      const mDogGreet = method('greet', 'self', 'str', '', dogRet);
      const sDog = mk('py_class', { NAME: 'Dog', BASES: 'Greeter' });
      sDog.getInput('DO').connection.connect(mDogGreet.previousConnection);

      // top-level usage
      const sG = mk('py_assign', { NAME: 'g' });
      const callGreeter = mk('py_call'); attach(callGreeter, 'FUNC', v('Greeter')); attach(callGreeter, 'ARG', text('Ada'));
      attach(sG, 'VALUE', callGreeter);
      const pGreet = printB((() => { const c = mk('py_call'); attach(c, 'FUNC', attr(v('g'), 'greet')); return c; })());
      const sDogObj = mk('py_assign', { NAME: 'dog' });
      const callDog = mk('py_call'); attach(callDog, 'FUNC', v('Dog')); attach(callDog, 'ARG', text('Rex'));
      attach(sDogObj, 'VALUE', callDog);
      const pDogGreet = printB((() => { const c = mk('py_call'); attach(c, 'FUNC', attr(v('dog'), 'greet')); return c; })());
      const pShout = printB((() => { const c = mk('py_call'); attach(c, 'FUNC', attr(v('Greeter'), 'shout')); attach(c, 'ARG', text('hi')); return c; })());
      const sPt = mk('py_assign', { NAME: 'pt' }); attach(sPt, 'VALUE', mk('py_raw_expr', { CODE: 'Point(3, 4)' }));
      const pX = printB(attr(v('pt'), 'x'));
      const pColor = printB(attr(v('Color'), 'BLUE'));

      chain([sEnum, sData, sGreeter, sDog, sG, pGreet, sDogObj, pDogGreet, pShout, sPt, pX, pColor]);
      ws.cleanUp();
      ws.zoomToFit();
      await wait(1200);

      const code = [...document.querySelectorAll('[data-testid=code-line]')].map(l => l.textContent).join('\\n');
      for (const needle of [
        'from dataclasses import dataclass', 'from enum import Enum', 'class Color(Enum):', 'RED = 1', '@dataclass',
        'class Point:', 'x: int', 'y: int = 0', 'class Greeter:', 'def __init__(self, name: str) -> None:',
        'self.name = name', 'def greet(self) -> str:', 'return f"Hello, {self.name}!"', '@staticmethod',
        'class Dog(Greeter):', 'return f"Woof, {self.name}!"',
      ]) {
        assert(code.includes(needle), 'live code missing: ' + needle);
      }
      const saved = JSON.parse(localStorage.getItem('pythonia.ir.' + JSON.parse(localStorage.getItem('pythonia.projects'))[0].id));
      const rawIr = JSON.stringify(saved);
      for (const kind of ['classdef', 'functiondef']) assert(rawIr.includes('"kind":"' + kind + '"'), 'IR missing ' + kind);
      assert(rawIr.includes('"decorators":["staticmethod"]'), 'IR missing staticmethod decorator');
      assert(rawIr.includes('"decorators":["dataclass"]'), 'IR missing dataclass decorator');
      assert(rawIr.includes('"bases":["Greeter"]'), 'IR missing Greeter base');

      click('[data-testid=run-button]');
      assert(await waitUntil(() => document.querySelector('[data-testid=runner-status]')?.dataset.status === 'exited'), 'program did not finish');
      assert(document.querySelector('[data-testid=runner-status]')?.dataset.exit === '0', 'exited nonzero: ' + document.querySelector('[data-testid=runner-status]')?.dataset.exit);
      const out = (document.querySelector('[data-testid=console-output]')?.textContent || '').trim();
      const expected = ['Hello, Ada!', 'Woof, Rex!', 'hi!', '3', 'Color.BLUE'];
      assert(JSON.stringify(out.split('\\n').map(l => l.trim())) === JSON.stringify(expected), 'unexpected output: ' + JSON.stringify(out));
      assert(!document.querySelector('[data-testid=runner-error]'), 'unexpected friendly error');
      return JSON.stringify(failures);
    })()
  `;
}

let failures: string[] = [];
try {
  for (const [lang, name, q] of [["en", "OOP Playground", "class"], ["fa", "زمین بازی شی‌گرا", "کلاس"]] as const) {
    const res = await capture(`${base}/?skipTour=1&lang=${lang}&wizard=1`, `docs/screenshots/stage09-oop-${lang}.png`, 1440, 1150, {
      evaluate: flow(name, q),
      waitMs: 1800,
    });
    failures.push(...JSON.parse(res.evaluate ?? "[]"));
    if (res.errors.length) failures.push(...res.errors.map((e: string) => "pageerror: " + e));
    console.log("saved stage09-oop-" + lang);
  }
} finally {
  server.stop(true);
}

if (failures.length) {
  console.error("Stage 09 failures:", failures);
  process.exit(1);
}
console.log("Stage 09 browser flow passed: enum, dataclass, class methods, staticmethod decorator, inheritance, attributes, calls -> live code with auto imports -> runs with exact output (EN+FA)");

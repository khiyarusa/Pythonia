#!/usr/bin/env bun
// Stage 23 browser evidence: real-world pack templates/filter + pack blocks
// map through Blockly -> IR -> live Python with auto-managed imports, EN/FA.
import { startServer } from "../packages/core/src/server";
import { capture } from "./screenshot";
import { mkdirSync } from "node:fs";

const server = startServer(4888);
mkdirSync("docs/screenshots", { recursive: true });
const base = "http://127.0.0.1:4888";

const setup = `
  window.__fails = [];
  window.__check = (cond, msg) => { if (!cond) window.__fails.push(msg); };
  window.__wait = (ms) => new Promise(r => setTimeout(r, ms));
  window.__setVal = (el, v) => { const proto = HTMLInputElement.prototype; Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); };
  true;
`;

const PACK_IDS = ["pack-web-fastapi", "pack-data-pandas", "pack-bots-telegram-discord", "pack-games-pygame", "pack-automation-files-http", "pack-ai-openai"];

const checkTemplates = `
  (async () => {
    const click = (sel) => { const el = document.querySelector(sel); if (!el) throw new Error('missing ' + sel); el.click(); };
    click('[data-testid=nav-templates]'); await __wait(500);
    __check(!!document.querySelector('[data-testid=templates-view]'), 'templates view missing');
    for (const id of ${JSON.stringify(PACK_IDS)}) {
      __check(!!document.querySelector('[data-testid=template-card-' + id + ']'), 'pack template card missing: ' + id);
    }
    for (const cat of ['web', 'data', 'bot', 'game', 'automation', 'ai']) {
      __check(!!document.querySelector('[data-testid=template-filter-' + cat + ']'), 'pack filter missing: ' + cat);
    }
    click('[data-testid=template-filter-ai]'); await __wait(300);
    const cards = [...document.querySelectorAll('.template-card')].map(el => el.dataset.testid);
    __check(cards.length === 1 && cards[0] === 'template-card-pack-ai-openai', 'AI filter wrong: ' + cards.join(','));
    click('[data-testid=nav-home]'); await __wait(300);
    return JSON.stringify(window.__fails);
  })()
`;

const buildBlocks = (name: string, searchQuery: string) => `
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
    const text = (v) => mk('py_text', { TEXT: v });

    const blocks = [];
    blocks.push(mk('py_web_app', { FRAMEWORK: 'fastapi', NAME: 'app' }));
    const route = mk('py_web_route', { FRAMEWORK: 'fastapi', METHOD: 'GET', PATH: '/hello', NAME: 'hello' });
    const ret = mk('py_return');
    attach(ret, 'VALUE', text('Hello web'));
    route.getInput('DO').connection.connect(ret.previousConnection);
    blocks.push(route);
    blocks.push(mk('py_pd_csv', { PATH: 'sales.csv', NAME: 'df' }));
    blocks.push(mk('py_pd_head', { NAME: 'df' }));
    blocks.push(mk('py_plot', { X: 'x', Y: 'y' }));
    blocks.push(mk('py_plot_show'));
    blocks.push(mk('py_bot_token', { NAME: 'token', ENV: 'TELEGRAM_BOT_TOKEN' }));
    blocks.push(mk('py_game_init'));
    blocks.push(mk('py_game_window', { WIDTH: '640', HEIGHT: '480' }));
    blocks.push(mk('py_game_draw_rect', { X: '10', Y: '10', WIDTH: '80', HEIGHT: '60' }));
    blocks.push(mk('py_game_flip'));
    blocks.push(mk('py_game_quit'));
    blocks.push(mk('py_http_get', { URL: 'https://example.com', NAME: 'response' }));
    blocks.push(mk('py_file_read', { PATH: 'notes.txt', NAME: 'notes' }));
    const fw = mk('py_file_write', { PATH: 'output.txt' });
    attach(fw, 'TEXT', text('saved'));
    blocks.push(fw);
    blocks.push(mk('py_ai_client', { NAME: 'client', KEY_ENV: 'OPENAI_API_KEY', BASE_ENV: 'OPENAI_BASE_URL' }));
    const ask = mk('py_ai_ask', { CLIENT: 'client' });
    attach(ask, 'PROMPT', text('Say hello'));
    const pAsk = mk('py_print');
    attach(pAsk, 'VALUE', ask);
    blocks.push(pAsk);
    chain(blocks);

    await __wait(900);
    try { ws.zoomToFit(); } catch { /* ignore */ }
    await __wait(450);

    const search = document.querySelector('[data-testid=block-search]');
    __setVal(search, ${JSON.stringify(searchQuery)}); await __wait(300);
    const hit = document.querySelector('[data-testid=search-result]');
    __check(!!hit && hit.dataset.type === 'py_ai_ask', 'pack search did not find py_ai_ask: ' + (hit && hit.dataset.type));
    search.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    await __wait(150);

    const code = [...document.querySelectorAll('[data-testid=code-line]')].map(el => el.textContent || '').join('\\n');
    window.__code = code;
    const expected = [
      'from fastapi import FastAPI',
      'app = FastAPI()',
      '@app.get("/hello")',
      'def hello():',
      'df = pd.read_csv("sales.csv")',
      'print(df.head())',
      'plt.plot(x, y)',
      'plt.show()',
      'token = os.getenv("TELEGRAM_BOT_TOKEN")',
      'pygame.init()',
      'screen = pygame.display.set_mode((640, 480))',
      'pygame.draw.rect(screen, "red", (10, 10, 80, 60))',
      'response = requests.get("https://example.com").text',
      'notes = Path("notes.txt").read_text(encoding="utf-8")',
      'with open("output.txt", "w", encoding="utf-8") as f:',
      'f.write("saved")',
      'client = OpenAI(api_key=os.getenv("OPENAI_API_KEY"), base_url=os.getenv("OPENAI_BASE_URL"))',
      'client.chat.completions.create',
      'choices[0].message.content',
      'import pandas as pd',
      'import matplotlib.pyplot as plt',
      'import pygame',
      'import requests',
      'import os',
      'from pathlib import Path',
      'from openai import OpenAI',
      'pygame.quit()',
    ];
    for (const frag of expected) __check(code.includes(frag), 'live code missing: ' + frag);
    __check(!document.querySelector('[data-testid=crash-screen]'), 'crash screen shown');
    return JSON.stringify(window.__fails);
  })()
`;

let failures: string[] = [];
try {
  for (const [lang, name, query] of [
    ["en", "Packs Lab", "ask AI"],
    ["fa", "آزمایشگاه بسته‌ها", "پرسش"],
  ] as const) {
    const res = await capture(`${base}/?skipTour=1&lang=${lang}`, `docs/screenshots/stage23-packs-${lang}.png`, 1440, 1000, {
      waitMs: 700,
      steps: [
        { type: "evaluate", expression: setup },
        { type: "evaluate", expression: checkTemplates },
        { type: "evaluate", expression: buildBlocks(name, query) },
      ],
    });
    for (const ev of res.evaluations.slice(1)) {
      try {
        const parsed = JSON.parse(String(ev));
        for (const m of parsed) failures.push(`${lang}: ${m}`);
      } catch {
        failures.push(`${lang}: unparseable result: ${String(ev)}`);
      }
    }
    if (res.errors.length) failures.push(...res.errors.map((e: string) => `${lang} pageerror: ${e}`));
    console.log(`stage23 flow ${lang}: ${res.errors.length} page errors`);

    // Template gallery screenshot with the pack filter showing all pack cards.
    const tplShot = await capture(`${base}/?skipTour=1&lang=${lang}`, `docs/screenshots/stage23-templates-${lang}.png`, 1440, 1000, {
      waitMs: 600,
      steps: [
        { type: "evaluate", expression: `document.querySelector('[data-testid=nav-templates]')?.click(); true` },
        { type: "wait", ms: 500 },
      ],
    });
    if (tplShot.errors.length) failures.push(...tplShot.errors.map((e: string) => `${lang} templates pageerror: ${e}`));
  }
} finally {
  server.stop(true);
}

if (failures.length) {
  console.error("Stage 23 failures:", failures);
  process.exit(1);
}
console.log("Stage 23 flow passed: packs templates/filter + pack blocks -> live Python with auto imports (EN/FA)");

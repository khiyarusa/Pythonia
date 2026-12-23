#!/usr/bin/env bun
// Runs inside the Android emulator CI job (stage 52+):
// installs the freshly built debug APK, launches it, drives the real WebView
// through Chrome DevTools Protocol (enabled for debug builds in MainActivity),
// creates a sample project, checks the generated Python code, opens Export,
// captures EN + FA phone screenshots, and fails on any crash/page error.
//
// Usage: bun run scripts/android-smoke.ts <apk-path> [out-dir]
import { mkdirSync, writeFileSync, existsSync } from "node:fs";
import { join } from "node:path";

const APK = process.argv[2];
const OUT = process.argv[3] ?? "android-artifacts";
const PACKAGE = "app.pythonia.mobile";
const ACTIVITY = ".MainActivity";
const CDP_PORT = 9229;

if (!APK || !existsSync(APK)) {
  console.error(`android-smoke: APK not found: ${APK ?? "(missing argument)"}`);
  process.exit(2);
}
mkdirSync(OUT, { recursive: true });

function findAdb(): string {
  const candidates = [
    process.env.ADB,
    process.env.ANDROID_HOME ? join(process.env.ANDROID_HOME, "platform-tools", "adb") : undefined,
    process.env.ANDROID_SDK_ROOT ? join(process.env.ANDROID_SDK_ROOT, "platform-tools", "adb") : undefined,
    join(process.env.HOME ?? "", "Android/Sdk/platform-tools/adb"),
    "adb",
  ].filter(Boolean) as string[];
  for (const c of candidates) {
    try {
      const r = Bun.spawnSync([c, "version"], { stdout: "pipe", stderr: "pipe" });
      if (r.exitCode === 0) return c;
    } catch { /* try next */ }
  }
  throw new Error("adb not found");
}
const ADB = findAdb();

function adb(args: string[], opts: { timeout?: number } = {}) {
  const r = Bun.spawnSync([ADB, ...args], { stdout: "pipe", stderr: "pipe", timeout: opts.timeout ?? 60000 });
  return {
    code: r.exitCode,
    stdout: Buffer.from(r.stdout).toString("utf8"),
    stderr: Buffer.from(r.stderr).toString("utf8"),
    raw: Buffer.from(r.stdout),
  };
}
function must(args: string[], label: string, timeout = 60000): string {
  const r = adb(args, { timeout });
  if (r.code !== 0) throw new Error(`${label} failed (${r.code}): ${r.stderr || r.stdout}`);
  return r.stdout;
}
function sleep(ms: number) { return Bun.sleep(ms); }

function makeClient(wsUrl: string) {
  return new Promise<{
    send: (method: string, params?: Record<string, unknown>) => Promise<any>;
    on: (cb: (msg: any) => void) => void;
    close: () => void;
  }>(async (resolve, reject) => {
    const ws = new WebSocket(wsUrl);
    await new Promise<void>((res, rej) => { ws.onopen = () => res(); ws.onerror = (e) => rej(e); });
    let seq = 0;
    const pending = new Map<number, { resolve: (v: any) => void; reject: (e: any) => void }>();
    const listeners: Array<(msg: any) => void> = [];
    ws.onmessage = (ev) => {
      const msg = JSON.parse(String(ev.data));
      if (msg.id && pending.has(msg.id)) {
        const p = pending.get(msg.id)!;
        pending.delete(msg.id);
        msg.error ? p.reject(new Error(JSON.stringify(msg.error))) : p.resolve(msg.result);
      } else {
        for (const l of listeners) l(msg);
      }
    };
    resolve({
      send: (method, params = {}) => new Promise((res, rej) => {
        const id = ++seq;
        pending.set(id, { resolve: res, reject: rej });
        ws.send(JSON.stringify({ id, method, params }));
      }),
      on: (cb) => listeners.push(cb),
      close: () => ws.close(),
    });
  });
}

async function shoot(name: string) {
  await sleep(350);
  const r = adb(["exec-out", "screencap", "-p"], { timeout: 30000 });
  if (r.code !== 0 || r.raw.length < 1000) throw new Error(`screencap failed: ${r.stderr}`);
  const path = join(OUT, name);
  writeFileSync(path, r.raw);
  console.log(`screenshot: ${path} (${r.raw.length} bytes)`);
}

const report: { steps: string[]; fails: string[]; errors: string[]; apk: string } = {
  steps: [],
  fails: [],
  errors: [],
  apk: APK,
};

try {
  console.log(`[1] Installing ${APK}`);
  const install = adb(["install", "-r", "-t", APK], { timeout: 180000 });
  if (install.code !== 0 || !/Success/i.test(install.stdout + install.stderr)) {
    throw new Error(`adb install failed: ${install.stdout}\n${install.stderr}`);
  }
  report.steps.push("installed");
  adb(["logcat", "-c"]);
  // Use a generous viewport-friendly density already provided by the AVD profile.
  console.log("[2] Launching app");
  const start = must(["shell", "am", "start", "-W", "-n", `${PACKAGE}/${ACTIVITY}`], "am start", 60000);
  console.log(start.trim());
  if (!/Status: ok/.test(start)) throw new Error(`activity did not start: ${start}`);
  report.steps.push("launched");

  // Wait for the app process and WebView debugging socket.
  let pid = "";
  let socketName = "";
  for (let i = 0; i < 45; i++) {
    await sleep(1000);
    const p = adb(["shell", "pidof", PACKAGE]);
    pid = p.stdout.trim().split(/\s+/)[0] ?? "";
    if (!pid) continue;
    const unix = adb(["shell", "cat", "/proc/net/unix"]).stdout;
    const m = unix.match(/@?(webview_devtools_remote_\d+)/);
    if (m) { socketName = m[1]; break; }
  }
  if (!pid) throw new Error("Pythonia process did not start");
  report.steps.push(`pid=${pid}`);
  if (!socketName) {
    // Capture what is on screen and fail clearly.
    await shoot("android-52-launch-failed.png");
    throw new Error("WebView devtools socket not found (debug WebView debugging disabled?)");
  }
  report.steps.push(`devtools=${socketName}`);
  must(["forward", `tcp:${CDP_PORT}`, `localabstract:${socketName}`], "adb forward");
  await sleep(1500);

  // Discover the page target.
  let pageWs = "";
  const deadline = Date.now() + 45000;
  while (Date.now() < deadline && !pageWs) {
    try {
      const list = (await (await fetch(`http://127.0.0.1:${CDP_PORT}/json/list`)).json()) as Array<{ type?: string; webSocketDebuggerUrl?: string; url?: string }>;
      const page = list.find((t) => t.type === "page" && t.webSocketDebuggerUrl) ?? list.find((t) => t.webSocketDebuggerUrl);
      pageWs = page?.webSocketDebuggerUrl ?? "";
      if (page) console.log("CDP page:", page.url);
    } catch { /* devtools endpoint not up yet */ }
    if (!pageWs) await sleep(600);
  }
  if (!pageWs) throw new Error("WebView CDP page target not found");
  // The WebView reports its own debugger port; rewrite host/port to our forwarded port.
  pageWs = pageWs.replace(/^ws:\/\/[^/]+/, `ws://127.0.0.1:${CDP_PORT}`);
  const client = await makeClient(pageWs);
  const pageErrors: string[] = [];
  client.on((msg: any) => {
    if (msg.method === "Runtime.exceptionThrown") {
      const d = msg.params?.exceptionDetails;
      pageErrors.push(d?.exception?.description ?? d?.text ?? "exception");
    }
  });
  await client.send("Runtime.enable").catch(() => {});
  await client.send("Page.enable").catch(() => {});

  async function evalJs(expression: string): Promise<any> {
    const r = await client.send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error("evaluate failed: " + JSON.stringify(r.exceptionDetails));
    return r.result?.value;
  }
  async function waitFor(selector: string, timeout = 15000): Promise<boolean> {
    const startAt = Date.now();
    while (Date.now() - startAt < timeout) {
      const ok = await evalJs(`!!document.querySelector(${JSON.stringify(selector)})`).catch(() => false);
      if (ok) return true;
      await sleep(300);
    }
    return false;
  }

  console.log("[3] Driving the app UI");
  if (!(await waitFor("[data-testid=home-screen], [data-testid=tour]", 45000))) {
    await shoot("android-52-timeout.png");
    throw new Error("app home did not render in WebView");
  }
  // First launch shows the welcome tour; skip it.
  if (await evalJs(`!!document.querySelector('[data-testid=tour]')`)) {
    await evalJs(`document.querySelector('[data-testid=tour-skip]')?.click()`);
    await sleep(400);
  }
  if (!(await waitFor("[data-testid=home-screen]"))) throw new Error("home screen missing after tour");

  await evalJs(`document.querySelector('[data-testid=home-screen]').dataset.lang = document.documentElement.lang`);
  await shoot("android-smoke-home-en.png");

  // Create a sample project through the real beginner wizard.
  const setup = await evalJs(`
    (async () => {
      const wait = (ms) => new Promise(r => setTimeout(r, ms));
      const waitUntil = async (fn, ms = 12000) => { const s = Date.now(); while (Date.now() - s < ms) { try { if (fn()) return true; } catch {} await wait(80); } return false; };
      const click = (sel) => { const el = document.querySelector(sel); if (!el) throw new Error('missing ' + sel); el.click(); };
      const setVal = (el, v) => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })); };
      const fails = [];
      click('[data-testid=start-building]');
      if (!await waitUntil(() => !!document.querySelector('[data-testid=wizard-name]'), 8000)) return JSON.stringify({ fails: ['wizard did not open'] });
      setVal(document.querySelector('[data-testid=wizard-name]'), 'Android Demo'); await wait(100);
      click('[data-testid=starter-hello]'); await wait(80);
      click('[data-testid=wizard-create]'); await wait(300);
      if (!document.querySelector('[data-testid=wizard-done]')) fails.push('wizard success missing');
      click('[data-testid=wizard-open-workspace]');
      if (!await waitUntil(() => !!document.querySelector('[data-testid=workspace]'), 12000)) fails.push('workspace did not open');
      if (document.querySelector('[data-testid=guided-skip]')) { click('[data-testid=guided-skip]'); await wait(200); }
      if (!await waitUntil(() => !!document.querySelector('[data-testid=editor-panel]'), 8000)) fails.push('block editor missing');
      click('[data-testid=drawer-code]'); await wait(400);
      if (!await waitUntil(() => !!document.querySelector('[data-testid=live-code-panel], .live-code-scroll'), 5000)) fails.push('live code drawer missing');
      const code = document.querySelector('[data-testid=live-code], .live-code-scroll, [data-drawer-panel=code]')?.textContent || '';
      const hasPython = /print\\(/.test(code);
      if (!hasPython) fails.push('generated Python code not visible: ' + code.slice(0, 120));
      const saved = Object.keys(localStorage).some(k => k.startsWith('pythonia.ir.'));
      if (!saved) fails.push('project was not autosaved');
      return JSON.stringify({ fails, hasPython, code: code.slice(0, 200) });
    })()
  `);
  const setupOut = JSON.parse(String(setup ?? "{}"));
  console.log("setup:", JSON.stringify(setupOut));
  if (setupOut.fails?.length) report.fails.push(...setupOut.fails);
  report.steps.push("project-created");
  await shoot("android-smoke-code-en.png");

  // Open Export and verify real generated project files/preview.
  const exportOut = await evalJs(`
    (async () => {
      const wait = (ms) => new Promise(r => setTimeout(r, ms));
      const waitUntil = async (fn, ms = 9000) => { const s = Date.now(); while (Date.now() - s < ms) { try { if (fn()) return true; } catch {} await wait(80); } return false; };
      const click = (sel) => { const el = document.querySelector(sel); if (!el) throw new Error('missing ' + sel); el.click(); };
      const fails = [];
      if (document.querySelector('[data-testid=drawer-code-close]')) click('[data-testid=drawer-code-close]');
      await wait(200);
      click('[data-testid=export-open]');
      if (!await waitUntil(() => !!document.querySelector('[data-testid=export-dialog]'), 8000)) return JSON.stringify({ fails: ['export dialog did not open'] });
      const preview = document.querySelector('[data-testid=export-code-preview]')?.textContent || '';
      if (!preview.includes('print(')) fails.push('export preview missing generated python');
      const files = [...document.querySelectorAll('[data-testid=export-file-row]')].map(el => el.getAttribute('data-path'));
      if (!files.includes('main.py')) fails.push('main.py missing in export list: ' + files.join(','));
      return JSON.stringify({ fails, files, preview: preview.slice(0, 120) });
    })()
  `);
  const exportParsed = JSON.parse(String(exportOut ?? "{}"));
  console.log("export:", JSON.stringify(exportParsed));
  if (exportParsed.fails?.length) report.fails.push(...exportParsed.fails);
  report.steps.push("export-preview-verified");
  await shoot("android-smoke-export-en.png");

  // Switch to Persian through the app language selector and verify RTL + Persian UI.
  const faOut = await evalJs(`
    (async () => {
      const wait = (ms) => new Promise(r => setTimeout(r, ms));
      const fails = [];
      const back = document.querySelector('[data-testid=export-close]');
      if (back) back.click();
      await wait(300);
      const sel = document.querySelector('#lang-select');
      if (!sel) return JSON.stringify({ fails: ['language select missing'] });
      const setter = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set;
      setter.call(sel, 'fa');
      sel.dispatchEvent(new Event('change', { bubbles: true }));
      await wait(500);
      if (document.documentElement.dir !== 'rtl') fails.push('FA did not switch to RTL');
      if (document.documentElement.lang !== 'fa') fails.push('lang attribute not fa');
      const text = document.body.innerText || '';
      if (!/[\\u0600-\\u06FF]/.test(text)) fails.push('no Persian text rendered');
      return JSON.stringify({ fails, dir: document.documentElement.dir });
    })()
  `);
  const faParsed = JSON.parse(String(faOut ?? "{}"));
  console.log("fa:", JSON.stringify(faParsed));
  if (faParsed.fails?.length) report.fails.push(...faParsed.fails);
  report.steps.push("fa-rtl-verified");
  await shoot("android-smoke-workspace-fa.png");

  // Reload persistence check: project should still be in localStorage after reload.
  const beforeReload = await evalJs(`Object.keys(localStorage).filter(k => k.startsWith('pythonia.ir.')).length`);
  await evalJs(`location.reload()`).catch(() => {});
  await sleep(3500);
  if (!(await waitFor("[data-testid=home-screen], [data-testid=workspace]", 20000))) {
    report.fails.push("app did not recover after reload");
  } else {
    const persisted = await evalJs(`Object.keys(localStorage).filter(k => k.startsWith('pythonia.ir.')).length`);
    if (Number(persisted) < Number(beforeReload)) report.fails.push(`autosave lost after reload: ${beforeReload} -> ${persisted}`);
    else report.steps.push("reload-persistence-verified");
  }

  report.errors.push(...pageErrors);
  const logcat = adb(["logcat", "-d", "-t", "800"]).stdout;
  if (new RegExp(`FATAL EXCEPTION|Process: ${PACKAGE}.*died|AndroidRuntime.*${PACKAGE}`, "i").test(logcat)) {
    report.fails.push("AndroidRuntime crash found in logcat");
    writeFileSync(join(OUT, "android-logcat.txt"), logcat);
  }
  const resumed = adb(["shell", "dumpsys", "activity", "activities"]).stdout;
  if (!resumed.includes(PACKAGE)) report.fails.push("Pythonia activity not present in dumpsys");
  if (pageErrors.length) report.fails.push(`page errors: ${pageErrors.join(" | ")}`);

  client.close();
} catch (err) {
  report.fails.push(String((err as Error)?.stack ?? err));
  try {
    const copy = adb(["logcat", "-d", "-t", "400"]).stdout;
    writeFileSync(join(OUT, "android-logcat.txt"), copy);
    await shoot("android-smoke-failure.png");
  } catch { /* ignore */ }
}

writeFileSync(join(OUT, "android-smoke.json"), JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
if (report.fails.length || report.errors.length) {
  console.error("ANDROID SMOKE FAILED");
  process.exit(1);
}
console.log("ANDROID SMOKE PASSED");

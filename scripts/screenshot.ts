#!/usr/bin/env bun
// Captures real screenshots of the built app in headless Chromium via CDP.
// Usage: bun run scripts/screenshot.ts <name> "<path?query>" [width] [height] [outDir]
import { startServer } from "../packages/core/src/server";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";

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
      send: (method, params = {}) =>
        new Promise((res, rej) => {
          const id = ++seq;
          pending.set(id, { resolve: res, reject: rej });
          ws.send(JSON.stringify({ id, method, params }));
        }),
      on: (cb) => listeners.push(cb),
      close: () => ws.close(),
    });
  });
}

export type CaptureStep =
  | { type: "evaluate"; expression: string }
  | { type: "key"; combo: string }
  | { type: "click"; selector: string }
  | { type: "wait"; ms: number }
  | { type: "navigate"; url: string }
  | { type: "waitFor"; selector: string; timeoutMs?: number }
  | { type: "drag"; selector: string; dx: number; dy: number; steps?: number }
  | { type: "screenshot"; path: string }
  | { type: "cpuThrottle"; rate: number }
  | { type: "media"; features: Array<{ name: string; value: string }> };

const KEY_INFO: Record<string, { key: string; code: string; vk: number; text?: string }> = {
  Tab: { key: "Tab", code: "Tab", vk: 9 },
  Escape: { key: "Escape", code: "Escape", vk: 27 },
  Enter: { key: "Enter", code: "Enter", vk: 13, text: "\r" },
  Space: { key: " ", code: "Space", vk: 32, text: " " },
  ArrowUp: { key: "ArrowUp", code: "ArrowUp", vk: 38 },
  ArrowDown: { key: "ArrowDown", code: "ArrowDown", vk: 40 },
  ArrowLeft: { key: "ArrowLeft", code: "ArrowLeft", vk: 37 },
  ArrowRight: { key: "ArrowRight", code: "ArrowRight", vk: 39 },
};

export async function capture(
  url: string,
  out: string,
  width = 1280,
  height = 820,
  opts: {
    waitMs?: number;
    fullPage?: boolean;
    click?: string;
    evaluate?: string;
    after?: () => Promise<void>;
    steps?: CaptureStep[];
  } = {},
) {
  const CHROME =
    process.env.CHROME_BIN ??
    ["/opt/google/chrome/chrome", "/usr/bin/google-chrome", "/usr/bin/google-chrome-stable", "/tmp/opencode/chs/chrome-headless-shell"]
      .find((p) => existsSync(p)) ??
    "google-chrome";
  const port = 9300 + Math.floor(Math.random() * 500);
  const profile = `/tmp/chrome-prof-${port}-${Date.now()}`;
  const policyDir = "/tmp";
  mkdirSync(policyDir, { recursive: true });
  mkdirSync(profile, { recursive: true });
  const policyPath = `${policyDir}/webgl-domains.txt`;
  const policyBody = "hatch-webgl-allowed-domains-v1\nexample.com\n";
  writeFileSync(policyPath, policyBody);
  const policySha = createHash("sha256").update(policyBody).digest("hex");

  const chrome = Bun.spawn(
    [
      CHROME,
      "--headless=new",
      "--no-sandbox",
      "--disable-gpu",
      "--disable-dev-shm-usage",
      "--disable-background-networking",
      "--disable-component-update",
      "--no-first-run",
      "--hide-scrollbars",
      "--force-device-scale-factor=1",
      `--remote-debugging-port=${port}`,
      `--user-data-dir=${profile}`,
      "--no-proxy-server",
      `--window-size=${width},${height}`,
      "about:blank",
    ],
    { stdout: "ignore", stderr: "pipe" },
  );
  let chromeErr = "";
  try {
    const errReader = (chrome.stderr as ReadableStream<Uint8Array>).getReader();
    const dec = new TextDecoder();
    void (async () => {
      try {
        while (true) {
          const { done, value } = await errReader.read();
          if (done) break;
          if (chromeErr.length < 4000) chromeErr += dec.decode(value, { stream: true });
        }
      } catch { /* ignore */ }
    })();
  } catch { /* ignore */ }

  try {
    let version: { webSocketDebuggerUrl?: string } | undefined;
    for (let i = 0; i < 250 && !version?.webSocketDebuggerUrl; i++) {
      try {
        version = await (await fetch(`http://127.0.0.1:${port}/json/version`)).json();
      } catch { /* not up yet */ }
      if (!version?.webSocketDebuggerUrl) await Bun.sleep(100);
    }
    if (!version?.webSocketDebuggerUrl) {
      throw new Error(`Chromium CDP did not start (bin=${CHROME}): ${chromeErr.slice(0, 1200)}`);
    }

    const browser = await makeClient(version.webSocketDebuggerUrl);
    try {
      const origin = new URL(url).origin;
      for (const perm of ["localNetworkAccess", "localNetwork", "loopbackNetwork"]) {
        await browser.send("Browser.grantPermissions", { permissions: [perm], origin }).catch(() => {});
      }
      // Browser-initiated target creation (avoids about:blank as initiator,
      // which this hardened Chromium classifies as a public page).
      const { targetId } = await browser.send("Target.createTarget", { url });
      let pageWs: string | undefined;
      for (let i = 0; i < 60 && !pageWs; i++) {
        const list = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()) as Array<{ id: string; webSocketDebuggerUrl?: string }>;
        pageWs = list.find((t) => t.id === targetId)?.webSocketDebuggerUrl;
        if (!pageWs) await Bun.sleep(100);
      }
      if (!pageWs) throw new Error("Page target did not expose CDP");
      const page = await makeClient(pageWs);
      const pageErrors: string[] = [];
      page.on((msg: any) => {
        if (msg.method === "Runtime.exceptionThrown") {
          const d = msg.params?.exceptionDetails;
          pageErrors.push(d?.exception?.description ?? d?.text ?? "exception");
        }
      });
      await page.send("Page.enable");
      await page.send("Runtime.enable").catch(() => {});
      await page.send("Page.bringToFront").catch(() => {});
      await page.send("Emulation.setFocusEmulationEnabled", { enabled: true }).catch(() => {});
      await page.send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: false });
      // Wait for the initial target navigation to commit before evaluating;
      // a cold CI Chrome can still be swapping execution contexts otherwise.
      const isCtxError = (e: any) => /Execution context was destroyed|Cannot find context|No execution context|Inspected target navigated/i.test(String(e?.message ?? e));
      const waitReady = async (timeoutMs = 12000) => {
        const deadline = Date.now() + timeoutMs;
        while (Date.now() < deadline) {
          try {
            const r = await page.send("Runtime.evaluate", { expression: `document.readyState === "complete" && location.href !== "about:blank"`, returnByValue: true });
            if (r?.result?.value) return true;
          } catch { /* navigation swapping contexts */ }
          await Bun.sleep(100);
        }
        return false;
      };
      const safeEvaluate = async (expression: string, awaitPromise = false) => {
        let lastErr: any;
        for (let i = 0; i < 4; i++) {
          try {
            return await page.send("Runtime.evaluate", { expression, awaitPromise, returnByValue: true });
          } catch (e) {
            lastErr = e;
            if (!isCtxError(e)) throw e;
            await waitReady(8000);
            await Bun.sleep(120);
          }
        }
        throw lastErr;
      };
      await waitReady();
      await Bun.sleep(opts.waitMs ?? 1500);
      if (opts.after) {
        await opts.after();
        await Bun.sleep(400);
      }
      if (opts.click) {
        await safeEvaluate(`document.querySelector(${JSON.stringify(opts.click)})?.click()`);
        await Bun.sleep(700);
      }
      let evalValue: any;
      if (opts.evaluate) {
        const r = await safeEvaluate(opts.evaluate, true);
        if (r.exceptionDetails) throw new Error("evaluate failed: " + JSON.stringify(r.exceptionDetails));
        evalValue = r.result?.value;
        await Bun.sleep(700);
      }
      const evaluations: any[] = [];
      const pressCombo = async (combo: string) => {
        const parts = combo.split("+");
        const keyName = parts.pop()!;
        let modifiers = 0;
        for (const m of parts) {
          if (m === "Alt") modifiers |= 1;
          else if (m === "Control" || m === "Ctrl") modifiers |= 2;
          else if (m === "Meta" || m === "Cmd") modifiers |= 4;
          else if (m === "Shift") modifiers |= 8;
        }
        let info = KEY_INFO[keyName];
        if (!info) {
          const k = keyName.length === 1 ? keyName : keyName.toLowerCase();
          info = { key: k, code: k.length === 1 && /[a-z]/i.test(k) ? "Key" + k.toUpperCase() : k, vk: k.length === 1 ? k.toUpperCase().charCodeAt(0) : 0 };
        }
        const base = { key: info.key, code: info.code, windowsVirtualKeyCode: info.vk, nativeVirtualKeyCode: info.vk, modifiers };
        const activatesButton = (keyName === "Enter" || keyName === " ") && !modifiers;
        await page.send("Input.dispatchKeyEvent", { type: activatesButton ? "keyDown" : "rawKeyDown", ...base, ...(activatesButton ? { text: info.text } : {}) });
        if (info.text && !modifiers && !activatesButton) await page.send("Input.insertText", { text: info.text });
        await page.send("Input.dispatchKeyEvent", { type: "keyUp", ...base });
        await Bun.sleep(180);
      };
      for (const step of opts.steps ?? []) {
        if (step.type === "evaluate") {
          const r = await safeEvaluate(step.expression, true);
          if (r.exceptionDetails) throw new Error("evaluate step failed: " + JSON.stringify(r.exceptionDetails));
          evaluations.push(r.result?.value);
          await Bun.sleep(120);
        } else if (step.type === "key") {
          await pressCombo(step.combo);
        } else if (step.type === "click") {
          await safeEvaluate(`document.querySelector(${JSON.stringify(step.selector)})?.click()`);
          await Bun.sleep(250);
        } else if (step.type === "wait") {
          await Bun.sleep(step.ms);
        } else if (step.type === "navigate") {
          await page.send("Page.navigate", { url: step.url });
          await Bun.sleep(250);
          await waitReady(8000);
          await Bun.sleep(650);
        } else if (step.type === "waitFor") {
          const deadline = Date.now() + (step.timeoutMs ?? 15000);
          while (Date.now() < deadline) {
            const r = await safeEvaluate(`!!document.querySelector(${JSON.stringify(step.selector)})`).catch(() => null);
            if (r?.result?.value) break;
            await Bun.sleep(100);
          }
        } else if (step.type === "cpuThrottle") {
          await page.send("Emulation.setCPUThrottlingRate", { rate: Math.max(1, Number(step.rate) || 1) }).catch(() => {});
        } else if (step.type === "media") {
          await page.send("Emulation.setEmulatedMedia", { features: step.features || [] }).catch(() => {});
        } else if (step.type === "screenshot") {
          const shot = await page.send("Page.captureScreenshot", { format: "png" });
          writeFileSync(step.path, Buffer.from(shot.data, "base64"));
        } else if (step.type === "drag") {
          const r = await safeEvaluate(`(() => { const el = document.querySelector(${JSON.stringify(step.selector)}); if (!el) return null; const r = el.getBoundingClientRect(); return JSON.stringify({ x: r.left + Math.min(22, r.width / 4), y: r.top + Math.min(22, r.height / 2) }); })()`);
          const pos = r?.result?.value ? JSON.parse(r.result.value) : null;
          if (pos) {
            const x1 = pos.x + step.dx;
            const y1 = pos.y + step.dy;
            await page.send("Input.dispatchMouseEvent", { type: "mouseMoved", x: pos.x, y: pos.y, button: "none" });
            await page.send("Input.dispatchMouseEvent", { type: "mousePressed", x: pos.x, y: pos.y, button: "left", buttons: 1, clickCount: 1 });
            const n = Math.max(2, step.steps ?? 10);
            for (let i = 1; i <= n; i++) {
              await page.send("Input.dispatchMouseEvent", { type: "mouseMoved", x: pos.x + ((x1 - pos.x) * i) / n, y: pos.y + ((y1 - pos.y) * i) / n, button: "left", buttons: 1 });
              await Bun.sleep(18);
            }
            await page.send("Input.dispatchMouseEvent", { type: "mouseReleased", x: x1, y: y1, button: "left", buttons: 0, clickCount: 1 });
            await Bun.sleep(120);
          }
        }
      }
      const shot = await page.send("Page.captureScreenshot", { format: "png", captureBeyondViewport: opts.fullPage ?? false });
      writeFileSync(out, Buffer.from(shot.data, "base64"));
      page.close();
      return { evaluate: evalValue, evaluations, errors: pageErrors };
    } finally {
      browser.close();
    }
  } finally {
    try { chrome.kill(); } catch { /* already gone */ }
    await Promise.race([
      chrome.exited.catch(() => 0),
      Bun.sleep(1500),
    ]);
    await Bun.sleep(150);
    try { rmSync(profile, { recursive: true, force: true }); } catch { /* ignore */ }
  }
  return { evaluate: undefined as any, evaluations: [] as any[], errors: [] as string[] };
}

if (import.meta.main) {
  const [name, route = "/", w = "1280", h = "820", outDir = "docs/screenshots"] = process.argv.slice(2);
  if (!name) {
    console.error("usage: bun run scripts/screenshot.ts <name> <route> [w] [h] [outDir]");
    process.exit(1);
  }
  const port = 4390 + Math.floor(Math.random() * 400);
  const server = startServer(port);
  mkdirSync(outDir, { recursive: true });
  const out = `${outDir}/${name}.png`;
  try {
    await capture(`http://127.0.0.1:${port}${route}`, out, Number(w), Number(h));
    console.log(`saved ${out}`);
  } finally {
    server.stop(true);
  }
}

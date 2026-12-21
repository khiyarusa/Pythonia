#!/usr/bin/env bun
// Captures real screenshots of the built app in headless Chromium via CDP.
// Usage: bun run scripts/screenshot.ts <name> "<path?query>" [width] [height] [outDir]
import { startServer } from "../packages/core/src/server";
import { createHash } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";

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

export async function capture(
  url: string,
  out: string,
  width = 1280,
  height = 820,
  opts: { waitMs?: number; fullPage?: boolean; click?: string; evaluate?: string; after?: () => Promise<void> } = {},
) {
  const CHROME = process.env.CHROME_BIN ?? "/tmp/opencode/chs/chrome-headless-shell-linux64/chrome-headless-shell";
  const port = 9300 + Math.floor(Math.random() * 500);
  const profile = `/tmp/opencode/chrome-prof-${port}-${Date.now()}`;
  const policyDir = "/tmp/opencode";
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
      "--hide-scrollbars",
      "--force-device-scale-factor=1",
      `--remote-debugging-port=${port}`,
      `--user-data-dir=${profile}`,
      "--no-proxy-server",
      `--window-size=${width},${height}`,
      "about:blank",
    ],
    { stdout: "ignore", stderr: "ignore" },
  );

  try {
    let version: { webSocketDebuggerUrl?: string } | undefined;
    for (let i = 0; i < 80 && !version?.webSocketDebuggerUrl; i++) {
      try {
        version = await (await fetch(`http://127.0.0.1:${port}/json/version`)).json();
      } catch { /* not up yet */ }
      if (!version?.webSocketDebuggerUrl) await Bun.sleep(100);
    }
    if (!version?.webSocketDebuggerUrl) throw new Error("Chromium CDP did not start");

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
      await page.send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: false });
      await Bun.sleep(opts.waitMs ?? 1500);
      if (opts.after) {
        await opts.after();
        await Bun.sleep(400);
      }
      if (opts.click) {
        await page.send("Runtime.evaluate", { expression: `document.querySelector(${JSON.stringify(opts.click)})?.click()` });
        await Bun.sleep(700);
      }
      let evalValue: any;
      if (opts.evaluate) {
        const r = await page.send("Runtime.evaluate", { expression: opts.evaluate, awaitPromise: true, returnByValue: true });
        if (r.exceptionDetails) throw new Error("evaluate failed: " + JSON.stringify(r.exceptionDetails));
        evalValue = r.result?.value;
        await Bun.sleep(700);
      }
      const shot = await page.send("Page.captureScreenshot", { format: "png", captureBeyondViewport: opts.fullPage ?? false });
      writeFileSync(out, Buffer.from(shot.data, "base64"));
      page.close();
      return { evaluate: evalValue, errors: pageErrors };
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
  }
  return { evaluate: undefined as any, errors: [] as string[] };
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

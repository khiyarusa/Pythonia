// Tiny dependency-free static + API server used for local development,
// screenshots, headless CLI web mode, and end-to-end tests.
// In the packaged desktop app the Tauri shell hosts the UI and API routes
// are mirrored by the Rust sidecar launcher (see docs/45-runtime-architecture.md).

const DIST = new URL("../../../apps/desktop/dist/", import.meta.url).pathname;
const PORT = Number(process.env.PORT ?? 4173);

const MIME: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
  ".zip": "application/zip",
  ".gif": "image/gif",
  ".mp3": "audio/mpeg",
  ".wav": "audio/wav",
  ".ogg": "audio/ogg",
  ".woff": "font/woff",
  ".ttf": "font/ttf",
};

import { isValidProjectIR } from "./ir";
import { getRun, sendRunInput, startRun, stopAllRuns, stopRun } from "./runner";

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json; charset=utf-8" } });
}

export function startServer(port = PORT) {
  return Bun.serve({
    port,
    async fetch(req) {
      const url = new URL(req.url);
      if (url.pathname === "/api/health") {
        const { health } = await import("./health");
        return Response.json(health());
      }

      // ----- Local runner API (Stage 07) -----
      const runMatch = url.pathname.match(/^\/api\/run(?:\/([^/]+))?(?:\/(input|stop))?$/);
      if (runMatch) {
        const id = runMatch[1];
        const action = runMatch[2];
        if (!id) {
          if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);
          let body: any;
          try { body = await req.json(); } catch { return json({ error: "bad_json" }, 400); }
          if (!body || !isValidProjectIR(body.project)) return json({ error: "invalid_project" }, 400);
          const snap = startRun(body.project, {
            fileId: typeof body.fileId === "string" ? body.fileId : undefined,
            filePath: typeof body.filePath === "string" ? body.filePath : undefined,
            stdin: typeof body.stdin === "string" ? body.stdin : undefined,
            timeoutMs: typeof body.timeoutMs === "number" ? body.timeoutMs : undefined,
            interactive: body.interactive !== false,
          });
          return json(snap);
        }
        if (!action) {
          if (req.method !== "GET") return json({ error: "method_not_allowed" }, 405);
          const since = Number(url.searchParams.get("since") ?? "0") || 0;
          const res = getRun(id, since);
          if (!res) return json({ error: "not_found" }, 404);
          return json(res);
        }
        if (action === "input") {
          if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);
          let body: any;
          try { body = await req.json(); } catch { return json({ error: "bad_json" }, 400); }
          const r = sendRunInput(id, typeof body?.text === "string" ? body.text : "");
          if (!r.ok) return json(r, r.error === "not_found" ? 404 : 409);
          return json(r);
        }
        if (action === "stop") {
          if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);
          const snap = stopRun(id);
          if (!snap) return json({ error: "not_found" }, 404);
          return json(snap);
        }
      }
      let path = url.pathname === "/" ? "/index.html" : url.pathname;
      const file = Bun.file(DIST + path.slice(1));
      if (await file.exists()) {
        const ext = path.slice(path.lastIndexOf("."));
        return new Response(file, { headers: { "content-type": MIME[ext] ?? "application/octet-stream" } });
      }
      const index = Bun.file(DIST + "index.html");
      if (await index.exists()) return new Response(index, { headers: { "content-type": MIME[".html"] } });
      return new Response("UI not built. Run `bun run build:web` first.", { status: 404 });
    },
  });
}

if (import.meta.main) {
  const server = startServer();
  console.log(`Pythonia dev server: http://localhost:${server.port}`);
}

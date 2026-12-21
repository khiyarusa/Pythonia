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

export function startServer(port = PORT) {
  return Bun.serve({
    port,
    async fetch(req) {
      const url = new URL(req.url);
      if (url.pathname === "/api/health") {
        const { health } = await import("./health");
        return Response.json(health());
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

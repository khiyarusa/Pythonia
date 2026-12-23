// Tiny dependency-free static + API server used for local development,
// screenshots, headless CLI web mode, and end-to-end tests.
// In the packaged desktop app the Tauri shell hosts the UI and API routes
// are mirrored by the Rust sidecar launcher (see docs/45-runtime-architecture.md).

import { fileURLToPath } from "node:url";
import { isAbsolute, relative, resolve } from "node:path";

const DIST = fileURLToPath(new URL("../../../apps/desktop/dist/", import.meta.url));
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
import { importPythonFiles } from "./importer";
import { collectPrerequisiteStatuses, installPrerequisites, normalizePlatform } from "./prerequisite-probes";
import { detectTauriToolchain, buildExecutableLocally } from "./executable-node";
import { parseExecutableOptions } from "./executable";
import type { PrereqId } from "./prerequisites";
import { PACKAGE_CATALOG, PACKAGE_CATEGORIES, normalizeDependencies } from "./packages";
import { environmentStatus, ensureVenv, installDependencies, rollbackLock } from "./packages-manager";
import { runProjectTests } from "./testing-runner";
import { debugProject } from "./debugger";
import { closeReplSession, createReplSession, evalRepl } from "./repl";
import { profileProject } from "./profiler";

function validProjectId(id: string): boolean {
  return /^[A-Za-z0-9][A-Za-z0-9._-]{0,119}$/.test(id) && !id.includes("..");
}

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json; charset=utf-8" } });
}

export function startServer(port = PORT) {
  const handleFetch = async (req: Request): Promise<Response> => {
      const url = new URL(req.url);
      if (url.pathname === "/api/health") {
        const { health } = await import("./health");
        return Response.json(health());
      }

      // ----- Testing & debugger API (Stage 14) -----
      if (url.pathname === "/api/tests/run") {
        if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);
        let body: any;
        try { body = await req.json(); } catch { return json({ error: "bad_json" }, 400); }
        if (!body || !isValidProjectIR(body.project)) return json({ error: "invalid_project" }, 400);
        const res = await runProjectTests(body.project);
        return json(res);
      }
      if (url.pathname === "/api/debug") {
        if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);
        let body: any;
        try { body = await req.json(); } catch { return json({ error: "bad_json" }, 400); }
        if (!body || !isValidProjectIR(body.project)) return json({ error: "invalid_project" }, 400);
        const res = await debugProject(body.project, {
          fileId: typeof body.fileId === "string" ? body.fileId : undefined,
          maxSteps: typeof body.maxSteps === "number" ? body.maxSteps : undefined,
        });
        return json(res);
      }
      // ----- Live everything API (Stage 24) -----
      if (url.pathname === "/api/profile") {
        if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);
        let body: any;
        try { body = await req.json(); } catch { return json({ error: "bad_json" }, 400); }
        if (!body || !isValidProjectIR(body.project)) return json({ error: "invalid_project" }, 400);
        const res = await profileProject(body.project, {
          fileId: typeof body.fileId === "string" ? body.fileId : undefined,
          timeoutMs: typeof body.timeoutMs === "number" ? body.timeoutMs : undefined,
        });
        return json(res);
      }
      if (url.pathname === "/api/repl") {
        if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);
        let body: any;
        try { body = await req.json(); } catch { return json({ error: "bad_json" }, 400); }
        const action = typeof body?.action === "string" ? body.action : "";
        if (action === "start") {
          const created = createReplSession();
          if (!created.ok) return json({ ok: false, error: created.error }, 503);
          return json({ ok: true, sessionId: created.session.id });
        }
        if (action === "eval") {
          const sessionId = typeof body?.sessionId === "string" ? body.sessionId : "";
          const code = typeof body?.code === "string" ? body.code : "";
          if (!sessionId || sessionId.length > 100) return json({ ok: false, error: "bad_session" }, 400);
          if (code.length > 8000) return json({ ok: false, error: "too_long" }, 413);
          const res = await evalRepl(sessionId, code, typeof body?.timeoutMs === "number" ? body.timeoutMs : undefined);
          return json(res);
        }
        if (action === "close") {
          const sessionId = typeof body?.sessionId === "string" ? body.sessionId : "";
          return json({ ok: closeReplSession(sessionId) });
        }
        return json({ ok: false, error: "bad_action" }, 400);
      }

      // ----- Executable export API (Stage 48) -----
      if (url.pathname === "/api/executable/status") {
        if (req.method !== "GET") return json({ error: "method_not_allowed" }, 405);
        return json({ ok: true, ...detectTauriToolchain() });
      }
      if (url.pathname === "/api/executable/build" && req.method === "POST") {
        let body: any;
        try { body = await req.json(); } catch { return json({ error: "bad_json" }, 400); }
        const opts = parseExecutableOptions(body?.options);
        if (!opts) return json({ ok: false, code: "invalid_options", log: "bad options" }, 400);
        const res = await buildExecutableLocally(opts);
        return json(res);
      }
      // ----- Prerequisites API (Stage 47) -----
      if (url.pathname === "/api/prerequisites/status") {
        if (req.method !== "GET") return json({ error: "method_not_allowed" }, 405);
        const platform = normalizePlatform();
        const statuses = collectPrerequisiteStatuses(platform);
        return json({ ok: true, platform, statuses });
      }
      if (url.pathname === "/api/prerequisites/install" && req.method === "POST") {
        let body: any;
        try { body = await req.json(); } catch { return json({ error: "bad_json" }, 400); }
        const allowed: PrereqId[] = ["python", "pip", "venv", "webview2", "runtime"];
        const ids: PrereqId[] = Array.isArray(body?.ids) ? body.ids.filter((x: any) => allowed.includes(x)).slice(0, 5) : [];
        const offline = body?.offline === true;
        const res = await installPrerequisites(ids, { offline });
        return json({ ok: true, ...res });
      }
      // ----- Packages & venv API (Stage 12) -----
      if (url.pathname === "/api/packages/catalog") {
        if (req.method !== "GET") return json({ error: "method_not_allowed" }, 405);
        return json({ ok: true, categories: PACKAGE_CATEGORIES, packages: PACKAGE_CATALOG });
      }
      if (url.pathname === "/api/packages/status") {
        if (req.method !== "GET") return json({ error: "method_not_allowed" }, 405);
        const projectId = (url.searchParams.get("projectId") ?? "").trim();
        if (!projectId || projectId.length > 120 || !validProjectId(projectId)) return json({ ok: false, error: "bad_project_id" }, 400);
        return json({ ok: true, status: environmentStatus(projectId) });
      }
      if (url.pathname === "/api/packages/venv" && req.method === "POST") {
        let body: any;
        try { body = await req.json(); } catch { return json({ error: "bad_json" }, 400); }
        const projectId = typeof body?.projectId === "string" ? body.projectId.trim() : "";
        if (!projectId || projectId.length > 120 || !validProjectId(projectId)) return json({ ok: false, error: "bad_project_id" }, 400);
        const res = await ensureVenv(projectId);
        return json(res);
      }
      if (url.pathname === "/api/packages/install" && req.method === "POST") {
        let body: any;
        try { body = await req.json(); } catch { return json({ error: "bad_json" }, 400); }
        const projectId = typeof body?.projectId === "string" ? body.projectId.trim() : "";
        if (!projectId || projectId.length > 120 || !validProjectId(projectId)) return json({ ok: false, error: "bad_project_id" }, 400);
        const rawDeps: string[] = Array.isArray(body?.dependencies)
          ? body.dependencies.filter((d: any) => typeof d === "string").slice(0, 40)
          : [];
        const norm = normalizeDependencies(rawDeps);
        if (!norm.ok) return json({ ok: false, error: "invalid_requirement", invalid: norm.invalid }, 400);
        const res = await installDependencies(projectId, norm.dependencies);
        return json(res);
      }
      if (url.pathname === "/api/packages/rollback" && req.method === "POST") {
        let body: any;
        try { body = await req.json(); } catch { return json({ error: "bad_json" }, 400); }
        const projectId = typeof body?.projectId === "string" ? body.projectId.trim() : "";
        if (!projectId || projectId.length > 120 || !validProjectId(projectId)) return json({ ok: false, error: "bad_project_id" }, 400);
        return json(rollbackLock(projectId));
      }

      // ----- Importer API (Stage 11) -----
      if (url.pathname === "/api/import") {
        if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);
        let body: any;
        try { body = await req.json(); } catch { return json({ error: "bad_json" }, 400); }
        const rawFiles = Array.isArray(body?.files) ? body.files : [];
        const files = rawFiles
          .filter((f: any) => f && typeof f.path === "string" && typeof f.content === "string")
          .slice(0, 800)
          .map((f: any) => ({ path: f.path, content: f.content }));
        const totalBytes = files.reduce((a: number, f: { content: string }) => a + f.content.length, 0);
        if (files.length === 0) {
          return json({ ok: false, errorCode: "no_files", report: { files: [], skipped: [], errors: [], rawStatements: 0, rawExpressions: 0, commentsPreserved: 0, renamed: [] } }, 400);
        }
        if (totalBytes > 8 * 1024 * 1024) {
          return json({ ok: false, errorCode: "too_large", report: { files: [], skipped: [], errors: [], rawStatements: 0, rawExpressions: 0, commentsPreserved: 0, renamed: [] } }, 413);
        }
        const result = importPythonFiles(files, {
          name: typeof body?.name === "string" && body.name.trim() ? body.name.trim().slice(0, 80) : undefined,
          stripCommonRoot: body?.stripCommonRoot === true,
        });
        return json(result, result.ok ? 200 : 400);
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
      let rawPath = url.pathname === "/" ? "/index.html" : url.pathname;
      let decodedPath: string;
      try {
        decodedPath = decodeURIComponent(rawPath);
      } catch {
        return new Response("Bad request", { status: 400 });
      }
      if (decodedPath.includes("\0")) return new Response("Not found", { status: 404 });
      const clean = decodedPath.replace(/^\/+/, "");
      if (isAbsolute(clean) || clean.split(/[\\/]/).some((seg) => seg === "..")) {
        return new Response("Not found", { status: 404 });
      }
      const distRoot = resolve(DIST);
      const target = resolve(distRoot, clean);
      const rel = relative(distRoot, target);
      if (rel.startsWith("..") || isAbsolute(rel)) {
        return new Response("Not found", { status: 404 });
      }
      const file = Bun.file(target);
      if (await file.exists()) {
        const ext = clean.slice(clean.lastIndexOf("."));
        return new Response(file, { headers: { "content-type": MIME[ext] ?? "application/octet-stream" } });
      }
      const index = Bun.file(resolve(distRoot, "index.html"));
      if (await index.exists()) return new Response(index, { headers: { "content-type": MIME[".html"] } });
      return new Response("UI not built. Run `bun run build:web` first.", { status: 404 });
    };
  return Bun.serve({
    port,
    async fetch(req) {
      try {
        return await handleFetch(req);
      } catch {
        return json({ error: "internal_error" }, 500);
      }
    },
  });
}

if (import.meta.main) {
  const server = startServer();
  console.log(`Pythonia dev server: http://localhost:${server.port}`);
}

import { describe, expect, test } from "bun:test";
import { startServer } from "../src/server";

describe("v5 bug fixes — API boundary (BUG-023)", () => {
  test("path-like project ids are rejected fast with 400 instead of creating a venv", async () => {
    const port = 5060 + Math.floor(Math.random() * 30);
    const server = startServer(port);
    try {
      const base = `http://127.0.0.1:${port}`;
      const t0 = Date.now();
      const r = await fetch(`${base}/api/packages/venv`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ projectId: "../../etc" }),
      });
      expect(r.status).toBe(400);
      const body = await r.json();
      expect(body.error).toBe("bad_project_id");
      expect(Date.now() - t0).toBeLessThan(1500);
      for (const id of ["", "a/b", "a\\b", "..", "x".repeat(121), "-leading"]) {
        const res = await fetch(`${base}/api/packages/status?projectId=${encodeURIComponent(id)}`);
        expect(res.status).toBe(400);
      }
      const install = await fetch(`${base}/api/packages/install`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ projectId: "a..b", dependencies: ["requests"] }),
      });
      expect(install.status).toBe(400);
    } finally {
      server.stop(true);
    }
  });
});

describe("v5 bug fixes — corrupt input fuzz (no crashes)", () => {
  test("parseProject/validateProject/exportProjectFiles never throw on deterministic junk", async () => {
    const { parseProject, createProjectIR } = await import("../src/ir");
    const { validateProject } = await import("../src/validator");
    const { exportProjectFiles } = await import("../src/export");
    let seed = 424242;
    const rnd = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 0x100000000;
    };
    const alphabet = ["{", "}", "[", "]", '"', ":", ",", "null", "0", "kind", "id", "file", "body", "\u0000", "سلام"];
    for (let i = 0; i < 120; i++) {
      let s = "";
      const n = Math.floor(rnd() * 30);
      for (let j = 0; j < n; j++) s += alphabet[Math.floor(rnd() * alphabet.length)];
      const parsed = parseProject(s);
      if (parsed.ok) {
        expect(() => validateProject(parsed.project)).not.toThrow();
        expect(() => exportProjectFiles(parsed.project)).not.toThrow();
      }
    }
    const p = createProjectIR("fuzz", "Fuzz", "hello");
    (p.tree[0] as any).body = [{ id: "x", kind: "expr", value: null }, { nonsense: true }];
    expect(() => validateProject(p)).not.toThrow();
    expect(() => exportProjectFiles(p)).not.toThrow();
  });
});

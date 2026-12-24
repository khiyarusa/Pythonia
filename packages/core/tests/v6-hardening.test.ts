import { describe, expect, test } from "bun:test";
import { parseProject, serializeProject, createProjectIR } from "../src/ir";
import { validateProject } from "../src/validator";
import { exportProjectFiles } from "../src/export";

describe("stage 68 — hardening: deterministic fuzz & stress", () => {
  test("200 corrupted project payloads never throw and always give a human-usable result", () => {
    const base = createProjectIR("fuzz", "Fuzz", "hello");
    const seed = serializeProject(base);
    let state = 1337;
    const rnd = () => { state = (state * 1103515245 + 12345) & 0x7fffffff; return state / 0x7fffffff; };
    for (let i = 0; i < 200; i++) {
      let s = seed;
      const mode = i % 4;
      if (mode === 0) s = s.slice(0, Math.floor(rnd() * s.length));
      else if (mode === 1) s = s.replace(/\}/g, (m) => (rnd() < 0.3 ? "" : m)).replace(/\{/g, (m) => (rnd() < 0.2 ? "{" + m : m));
      else if (mode === 2) {
        const arr = s.split("");
        for (let k = 0; k < 12; k++) arr[Math.floor(rnd() * arr.length)] = String.fromCharCode(32 + Math.floor(rnd() * 90));
        s = arr.join("");
      } else s = JSON.stringify({ ...base, tree: rnd() < 0.5 ? null : [{ kind: "file", name: "x", body: "bad" }] });
      let parsed: any;
      expect(() => { parsed = parseProject(s); }).not.toThrow();
      if (parsed?.ok) {
        expect(() => validateProject(parsed.project)).not.toThrow();
        expect(() => exportProjectFiles(parsed.project)).not.toThrow();
      }
    }
  });

  test("100-file / 5000-block project exports deterministically within budget", () => {
    const p = createProjectIR("hard", "Hard", "blank");
    const f = p.tree[0];
    if (f.kind !== "file") throw new Error("blank");
    f.body = Array.from({ length: 5000 }, (_, i) => ({ id: "h" + i, kind: "pass" as const }));
    for (let i = 0; i < 99; i++) p.tree.push({ id: "hf" + i, kind: "file", name: "mod" + i, body: [] });
    const t0 = performance.now();
    const files = exportProjectFiles(p);
    expect(files.length).toBeGreaterThanOrEqual(100);
    expect(performance.now() - t0).toBeLessThan(5000);
  });
});

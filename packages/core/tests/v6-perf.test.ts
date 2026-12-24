import { describe, expect, test } from "bun:test";
import { PERF_BUDGETS, shouldAutoLowPower } from "../src/performance";
import { createProjectIR, serializeProject, parseProject } from "../src/ir";
import { generateFileCode, generateProjectFiles } from "../src/codegen";
import { validateProject } from "../src/validator";

describe("stage 65 — weak-system performance budgets & stress", () => {
  test("v6 budgets are stricter than v5 for JS (v5 −10%) and weak-system auto mode exists", () => {
    // Stage 79 v7 diet tightened both entry JS budgets after lazy-loading
    // collab/share/classroom (90,731 -> 82,657 B gzip vs stage 70 baseline).
    expect(PERF_BUDGETS.entryJsRawBytes).toBe(256000);
    expect(PERF_BUDGETS.entryJsGzipBytes).toBe(86000);
    // Stage 71 v7 shell raised CSS gzip allowance to 26,000; stages 73–75
    // (tips cards + docs/123 vertical-text policy) raised it to 26,700;
    // stage 77 motion keyframes/fallbacks raised it to 27,400 (measured
    // 27,095 B; stage 79 will diet it back down).
    expect(PERF_BUDGETS.cssGzipBytes).toBeLessThanOrEqual(27400);
    expect(PERF_BUDGETS.cssGzipBytes).toBe(27400);
    expect(shouldAutoLowPower(18, 8, 8)).toBe(true);
    expect(shouldAutoLowPower(60, 8, 8)).toBe(false);
    expect(shouldAutoLowPower(60, 2, 8)).toBe(true);
    expect(shouldAutoLowPower(60, 8, 2)).toBe(true);
    expect(shouldAutoLowPower(NaN, 8, 8)).toBe(false);
    const app = readApp("src/App.tsx");
    expect(app).toContain("sampleFrameRate");
    expect(app).toContain("autoLowPowerFromFrameRate");
    expect(app).toContain('query("autoLowPower") === "0"');
    const i18n = readApp("src/i18n/index.ts");
    expect(i18n).toContain("loadLanguageDictionary");
    expect(i18n).toContain('import("./fa")');
  });

  test("5000-block / 100-file stress project stays fast and valid", () => {
    const p = createProjectIR("stress", "Stress", "blank");
    const root = p.tree[0];
    if (root.kind !== "file") throw new Error("blank tree");
    root.body = Array.from({ length: 5000 }, (_, i) => ({
      id: "s" + i,
      kind: "expr" as const,
      value: {
        id: "e" + i,
        kind: "call" as const,
        func: { id: "f" + i, kind: "name" as const, name: "print" },
        args: [{ id: "a" + i, kind: "const" as const, value: "line " + i, ctype: "str" as const }],
      },
    }));
    for (let i = 0; i < 100; i++) {
      p.tree.push({ id: "file" + i, kind: "file", name: "part" + i, body: [] });
    }
    const t0 = performance.now();
    const code = generateFileCode(root);
    const validate = validateProject(p);
    const parsed = parseProject(serializeProject(p));
    const files = generateProjectFiles(p);
    const ms = performance.now() - t0;
    expect(code.split("\n").length).toBeGreaterThanOrEqual(5000);
    expect(validate.length).toBe(0);
    expect(parsed.ok).toBe(true);
    expect(files.length).toBeGreaterThanOrEqual(100);
    expect(ms).toBeLessThan(4000);
  });
});

function readApp(rel: string) {
  return require("node:fs").readFileSync(require("node:path").join(import.meta.dir, "..", "..", "..", "apps/desktop", rel), "utf8");
}

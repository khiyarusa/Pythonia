import { describe, expect, test } from "bun:test";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

const ROOT = join(import.meta.dir, "..", "..", "..");
const read = (rel: string) => readFileSync(join(ROOT, rel), "utf8");

describe("stage 57 — weak-system budgets and measurements in CI", () => {
  test("perf-v5 doc records written budgets, numbers and honest losses", () => {
    const doc = read("docs/perf-v5.md");
    expect(doc).toContain("322.5 KB");
    expect(doc).toContain("103.0 KB");
    expect(doc).toContain("19.8 KB");
    expect(doc).toContain("209 MB");
    expect(doc).toContain("coldStartMs");
    expect(doc).toContain("pssMb");
    expect(doc).toContain("2,000 blocks");
    expect(doc).toContain("3.8× faster");
    expect(doc).toContain("Honest losses");
  });

  test("CI enforces Android size budgets and smoke enforces start/memory/stress", () => {
    const ci = read(".github/workflows/ci.yml");
    expect(ci).toContain("Enforce Android size budgets");
    expect(ci).toContain("272629760");
    expect(ci).toContain("83886080");
    expect(ci).toContain("bun run perf:budget");
    const smoke = read("scripts/android-smoke.ts");
    expect(smoke).toContain("coldStartMs");
    expect(smoke).toContain("pssMb");
    expect(smoke).toContain("cold start over 8000ms budget");
    expect(smoke).toContain("memory over 450MB budget");
    expect(smoke).toContain("stressBlocks");
    expect(smoke).toContain("2000");
    expect(smoke).toContain("android-smoke-stress-en.png");
    expect(existsSync(join(ROOT, "scripts/bench-v5.ts"))).toBe(true);
    expect(existsSync(join(ROOT, "docs/perf-v5.md"))).toBe(true);
  });

  test("weak-system UI stays adaptive/lazy (no regression)", () => {
    const app = read("apps/desktop/src/App.tsx");
    for (const name of ["Workspace", "Settings", "Wizard", "Tour", "ImportDialog", "TemplatesView", "LearnView", "GalleryView"]) {
      expect(app).toContain(`const ${name} = lazy(() => import`);
    }
    const ws = read("apps/desktop/src/components/Workspace.tsx");
    for (const name of ["ExportDialog", "PackagesDialog", "MarketplaceDialog", "DataDialog", "DebugDialog", "TestsDialog", "ProfilerDialog", "ReplDialog", "ShareDialog", "CommentsDialog", "HistoryDialog", "ClassroomDialog"]) {
      expect(ws).toContain(`const ${name} = lazy(() => import`);
    }
    const alive = read("apps/desktop/src/alive.ts");
    expect(alive).toContain("lowPower");
    expect(read("docs/perf-v5.md")).toContain("Adaptive quality");
  });
});

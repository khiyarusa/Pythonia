import { describe, expect, test } from "bun:test";
import { listTemplates, instantiateTemplate, getTemplate, TEMPLATES } from "../src/templates";
import { validateProject } from "../src/validator";
import { normalizeDependencies } from "../src/packages";
import { runProjectOnce, stopAllRuns } from "../src/runner";
import { afterAll } from "bun:test";

afterAll(() => stopAllRuns());

function collectIds(tree: any[], out: string[] = []): string[] {
  for (const n of tree) {
    out.push(n.id);
    if (n.kind !== "file") collectIds(n.children, out);
    if (n.kind === "file") {
      const walk = (v: any) => {
        if (Array.isArray(v)) v.forEach(walk);
        else if (v && typeof v === "object") {
          if (typeof v.id === "string") out.push(v.id);
          for (const [k, val] of Object.entries(v)) if (k !== "id") walk(val);
        }
      };
      walk(n.body);
    }
  }
  return out;
}

describe("template catalog", () => {
  test("all templates have EN/FA metadata, valid dependencies and tours", () => {
    const templates = listTemplates();
    expect(templates.length).toBeGreaterThanOrEqual(7);
    const ids = new Set<string>();
    for (const t of templates) {
      expect(ids.has(t.id)).toBe(false);
      ids.add(t.id);
      expect(t.icon.length).toBeGreaterThan(0);
      expect(t.name.en.length).toBeGreaterThan(2);
      expect(/[\u0600-\u06FF]/.test(t.name.fa)).toBe(true);
      expect(t.desc.en.length).toBeGreaterThan(15);
      expect(/[\u0600-\u06FF]/.test(t.desc.fa)).toBe(true);
      expect(t.tour.length).toBeGreaterThanOrEqual(2);
      for (const step of t.tour) {
        expect(step.title.en.length).toBeGreaterThan(2);
        expect(/[\u0600-\u06FF]/.test(step.title.fa)).toBe(true);
        expect(step.body.en.length).toBeGreaterThan(10);
        expect(/[\u0600-\u06FF]/.test(step.body.fa)).toBe(true);
      }
      expect(normalizeDependencies(t.dependencies).ok).toBe(true);
      expect(t.minutes).toBeGreaterThan(0);
    }
    expect(getTemplate("greeter")?.id).toBe("greeter");
    expect(getTemplate("does-not-exist")).toBeUndefined();
    expect(instantiateTemplate("does-not-exist")).toBeNull();
  });

  test("instantiation creates fresh unique ids and validates cleanly", () => {
    const a = instantiateTemplate("todo", "My Tasks", "2026-01-01T00:00:00.000Z")!;
    const b = instantiateTemplate("todo")!;
    expect(a.id).not.toBe(b.id);
    expect(a.name).toBe("My Tasks");
    const idsA = collectIds(a.tree);
    const idsB = collectIds(b.tree);
    expect(new Set(idsA).size).toBe(idsA.length);
    expect(new Set(idsB).size).toBe(idsB.length);
    expect(idsA.some((id) => idsB.includes(id))).toBe(false);
    for (const t of TEMPLATES) {
      const project = instantiateTemplate(t.id)!;
      const diags = validateProject(project);
      expect(diags.filter((d) => d.severity === "error")).toEqual([]);
    }
  });

  test("every template generates runnable Python with the expected behavior", async () => {
    const cases: Array<{ id: string; stdin?: string; expect: string[]; forbid?: string[] }> = [
      { id: "greeter", stdin: "Ada\n", expect: ["Hello, Ada! Welcome to Pythonia."] },
      { id: "todo", expect: ["Added: Try the run button", "1. Learn blocks", "2. Build a project", "3. Share it", "4. Try the run button"] },
      { id: "guessing", stdin: "7\n", expect: ["You got it! 🎉"], forbid: ["Not yet"] },
      { id: "guessing", stdin: "3\n", expect: ["Not yet — the secret number was 7.", "Hint: try a larger number next time."] },
      { id: "data-report", expect: ["Total sales: 600", "Average per day: 120", "Best day: 200", "Days recorded: 5"] },
      { id: "web-api", expect: ['GET /health -> {"status": "ok"}', 'GET /hello  -> {"message": "Hello from Pythonia!"}', 'GET /secret -> {"error": "not found"}'] },
      { id: "telegram-bot", expect: ["Hi! Send me any message and I will echo it back.", "You said: Hello Pythonia"] },
      { id: "file-organizer", expect: ["holiday.jpg -> Pictures", "report.pdf -> Documents", "sales.csv -> Data", "notes.txt -> Other"] },
    ];
    for (const c of cases) {
      const project = instantiateTemplate(c.id)!;
      const res = await runProjectOnce(project, { stdin: c.stdin, timeoutMs: 5000 });
      expect(res.status).toBe("exited");
      expect(res.exitCode).toBe(0);
      expect(res.error).toBeNull();
      const out = res.chunks.map((x) => x.text).join("");
      for (const line of c.expect) expect(out).toContain(line);
      for (const line of c.forbid ?? []) expect(out).not.toContain(line);
    }
  });

  test("telegram template declares its package dependency and keeps secrets out", () => {
    const p = instantiateTemplate("telegram-bot")!;
    expect(p.settings.dependencies).toEqual(["python-telegram-bot>=21.0"]);
    // no token-like strings in source
    const text = JSON.stringify(p.tree);
    expect(text.toLowerCase()).not.toContain("api_key");
    expect(text).not.toContain("123456:");
  });
});

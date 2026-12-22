import { afterAll, describe, expect, test } from "bun:test";
import { createProjectIR, newId, type Expr, type Stmt } from "../src/ir";
import { changedLocals, codeFingerprint, countInlineOutputLines, inlineOutputMap } from "../src/live";
import { activeReplCount, closeAllReplSessions, closeReplSession, createReplSession, evalRepl } from "../src/repl";
import { profileProject } from "../src/profiler";
import { startServer } from "../src/server";

afterAll(() => closeAllReplSessions());

const eNum = (value: number): Expr => ({ id: newId("e"), kind: "const", value, ctype: "int" });
const eName = (name: string): Expr => ({ id: newId("e"), kind: "name", name });

describe("stage 24: live helpers", () => {
  test("codeFingerprint changes when blocks change and stays stable otherwise", () => {
    const p = createProjectIR("p", "Live", "blank");
    const f = p.tree[0];
    if (f.kind !== "file") throw new Error("expected file");
    f.body = [{ id: "s1", kind: "assign", targets: [eName("x")], value: eNum(3) } as Stmt];
    const before = codeFingerprint(p, f.id);
    expect(before).toContain("x = 3");
    expect(codeFingerprint(p, f.id)).toBe(before);
    f.body = [{ id: "s1", kind: "assign", targets: [eName("x")], value: eNum(9) } as Stmt];
    expect(codeFingerprint(p, f.id)).toContain("x = 9");
    expect(codeFingerprint(p, f.id)).not.toBe(before);
  });

  test("inlineOutputMap assigns stdout to the block that produced it", () => {
    const map = inlineOutputMap({
      stdout: "Hello\nTotal: 14\nagain\n",
      steps: [
        { nodeId: "printA", stdoutLength: 0 },
        { nodeId: "assignB", stdoutLength: 6 },
        { nodeId: "printC", stdoutLength: 6 },
        { nodeId: "printC", stdoutLength: 16 },
        { nodeId: "after", stdoutLength: 22 },
      ],
    });
    expect(map.printA).toEqual(["Hello"]);
    expect(map.assignB).toBeUndefined();
    expect(map.printC).toEqual(["Total: 14", "again"]);
    expect(countInlineOutputLines(map)).toBe(3);
    expect(inlineOutputMap({ stdout: "ignored\n", steps: [{ stdoutLength: 0 }] })).toEqual({});
  });

  test("changedLocals reports added and modified variables", () => {
    const prev = { x: { value: "1", type: "int" }, y: { value: "'a'", type: "str" } };
    const cur = { x: { value: "2", type: "int" }, y: { value: "'a'", type: "str" }, z: { value: "True", type: "bool" } };
    expect(changedLocals(prev, cur)).toEqual(["x", "z"]);
    expect(changedLocals(null, cur)).toEqual(["x", "y", "z"]);
    expect(changedLocals(prev, prev)).toEqual([]);
  });
});

describe("stage 24: REPL playground", () => {
  test("keeps variables between evaluations and reports output/errors", async () => {
    const created = createReplSession();
    expect(created.ok).toBe(true);
    if (!created.ok) return;
    const id = created.session.id;
    try {
      const a = await evalRepl(id, "x = 5");
      expect(a.ok).toBe(true);
      expect(a.variables.x?.value).toBe("5");

      const b = await evalRepl(id, "x * 2");
      expect(b.ok).toBe(true);
      expect(b.result).toBe("10");

      const c = await evalRepl(id, 'print("hi there")');
      expect(c.ok).toBe(true);
      expect(c.stdout).toContain("hi there");

      const def = await evalRepl(id, "def double(n):\n    return n * 2");
      expect(def.ok).toBe(true);
      const d = await evalRepl(id, "double(7)");
      expect(d.ok).toBe(true);
      expect(d.result).toBe("14");

      const err = await evalRepl(id, "1 / 0");
      expect(err.ok).toBe(false);
      expect(err.error?.type).toBe("ZeroDivisionError");
      expect(err.error?.message.length).toBeGreaterThan(3);

      const syn = await evalRepl(id, "def broken(:");
      expect(syn.ok).toBe(false);
      expect(syn.error?.type).toBe("SyntaxError");

      const empty = await evalRepl(id, "   ");
      expect(empty.ok).toBe(false);
      expect(empty.error?.type).toBe("EmptyCode");
    } finally {
      expect(closeReplSession(id)).toBe(true);
    }
    expect(activeReplCount()).toBe(0);
    const closed = await evalRepl(id, "1 + 1");
    expect(closed.ok).toBe(false);
    expect(closed.error?.type).toBe("ReplClosed");
  }, 15000);
});

function projectWith(body: Stmt[]) {
  const p = createProjectIR("p", "Profile", "blank");
  const f = p.tree[0];
  if (f.kind !== "file") throw new Error("expected file");
  f.body = body;
  return { p, f };
}

describe("stage 24: beginner profiler", () => {
  test("reports project-local functions sorted by cumulative time with block ids", async () => {
    const workId = "fn-work";
    const callId = "call-work";
    const { p, f } = projectWith([
      {
        id: workId,
        kind: "functiondef",
        name: "work",
        params: [{ name: "n" }],
        body: [
          { id: "init-local", kind: "assign", targets: [eName("total")], value: eNum(0) },
          {
            id: "for-loop",
            kind: "for",
            target: eName("i"),
            iter: {
              id: "range-call", kind: "call", func: eName("range"),
              args: [{ id: "range-arg", kind: "call", func: eName("int"), args: [eName("n")] }],
            },
            body: [{ id: "aug", kind: "augassign", target: eName("total"), op: "+", value: eName("i") }],
          },
          { id: "ret-total", kind: "return", value: eName("total") },
        ],
      } as Stmt,
      { id: callId, kind: "expr", value: { id: newId("e"), kind: "call", func: eName("work"), args: [eNum(4000)] } } as Stmt,
    ]);
    const res = await profileProject(p, { fileId: f.id, timeoutMs: 8000 });
    expect(res.ok).toBe(true);
    expect(res.error).toBeNull();
    expect(res.entries.length).toBeGreaterThan(0);
    const work = res.entries.find((e) => e.func === "work");
    expect(work).toBeTruthy();
    expect(work!.calls).toBe(1);
    expect(work!.cumulative).toBeGreaterThan(0);
    expect(work!.percent).toBeGreaterThan(0);
    expect(work!.percent).toBeLessThanOrEqual(100);
    expect(work!.file).toBe("main.py");
    expect(work!.nodeId).toBeTruthy();
    for (let i = 1; i < res.entries.length; i++) {
      expect(res.entries[i - 1].cumulative).toBeGreaterThanOrEqual(res.entries[i].cumulative);
    }
    expect(res.totalCumulative).toBeGreaterThanOrEqual(work!.cumulative);
  }, 20000);

  test("reports a friendly error for crashing programs", async () => {
    const { p, f } = projectWith([{ id: "boom", kind: "raw", code: "print(1 / 0)" } as Stmt]);
    const res = await profileProject(p, { fileId: f.id });
    expect(res.ok).toBe(false);
    expect(res.error?.errorType).toBe("ZeroDivisionError");
  }, 20000);

  test("API routes expose profile and REPL without crashing", async () => {
    const server = startServer(4891);
    try {
      const base = "http://127.0.0.1:4891";
      const { p, f } = projectWith([
        { id: "p1", kind: "expr", value: { id: newId("e"), kind: "call", func: eName("print"), args: [{ id: newId("e"), kind: "const", value: "hi", ctype: "str" }] } } as Stmt,
      ]);
      const profile = await (await fetch(`${base}/api/profile`, {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ project: p, fileId: f.id }),
      })).json();
      expect(profile.ok).toBe(true);
      expect(Array.isArray(profile.entries)).toBe(true);

      const started = await (await fetch(`${base}/api/repl`, {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "start" }),
      })).json();
      expect(started.ok).toBe(true);
      const ev = await (await fetch(`${base}/api/repl`, {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "eval", sessionId: started.sessionId, code: "6 * 7" }),
      })).json();
      expect(ev.ok).toBe(true);
      expect(ev.result).toBe("42");
      const closed = await (await fetch(`${base}/api/repl`, {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "close", sessionId: started.sessionId }),
      })).json();
      expect(closed.ok).toBe(true);

      const bad = await fetch(`${base}/api/repl`, {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "nope" }),
      });
      expect(bad.status).toBe(400);
    } finally {
      server.stop(true);
    }
  }, 20000);
});

import { describe, expect, test } from "bun:test";
import { createProjectIR } from "../src/ir";
import {
  addBlockComment,
  addSnapshot,
  applyCollabOps,
  base64UrlDecode,
  base64UrlEncode,
  buildClassroomLink,
  buildShareLink,
  commentCountsByBlock,
  commentsForProject,
  createClassroomKit,
  createCollabState,
  createSnapshot,
  decodeClassroomKit,
  decodeShareBundle,
  deleteBlockComment,
  deleteSnapshot,
  diffLines,
  diffProjects,
  encodeClassroomKit,
  encodeShareBundle,
  extractClassroomToken,
  extractShareToken,
  parseBlockComments,
  parseSnapshots,
  parseTaskList,
  prunePresence,
  reduceCollabEvent,
  serializeBlockComments,
  snapshotsForProject,
  toggleBlockCommentResolved,
  type BlockComment,
  type CollabOp,
} from "../src/collab";
import { instantiateTemplate } from "../src/templates";

describe("stage 25: share bundles and links", () => {
  test("base64url round-trips Unicode text", () => {
    const text = 'salam سلام { "x": 1 } 🎉\nline';
    const enc = base64UrlEncode(text);
    expect(enc).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(base64UrlDecode(enc)).toBe(text);
    expect(base64UrlDecode("!!!")).toBeNull();
  });

  test("share bundles encode/decode a valid project with metadata", () => {
    const project = instantiateTemplate("greeter", "Shared Hello")!;
    const encoded = encodeShareBundle({
      project, author: "  Ada  ", title: "Hello Share", note: "Try this!",
      createdAt: "2026-02-02T00:00:00.000Z",
    });
    expect(encoded.ok).toBe(true);
    if (!encoded.ok) return;
    expect(encoded.token.startsWith("PYIA1.")).toBe(true);
    const decoded = decodeShareBundle(encoded.token);
    expect(decoded.ok).toBe(true);
    if (!decoded.ok) return;
    expect(decoded.bundle.author).toBe("Ada");
    expect(decoded.bundle.title).toBe("Hello Share");
    expect(decoded.bundle.note).toBe("Try this!");
    expect(decoded.bundle.project.name).toBe("Shared Hello");
    expect(decoded.bundle.project.tree.length).toBe(project.tree.length);
  });

  test("corrupt or wrong share tokens are rejected without throwing", () => {
    expect(decodeShareBundle("").ok).toBe(false);
    expect(decodeShareBundle("nope").ok).toBe(false);
    expect(decodeShareBundle("PYIA1.%%%").ok).toBe(false);
    expect(decodeShareBundle("PYIA1." + base64UrlEncode("{bad json")).ok).toBe(false);
    expect(decodeShareBundle("PYIA1." + base64UrlEncode(JSON.stringify({ v: 1, kind: "share", project: { id: "x" } }))).ok).toBe(false);
    expect(decodeShareBundle("PYIA1." + "A".repeat(1_300_000)).ok).toBe(false);
  });

  test("share links round-trip through query/hash/raw paste", () => {
    const project = createProjectIR("p1", "Link Project", "hello");
    const enc = encodeShareBundle({ project });
    if (!enc.ok) throw new Error("encode failed");
    const link = buildShareLink("https://example.test/app/?lang=fa&share=old", enc.token);
    expect(link).toContain("share=");
    expect(link).toContain("lang=fa");
    expect(link).not.toContain("share=old");
    expect(extractShareToken(link)).toBe(enc.token);
    expect(extractShareToken("#share=" + enc.token)).toBe(enc.token);
    expect(extractShareToken(enc.token)).toBe(enc.token);
    expect(extractShareToken("https://example.test/?foo=1")).toBeNull();
    expect(decodeShareBundle(extractShareToken(link)!).ok).toBe(true);
  });
});

describe("stage 25: comments on blocks", () => {
  test("add, sanitize, resolve and delete comments", () => {
    let comments: BlockComment[] = [];
    const res = addBlockComment(comments, {
      projectId: "p1", blockId: "b1", author: "  Ms. Sara  ", text: "  Great loop!  ",
    }, "2026-03-01T10:00:00.000Z");
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    comments = res.comments;
    expect(res.comment.author).toBe("Ms. Sara");
    expect(res.comment.text).toBe("Great loop!");
    expect(res.comment.resolved).toBe(false);

    expect(addBlockComment(comments, { projectId: "p1", blockId: "b1", text: "   " }).ok).toBe(false);
    expect(addBlockComment(comments, { projectId: "p1", blockId: "", text: "hi" }).ok).toBe(false);

    const second = addBlockComment(comments, { projectId: "p1", blockId: "b2", text: "Second", author: "Ali" }, "2026-03-01T10:05:00.000Z");
    if (!second.ok) throw new Error("second failed");
    comments = second.comments;
    expect(commentCountsByBlock(comments, "p1")).toEqual({ b1: 1, b2: 1 });
    expect(commentsForProject(comments, "p1").length).toBe(2);
    expect(commentsForProject(comments, "other").length).toBe(0);

    comments = toggleBlockCommentResolved(comments, comments[0].id);
    expect(comments.find((c) => c.id === comments[0].id)?.resolved).toBe(true);
    expect(commentCountsByBlock(comments, "p1")).toEqual({ b2: 1 });
    comments = deleteBlockComment(comments, comments[1].id);
    expect(comments.length).toBe(1);
  });

  test("stored comment JSON is sanitized and corrupt entries are dropped", () => {
    const parsed = parseBlockComments(JSON.stringify([
      { id: "a", blockId: "b", text: "ok", projectId: "p", author: "A", createdAt: "2026-01-01T00:00:00.000Z", resolved: false },
      { id: "a", blockId: "b", text: "duplicate", projectId: "p" },
      { id: "b", blockId: "b", text: "" },
      null,
      { id: "c", blockId: "b", text: "second", resolved: "yes" },
    ]));
    expect(parsed.length).toBe(2);
    expect(parsed[1].resolved).toBe(false);
    expect(parseBlockComments("not json")).toEqual([]);
    expect(parseBlockComments(null)).toEqual([]);
    expect(parseBlockComments('{"a":1}')).toEqual([]);
    expect(parseBlockComments(serializeBlockComments(parsed))).toEqual(parsed);
  });
});

describe("stage 25: version history and visual diff", () => {
  test("snapshots store deep copies, cap per project and parse safely", () => {
    const project = createProjectIR("p1", "History", "hello");
    const snap = createSnapshot(project, "v1", "2026-04-01T00:00:00.000Z");
    const edited = JSON.parse(JSON.stringify(project));
    if ((edited.tree[0] as any).kind === "file") (edited.tree[0] as any).body.push({ id: "n1", kind: "pass" });
    expect(snap.project.tree).not.toBe(project.tree);
    const list = addSnapshot([], snap);
    expect(snapshotsForProject(list, "p1").length).toBe(1);
    let capped = list;
    for (let i = 0; i < 30; i++) {
      const s = createSnapshot(project, `v${i + 2}`, `2026-04-01T00:${String(i + 1).padStart(2, "0")}:00.000Z`);
      capped = addSnapshot(capped, s, 25);
    }
    expect(snapshotsForProject(capped, "p1").length).toBe(25);
    const parsed = parseSnapshots(JSON.stringify([
      ...capped,
      { id: "bad", project: { nope: true } },
      null,
    ]));
    expect(parsed.length).toBe(25);
    expect(parseSnapshots("junk")).toEqual([]);
    expect(deleteSnapshot(list, snap.id)).toEqual([]);
  });

  test("diffLines finds unchanged, added and removed lines in order", () => {
    const diff = diffLines("a\nb\nc\n", "a\nB\nc\nd\n");
    expect(diff.map((d) => `${d.kind}:${d.text}`)).toEqual([
      "same:a", "del:b", "add:B", "same:c", "add:d",
    ]);
    expect(diff.find((d) => d.text === "b")?.oldLine).toBe(2);
    expect(diff.find((d) => d.text === "B")?.newLine).toBe(2);
    expect(diffLines("", "x")).toEqual([{ kind: "add", text: "x", newLine: 1 }]);
    expect(diffLines("x", "")).toEqual([{ kind: "del", text: "x", oldLine: 1 }]);
  });

  test("diffProjects compares files and counts blocks", () => {
    const project = createProjectIR("p1", "Diff", "hello");
    const before = JSON.parse(JSON.stringify(project));
    const after = JSON.parse(JSON.stringify(project));
    // Change the greeting text constant value in the hello starter.
    const replaceText = (value: any): boolean => {
      if (Array.isArray(value)) { for (const v of value) if (replaceText(v)) return true; return false; }
      if (value && typeof value === "object") {
        if (value.kind === "const" && typeof value.value === "string" && value.value.includes("Hello")) {
          value.value = value.value.replace("Hello", "Salam");
          return true;
        }
        for (const v of Object.values(value)) if (replaceText(v)) return true;
      }
      return false;
    };
    expect(replaceText(after)).toBe(true);
    const diff = diffProjects(before, after);
    expect(diff.changedFiles).toBe(1);
    expect(diff.files[0].path).toBe("main.py");
    expect(diff.files[0].status).toBe("changed");
    expect(diff.files[0].lines.some((l) => l.kind === "del" && l.text.includes("Hello"))).toBe(true);
    expect(diff.files[0].lines.some((l) => l.kind === "add" && l.text.includes("Salam"))).toBe(true);
    expect(diff.addedLines).toBeGreaterThan(0);
    expect(diff.removedLines).toBeGreaterThan(0);
    expect(diff.blocksBefore).toBeGreaterThan(0);
  });
});

describe("stage 25: multi-cursor-ready presence reducer", () => {
  test("presence converges for out-of-order and duplicate events", () => {
    const p1: CollabOp = { eventId: "e1", peerId: "u1", seq: 1, at: "2026-05-01T00:00:00.000Z", kind: "presence", name: "Ada", color: "#f00", blockId: "b1" };
    const p2: CollabOp = { eventId: "e2", peerId: "u1", seq: 2, at: "2026-05-01T00:00:01.000Z", kind: "presence", name: "Ada", color: "#f00", blockId: "b2" };
    const p3: CollabOp = { eventId: "e3", peerId: "u2", seq: 1, at: "2026-05-01T00:00:02.000Z", kind: "presence", name: "Ali", color: "#0f0", line: 4 };

    const forward = applyCollabOps(createCollabState(), [p1, p2, p3]);
    const reverse = applyCollabOps(createCollabState(), [p2, p1, p3]);
    expect(forward.presence.u1.blockId).toBe("b2");
    expect(reverse.presence.u1.blockId).toBe("b2");
    expect(forward.presence.u2.line).toBe(4);

    const dup = reduceCollabEvent(forward, p2);
    expect(dup).toBe(forward);
    expect(Object.keys(dup.presence).length).toBe(2);

    const pruned = prunePresence(forward.presence, 60_000, Date.parse("2026-05-01T00:05:00.000Z"));
    expect(Object.keys(pruned)).toEqual([]);
  });

  test("comment ops add, resolve and delete idempotently", () => {
    const comment: BlockComment = {
      id: "c1", projectId: "p", blockId: "b1", author: "Ada", text: "Check this", resolved: false,
      createdAt: "2026-05-01T00:00:00.000Z",
    };
    const add: CollabOp = { eventId: "e1", peerId: "u1", seq: 1, at: comment.createdAt, kind: "comment-add", comment };
    const resolve: CollabOp = { eventId: "e2", peerId: "u2", seq: 2, at: "2026-05-01T00:01:00.000Z", kind: "comment-resolve", commentId: "c1", resolved: true };
    const del: CollabOp = { eventId: "e3", peerId: "u1", seq: 3, at: "2026-05-01T00:02:00.000Z", kind: "comment-delete", commentId: "c1" };
    let state = applyCollabOps(createCollabState(), [add, resolve]);
    expect(state.comments.length).toBe(1);
    expect(state.comments[0].resolved).toBe(true);
    // Older/duplicate ops do not undo newer state.
    state = reduceCollabEvent(state, add);
    expect(state.comments.length).toBe(1);
    const late = applyCollabOps(state, [del]);
    expect(late.comments.length).toBe(0);
  });
});

describe("stage 25: offline classroom kits", () => {
  test("classroom kit encodes/decodes with tasks and validates", () => {
    const project = instantiateTemplate("greeter", "Class Starter")!;
    const tasks = parseTaskList("1. Change the greeting\n- Add a loop\n\nAdd a loop");
    expect(tasks).toEqual(["Change the greeting", "Add a loop"]);
    const created = createClassroomKit(project, {
      className: "Python 101", teacher: "Ms. Sara",
      instructions: "Make the program greet everyone by name.",
      tasks: "Change the greeting\nAdd a loop",
    }, "2026-06-01T00:00:00.000Z");
    expect(created.ok).toBe(true);
    if (!created.ok) return;
    const enc = encodeClassroomKit(created.kit);
    expect(enc.ok).toBe(true);
    if (!enc.ok) return;
    expect(enc.token.startsWith("PYIA-CLASS1.")).toBe(true);
    const decoded = decodeClassroomKit(enc.token);
    expect(decoded.ok).toBe(true);
    if (!decoded.ok) return;
    expect(decoded.kit.className).toBe("Python 101");
    expect(decoded.kit.teacher).toBe("Ms. Sara");
    expect(decoded.kit.tasks).toEqual(["Change the greeting", "Add a loop"]);
    expect(decoded.kit.project.name).toBe(project.name);

    const link = buildClassroomLink("https://example.test/app", enc.token);
    expect(link).toContain("classroom=");
    expect(extractClassroomToken(link)).toBe(enc.token);
    expect(extractClassroomToken(enc.token)).toBe(enc.token);
    expect(extractClassroomToken("https://example.test/app")).toBeNull();
    expect(decodeClassroomKit("PYIA-CLASS1.bad!").ok).toBe(false);
    expect(decodeClassroomKit("nope").ok).toBe(false);
    expect(createClassroomKit(project, { className: "  ", teacher: "T", tasks: [] }).ok).toBe(false);
  });
});

import { describe, expect, test } from "bun:test";
import {
  PREREQUISITES,
  advanceDownload,
  createDownload,
  createInstallJob,
  downloadPercent,
  downloadTarget,
  evaluatePrerequisites,
  failDownload,
  jobDone,
  jobPercent,
  offlineFallback,
  parseInstallJob,
  pauseDownload,
  prerequisitesSummary,
  requestHeaders,
  resumeDownload,
  resumeInstallJob,
  setJobItem,
  verifyDownload,
} from "../src/prerequisites";

describe("stage 47 in-app prerequisites", () => {
  test("detects python/pip/venv/webview2/runtime with platform rules", () => {
    expect(PREREQUISITES.map((p) => p.id)).toEqual(["python", "pip", "venv", "webview2", "runtime"]);
    const win = evaluatePrerequisites({ python: { ok: true, version: "3.12.1" }, pip: { ok: true }, venv: { ok: false } }, "win32");
    expect(win.find((s) => s.id === "webview2")?.needed).toBe(true);
    expect(win.find((s) => s.id === "webview2")?.action).toBe("install");
    expect(win.find((s) => s.id === "venv")?.action).toBe("install");
    const linux = evaluatePrerequisites({ python: { ok: true, version: "3.12.1" }, pip: { ok: true }, venv: { ok: true } }, "linux");
    expect(linux.find((s) => s.id === "webview2")?.needed).toBe(false);
    expect(linux.find((s) => s.id === "webview2")?.ok).toBe(true);
    expect(linux.find((s) => s.id === "runtime")?.required).toBe(false);
    const sum = prerequisitesSummary(win);
    expect(sum.ready).toBe(false);
    expect(sum.missingRequired.sort()).toEqual(["venv", "webview2"]);
    const ready = prerequisitesSummary(evaluatePrerequisites({ python: { ok: true }, pip: { ok: true }, venv: { ok: true }, webview2: { ok: true } }, "win32"));
    expect(ready.ready).toBe(true);
    expect(ready.percent).toBe(100);
  });

  test("download targets are https official pages without terminal commands", () => {
    for (const id of ["python", "pip", "venv", "webview2", "runtime"] as const) {
      for (const platform of ["win32", "darwin", "linux"] as const) {
        const t = downloadTarget(id, platform);
        if (t) {
          expect(t.url.startsWith("https://")).toBe(true);
          expect(t.label.fa).toMatch(/[\u0600-\u06FF]/);
        }
        const fb = offlineFallback(id, platform);
        expect(fb.title.fa).toMatch(/[\u0600-\u06FF]/);
        expect(fb.steps.length).toBeGreaterThanOrEqual(3);
        expect(JSON.stringify(fb)).not.toMatch(/terminal|command line|cmd\\.exe|powershell/i);
      }
    }
  });

  test("download progress is resumable with Range headers and verification", () => {
    let d = createDownload("python", "https://example.org/python.exe", 1000, "abc123");
    expect(requestHeaders(d)).toEqual({});
    d = advanceDownload(d, 400);
    expect(downloadPercent(d)).toBe(40);
    d = pauseDownload(d);
    expect(d.status).toBe("paused");
    expect(requestHeaders(d)).toEqual({ Range: "bytes=400-" });
    d = resumeDownload(d);
    expect(d.status).toBe("downloading");
    d = advanceDownload(d, 600);
    expect(d.status).toBe("verifying");
    const bad = verifyDownload(d, "wrong");
    expect(bad.ok).toBe(false);
    expect(bad.state.receivedBytes).toBe(0);
    const retry = advanceDownload(bad.state, 1000);
    const good = verifyDownload(retry, "abc123");
    expect(good.ok).toBe(true);
    expect(good.state.status).toBe("done");
    expect(downloadPercent(good.state)).toBe(100);
  });

  test("offline failure is graceful and resumable", () => {
    let d = advanceDownload(createDownload("webview2", "https://example.org/wv.exe", 500), 200);
    d = failDownload(d, true);
    expect(d.status).toBe("offline");
    expect(d.receivedBytes).toBe(200);
    d = resumeDownload(d, true);
    expect(d.status).toBe("offline");
    d = resumeDownload(d, false);
    expect(d.status).toBe("downloading");
    expect(requestHeaders(d)).toEqual({ Range: "bytes=200-" });
  });

  test("install job tracks item progress, resumes and parses safely", () => {
    let job = createInstallJob(["python", "pip", "venv"], "win32");
    job = setJobItem(job, 0, { status: "done", percent: 100 });
    job = setJobItem(job, 1, { status: "failed", percent: 30, message: { en: "Stopped", fa: "متوقف شد" } });
    expect(jobPercent(job)).toBe(43);
    expect(jobDone(job)).toBe(false);
    const resumed = resumeInstallJob(job);
    expect(resumed.resumed).toBe(true);
    expect(resumed.current).toBe(1);
    expect(resumed.items[1].status).toBe("waiting");
    expect(parseInstallJob(JSON.stringify(job))?.items.length).toBe(3);
    expect(parseInstallJob("nope")).toBeNull();
    let all = job;
    for (let i = 0; i < 3; i++) all = setJobItem(all, i, { status: "done", percent: 100 });
    expect(jobDone(all)).toBe(true);
    expect(jobPercent(all)).toBe(100);
  });
});

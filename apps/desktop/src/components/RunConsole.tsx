import React, { useEffect, useMemo, useRef, useState } from "react";
import { contentLang, type Language } from "../i18n";
import type { FileNode, ProjectIR } from "../../../../packages/core/src/ir";
import { recordQuestEvent } from "../progress";
import { codeFingerprint, inlineOutputMap } from "../../../../packages/core/src/live";
import { GlossaryTip } from "./GlossaryTip";
import { isAndroidApp } from "../platform";
import { generateFileCode } from "../../../../packages/core/src/codegen";

type RunStatus = "idle" | "starting" | "running" | "exited" | "stopped" | "timeout" | "failed";

interface Chunk {
  seq: number;
  stream: "stdout" | "stderr" | "input" | "system";
  text: string;
  ts?: number;
}

interface ErrorFrame {
  path: string;
  line: number;
  func?: string;
  fileId?: string;
  nodeId?: string;
}

interface FriendlyError {
  code: string;
  errorType: string;
  rawMessage: string;
  title: { en: string; fa: string };
  detail: { en: string; fa: string };
  hint: { en: string; fa: string };
  action?: "show-block" | "open-packages" | "open-settings" | "run-again" | "open-export";
  frames: ErrorFrame[];
}

interface RunSnapshot {
  id: string;
  status: Exclude<RunStatus, "idle" | "starting">;
  exitCode: number | null;
  error: FriendlyError | null;
  durationMs?: number;
  timeoutMs?: number;
  chunks?: Chunk[];
  nextSeq?: number;
}

function offlineError(t: any): FriendlyError {
  return {
    code: "offline",
    errorType: "Offline",
    rawMessage: "",
    title: { en: t.runner.offlineTitle, fa: t.runner.offlineTitle },
    detail: { en: t.runner.offlineBody, fa: t.runner.offlineBody },
    hint: { en: t.runner.offlineHint, fa: t.runner.offlineHint },
    action: "open-export",
    frames: [],
  };
}

export interface RunLifecycleEvent {
  status: "started" | "exited" | "stopped" | "timeout" | "failed";
  exitCode: number | null;
}

export function RunConsole({
  t,
  lang,
  project,
  activeFile,
  onFocusFrame,
  onRunEvent,
  onInlineOutputs,
  onOpenPackages,
  onOpenSettings,
  onOpenExport,
  onOpenShare,
  whatChanged,
}: {
  t: any;
  lang: Language;
  project: ProjectIR;
  activeFile: FileNode | null;
  onFocusFrame?: (frame: ErrorFrame) => void;
  onRunEvent?: (event: RunLifecycleEvent) => void;
  onInlineOutputs?: (map: Record<string, string[]>) => void;
  onOpenPackages?: () => void;
  onOpenSettings?: () => void;
  onOpenExport?: () => void;
  onOpenShare?: () => void;
  whatChanged?: { kind: "same" | "added" | "removed" | "changed"; file: string } | null;
}) {
  const android = useMemo(() => isAndroidApp(), []);
  const [status, setStatus] = useState<RunStatus>("idle");
  const [chunks, setChunks] = useState<Chunk[]>([]);
  const [error, setError] = useState<FriendlyError | null>(null);
  const [exitCode, setExitCode] = useState<number | null>(null);
  const [durationMs, setDurationMs] = useState<number | undefined>(undefined);
  const [input, setInput] = useState("");
  const [offline, setOffline] = useState(false);
  const [hotReload, setHotReload] = useState<boolean>(() => {
    try { return localStorage.getItem("pythonia.hotReload") === "on"; } catch { return false; }
  });
  const fingerprint = useMemo(() => codeFingerprint(project, activeFile?.id), [project, activeFile?.id]);
  const hotFingerprintRef = useRef(fingerprint);
  const hotTimerRef = useRef<number | null>(null);
  const inlineRunIdRef = useRef<string | null>(null);
  const onInlineOutputsRef = useRef(onInlineOutputs);
  onInlineOutputsRef.current = onInlineOutputs;

  const idRef = useRef<string | null>(null);
  const seqRef = useRef(0);
  const timerRef = useRef<number | null>(null);
  const mountedRef = useRef(true);
  const statusRef = useRef<RunStatus>("idle");
  statusRef.current = status;

  const outputRef = useRef<HTMLPreElement>(null);
  const runActionRef = useRef<() => void>(() => {});
  const onRunEventRef = useRef(onRunEvent);
  onRunEventRef.current = onRunEvent;
  const reportedRef = useRef<string>("");

  const reportRun = (status: RunStatus, exitCode: number | null) => {
    if (status === "idle" || status === "starting" || status === "running") return;
    const key = `${status}:${exitCode ?? ""}`;
    if (reportedRef.current === key) return;
    reportedRef.current = key;
    onRunEventRef.current?.({ status, exitCode });
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
        if (document.querySelector(".modal-backdrop")) return;
        e.preventDefault();
        runActionRef.current?.();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (timerRef.current) window.clearTimeout(timerRef.current);
      if (hotTimerRef.current) window.clearTimeout(hotTimerRef.current);
      const id = idRef.current;
      if (id && (statusRef.current === "running" || statusRef.current === "starting")) {
        fetch(`/api/run/${id}/stop`, { method: "POST" }).catch(() => {});
      }
    };
  }, []);

  // Reset the console when the edited file changes.
  useEffect(() => {
    const id = idRef.current;
    if (id && (statusRef.current === "running" || statusRef.current === "starting")) {
      fetch(`/api/run/${id}/stop`, { method: "POST" }).catch(() => {});
    }
    if (timerRef.current) window.clearTimeout(timerRef.current);
    if (hotTimerRef.current) { window.clearTimeout(hotTimerRef.current); hotTimerRef.current = null; }
    idRef.current = null;
    seqRef.current = 0;
    inlineRunIdRef.current = null;
    hotFingerprintRef.current = fingerprint;
    onInlineOutputsRef.current?.({});
    setStatus("idle");
    setChunks([]);
    setError(null);
    setExitCode(null);
    setDurationMs(undefined);
    setOffline(false);
    reportedRef.current = "";
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeFile?.id]);

  useEffect(() => {
    const el = outputRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [chunks.length]);

  const clearTimer = () => {
    if (timerRef.current) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  };

  const fetchInlineOutputs = async (id: string) => {
    if (inlineRunIdRef.current === id) return;
    inlineRunIdRef.current = id;
    try {
      const r = await fetch("/api/debug", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ project, fileId: activeFile?.id, maxSteps: 400 }),
      });
      if (!r.ok) return;
      const data = await r.json();
      if (!mountedRef.current) return;
      const map = inlineOutputMap({ steps: data.steps ?? [], stdout: String(data.stdout ?? "") });
      onInlineOutputsRef.current?.(map);
    } catch { /* inline bubbles are best-effort */ }
  };

  const poll = (id: string) => {
    clearTimer();
    timerRef.current = window.setTimeout(async () => {
      if (!mountedRef.current || idRef.current !== id) return;
      try {
        const r = await fetch(`/api/run/${id}?since=${seqRef.current}`);
        if (!r.ok) throw new Error("bad status " + r.status);
        const data = (await r.json()) as RunSnapshot;
        if (!mountedRef.current || idRef.current !== id) return;
        if (data.chunks && data.chunks.length) {
          setChunks((prev) => [...prev, ...data.chunks!]);
        }
        seqRef.current = data.nextSeq ?? seqRef.current;
        setStatus(data.status);
        setExitCode(data.exitCode);
        setError(data.error);
        setDurationMs(data.durationMs);
        if (data.status === "exited" && data.exitCode === 0) {
          recordQuestEvent("run-program");
          void fetchInlineOutputs(id);
        }
        reportRun(data.status, data.exitCode);
        if (data.status === "running") poll(id);
      } catch {
        if (!mountedRef.current) return;
        setStatus("failed");
        setOffline(true);
        setError(offlineError(t));
        reportRun("failed", null);
      }
    }, 110);
  };

  const run = async (force = false) => {
    if (android) return;
    if (!force && (status === "running" || status === "starting")) return;
    clearTimer();
    setChunks([]);
    setError(null);
    setExitCode(null);
    setDurationMs(undefined);
    setOffline(false);
    setStatus("starting");
    seqRef.current = 0;
    reportedRef.current = "";
    inlineRunIdRef.current = null;
    onInlineOutputsRef.current?.({});
    onRunEventRef.current?.({ status: "started", exitCode: null });
    try {
      const r = await fetch("/api/run", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ project, fileId: activeFile?.id, timeoutMs: 10000 }),
      });
      if (!r.ok) throw new Error("bad status " + r.status);
      const snap = (await r.json()) as RunSnapshot;
      if (!mountedRef.current) return;
      idRef.current = snap.id;
      if (snap.chunks?.length) setChunks(snap.chunks);
      seqRef.current = snap.nextSeq ?? 0;
      setStatus(snap.status);
      setError(snap.error);
      setExitCode(snap.exitCode);
      setDurationMs(snap.durationMs);
      if (snap.status === "exited" && snap.exitCode === 0) {
        recordQuestEvent("run-program");
        void fetchInlineOutputs(snap.id);
      }
      reportRun(snap.status, snap.exitCode);
      if (snap.status === "running") poll(snap.id);
    } catch {
      if (!mountedRef.current) return;
      setStatus("failed");
      setOffline(true);
      setError(offlineError(t));
      reportRun("failed", null);
    }
  };

  runActionRef.current = () => { void run(); };

  useEffect(() => {
    const onGuidedRun = () => runActionRef.current?.();
    window.addEventListener("pythonia-guided-run", onGuidedRun);
    return () => window.removeEventListener("pythonia-guided-run", onGuidedRun);
  }, []);

  // Hot reload: when blocks change and hot reload is on, restart automatically.
  useEffect(() => {
    if (!hotReload) {
      hotFingerprintRef.current = fingerprint;
      return;
    }
    if (fingerprint === hotFingerprintRef.current) return;
    hotFingerprintRef.current = fingerprint;
    if (hotTimerRef.current) window.clearTimeout(hotTimerRef.current);
    hotTimerRef.current = window.setTimeout(async () => {
      if (!mountedRef.current) return;
      const id = idRef.current;
      if (id && (statusRef.current === "running" || statusRef.current === "starting")) {
        try { await fetch(`/api/run/${id}/stop`, { method: "POST" }); } catch { /* ignore */ }
        await new Promise((r) => window.setTimeout(r, 120));
      }
      if (mountedRef.current) void run(true);
    }, 650);
    return () => { if (hotTimerRef.current) window.clearTimeout(hotTimerRef.current); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fingerprint, hotReload]);

  const toggleHotReload = () => {
    setHotReload((v) => {
      const next = !v;
      try { localStorage.setItem("pythonia.hotReload", next ? "on" : "off"); } catch { /* ignore */ }
      return next;
    });
  };

  const stop = async () => {
    const id = idRef.current;
    if (!id || (status !== "running" && status !== "starting")) return;
    try {
      const r = await fetch(`/api/run/${id}/stop`, { method: "POST" });
      if (r.ok) {
        recordQuestEvent("stop-run");
        const snap = (await r.json()) as RunSnapshot;
        if (mountedRef.current) {
          setError(snap.error);
        }
      }
    } catch { /* polling will notice */ }
    if (status === "starting") setStatus("running");
  };

  const [detailsCopied, setDetailsCopied] = useState(false);
  const copyErrorDetails = () => {
    if (!friendly) return;
    const details = `${friendly.errorType}: ${friendly.rawMessage}\n${JSON.stringify(friendly, null, 2)}`;
    try {
      void navigator.clipboard?.writeText(details).catch(() => {});
      setDetailsCopied(true);
      window.setTimeout(() => setDetailsCopied(false), 1800);
    } catch { /* clipboard unavailable */ }
  };

  const clear = () => {
    if (status === "running" || status === "starting") return;
    recordQuestEvent("clear-console");
    setChunks([]);
    setError(null);
    setExitCode(null);
    setDurationMs(undefined);
    setStatus("idle");
    setOffline(false);
  };

  const sendInput = async (e: React.FormEvent) => {
    e.preventDefault();
    const id = idRef.current;
    if (!id || status !== "running") return;
    const text = input;
    setInput("");
    try {
      await fetch(`/api/run/${id}/input`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ text }),
      });
    } catch { /* ignore */ }
  };

  const statusKey: Record<RunStatus, string> = {
    idle: "idle",
    starting: "starting",
    running: "running",
    exited: exitCode === 0 ? "exited" : "failed",
    stopped: "stopped",
    timeout: "timeout",
    failed: "failed",
  };
  const statusText = t.runner.status[statusKey[status]] as string;
  const isBusy = status === "running" || status === "starting";
  const fileName = activeFile ? `${activeFile.name}.py` : "—";
  const showError = !!error && !(status === "stopped");
  const friendly = error;

  if (android) {
    const copyGuideCode = async () => {
      try {
        const code = activeFile ? generateFileCode(activeFile) : "";
        await navigator.clipboard.writeText(code);
        setDetailsCopied(true);
        window.setTimeout(() => setDetailsCopied(false), 1800);
      } catch { /* clipboard unavailable */ }
    };
    return (
      <section className="panel clay run-console android-run-guide" aria-labelledby="console-title" data-testid="run-console" data-mode="android-guide">
        <div className="panel-head console-head">
          <div>
            <h2 id="console-title">💻 {t.androidRun.title}</h2>
            <p className="muted small">{t.androidRun.honestNote}</p>
          </div>
        </div>
        <p className="android-run-body">{t.androidRun.body}</p>
        <ol className="android-run-steps" data-testid="android-run-steps">
          <li>{t.androidRun.step1}</li>
          <li>{t.androidRun.step2}</li>
          <li>{t.androidRun.step3}</li>
        </ol>
        <div className="row-gap android-run-actions">
          <button type="button" className="btn primary small" data-testid="android-export-cta" onClick={() => onOpenExport?.()}>
            ⬇ {t.androidRun.exportCta}
          </button>
          <button type="button" className="btn ghost small" data-testid="android-share-cta" onClick={() => onOpenShare?.()}>
            🔗 {t.androidRun.shareCta}
          </button>
          <button type="button" className="btn ghost small" data-testid="android-copy-code" onClick={() => { void copyGuideCode(); }} disabled={!activeFile}>
            {detailsCopied ? `✓ ${t.export.copied}` : `📋 ${t.androidRun.copyCta}`}
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className="panel clay run-console" aria-labelledby="console-title" data-testid="run-console">
      <div className="panel-head console-head">
        <div>
          <h2 id="console-title">{t.runner.title}</h2>
          <p className="muted small">{t.runner.subtitle.replace("{file}", fileName)}</p>
        </div>
        <div className="console-actions row-gap">
          <span
            className={`status-pill st-${statusKey[status]} ${status === "running" ? "pulse" : ""}`}
            data-testid="runner-status"
            data-status={status}
            data-exit={exitCode === null ? "" : String(exitCode)}
          >
            {statusText}
          </span>
          <button
            type="button"
            className="btn primary small"
            data-testid="run-button"
            onClick={() => { void run(); }}
            disabled={isBusy || !activeFile}
            aria-keyshortcuts="Control+Enter"
            title={`${t.runner.run} (${t.a11y.runShortcut})`}
          >
            ▶ {t.runner.run}
          </button>
          <button
            type="button"
            className="btn danger small"
            data-testid="stop-button"
            onClick={stop}
            disabled={!isBusy}
          >
            ■ {t.runner.stop}
          </button>
          <button
            type="button"
            className={`btn ghost small hot-reload-btn ${hotReload ? "active" : ""}`}
            data-testid="hot-reload-toggle"
            aria-pressed={hotReload}
            onClick={toggleHotReload}
            title={t.liveTools.hotReloadHint}
          >
            ⟳ {hotReload ? t.liveTools.hotReloadOn : t.liveTools.hotReloadOff}
          </button>
          <button
            type="button"
            className="btn ghost small"
            data-testid="clear-console"
            onClick={clear}
            disabled={isBusy || (chunks.length === 0 && !error)}
          >
            {t.runner.clear}
          </button>
        </div>
      </div>

      <pre className="console-output" ref={outputRef} dir="ltr" data-testid="console-output" aria-live="polite">
        {chunks.length === 0 && !error ? (
          <span className="console-placeholder">{t.runner.placeholder}</span>
        ) : (
          chunks.map((c) => (
            <span key={c.seq} className={`chunk chunk-${c.stream}`} data-stream={c.stream}>
              {c.stream === "input" ? `> ${c.text}` : c.text}
            </span>
          ))
        )}
      </pre>

      <form className="console-input-row" onSubmit={sendInput}>
        <input
          className="console-input"
          data-testid="console-input"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={status === "running" ? t.runner.inputPlaceholder : t.runner.inputHint}
          disabled={status !== "running"}
          aria-label={t.runner.inputPlaceholder}
          dir="auto"
        />
        <button type="submit" className="btn soft small" data-testid="console-send" disabled={status !== "running"}>
          {t.runner.send} ↵
        </button>
      </form>
      {status === "running" && <p className="muted small console-hint">{t.runner.inputHint}</p>}

      {durationMs !== undefined && status !== "idle" && !showError && (
        <p className="console-summary" data-testid="console-summary">
          {status === "exited" && exitCode === 0 ? "✓ " + t.runner.exitOk : status === "stopped" ? "■ " + t.runner.status.stopped : ""}
          {durationMs !== undefined ? ` · ${t.runner.duration.replace("{s}", String(Math.round(durationMs / 100) / 10))}` : ""}
        </p>
      )}

      {showError && friendly && (
        <div className="friendly-error" role="alert" data-testid="runner-error" data-code={friendly.code}>
          <div className="friendly-error-head">
            <span className="friendly-icon" aria-hidden="true">🩹</span>
            <div>
              <h3>{friendly.title[contentLang(lang)]}</h3>
              <p>{friendly.detail[contentLang(lang)]}</p>
            </div>
          </div>
          <div className="friendly-hint">
            <strong>{t.runner.hintTitle}:</strong> {friendly.hint[contentLang(lang)]}
          </div>
          {whatChanged && (
            <p className="what-changed" data-testid="what-changed" data-kind={whatChanged.kind}>
              🕘 {t.runner.whatChanged
                .replace("{change}", t.runner[`change${whatChanged.kind[0].toUpperCase()}${whatChanged.kind.slice(1)}`])
                .replace("{file}", whatChanged.file)}
            </p>
          )}
          <div className="error-actions row-gap">
            <button
              type="button"
              className="btn primary small"
              data-testid="error-fix-button"
              data-action={friendly.action ?? "show-block"}
              onClick={() => {
                const action = friendly.action ?? "show-block";
                if (action === "open-packages") onOpenPackages?.();
                else if (action === "open-settings") onOpenSettings?.();
                else if (action === "run-again") { void run(); }
                else if (action === "open-export") onOpenExport?.();
                else if (friendly.frames[0]) onFocusFrame?.(friendly.frames[0]);
              }}
            >
              {friendly.action === "open-packages"
                ? `📦 ${t.runner.fixOpenPackages}`
                : friendly.action === "open-settings"
                  ? `⚙ ${t.runner.fixOpenSettings}`
                  : friendly.action === "run-again"
                    ? `↻ ${t.runner.fixRunAgain}`
                    : friendly.action === "open-export"
                      ? `⬇ ${t.runner.fixOpenExport}`
                      : `🎯 ${t.runner.fixShowBlock}`}
            </button>
            <button type="button" className="btn ghost small" data-testid="copy-error-details" onClick={copyErrorDetails}>
              {detailsCopied ? `✓ ${t.runner.copiedDetails}` : `📋 ${t.runner.copyDetails}`}
            </button>
          </div>
          <details className="error-tech" data-testid="error-tech">
            <summary className="link-btn">{t.runner.moreDetails}</summary>
            <pre className="error-tech-raw" dir="ltr">{friendly.rawMessage}</pre>
          </details>
          {friendly.code === "timeout" && (
            <p className="muted small">{t.runner.timeoutNote.replace("{s}", String(Math.round((friendly.rawMessage.match(/([0-9.]+)s/) ?? [, "10"])[1] as any)))}</p>
          )}
          {friendly.frames.length > 0 && (
            <div className="friendly-frames">
              <span className="muted small">{t.runner.where}: <GlossaryTip term="traceback" lang={contentLang(lang)} /></span>
              {friendly.frames.map((f, i) => (
                <button
                  key={i}
                  type="button"
                  className="frame-btn"
                  data-testid="error-frame"
                  data-file={f.fileId ?? ""}
                  data-node={f.nodeId ?? ""}
                  data-path={f.path}
                  onClick={() => onFocusFrame?.(f)}
                >
                  📍 {t.runner.frameLabel.replace("{path}", f.path).replace("{line}", String(f.line))}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
      {offline && null}
    </section>
  );
}

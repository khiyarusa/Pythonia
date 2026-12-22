import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { contentLang, type Language } from "../i18n";
import { codeFingerprint, changedLocals, type LocalValue } from "../../../../packages/core/src/live";
import type { FileNode, ProjectIR } from "../../../../packages/core/src/ir";

interface DebugStep {
  step: number;
  line: number;
  func: string;
  nodeId?: string;
  locals: Record<string, LocalValue>;
  stdoutLength: number;
}
interface DebugResult {
  ok: boolean;
  steps: DebugStep[];
  stdout: string;
  error: { code: string; errorType: string; title: { en: string; fa: string }; detail: { en: string; fa: string }; hint: { en: string; fa: string }; frames: Array<{ path: string; line: number; nodeId?: string }> } | null;
}

export function LiveInspector({
  t,
  lang,
  project,
  activeFile,
  onFocusBlock,
}: {
  t: any;
  lang: Language;
  project: ProjectIR;
  activeFile: FileNode | null;
  onFocusBlock?: (nodeId: string) => void;
}) {
  const [auto, setAuto] = useState(true);
  const [loading, setLoading] = useState(false);
  const [offline, setOffline] = useState(false);
  const [result, setResult] = useState<DebugResult | null>(null);
  const seqRef = useRef(0);
  const mountedRef = useRef(true);
  const fingerprint = useMemo(() => codeFingerprint(project, activeFile?.id), [project, activeFile?.id]);

  useEffect(() => {
    mountedRef.current = true;
    return () => { mountedRef.current = false; };
  }, []);

  const refresh = useCallback(async () => {
    if (!activeFile) return;
    const seq = ++seqRef.current;
    setLoading(true);
    setOffline(false);
    try {
      const r = await fetch("/api/debug", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ project, fileId: activeFile.id, maxSteps: 400 }),
      });
      if (!r.ok) throw new Error("bad status " + r.status);
      const data = (await r.json()) as DebugResult;
      if (!mountedRef.current || seq !== seqRef.current) return;
      setResult(data);
    } catch {
      if (!mountedRef.current || seq !== seqRef.current) return;
      setOffline(true);
    } finally {
      if (mountedRef.current && seq === seqRef.current) setLoading(false);
    }
  }, [project, activeFile]);

  // Auto-live: refresh after the code settles (also refreshes when switching files).
  useEffect(() => {
    if (!auto) return;
    const timer = window.setTimeout(() => { void refresh(); }, 650);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [auto, fingerprint, activeFile?.id]);

  const steps = result?.steps ?? [];
  const last = steps.length ? steps[steps.length - 1] : null;
  const prev = steps.length > 1 ? steps[steps.length - 2] : null;
  const changed = useMemo(() => new Set(changedLocals(prev?.locals, last?.locals)), [prev, last]);
  const vars = last ? Object.entries(last.locals).sort(([a], [b]) => a.localeCompare(b)) : [];

  return (
    <section className="panel clay live-inspector" aria-labelledby="live-inspector-title" data-testid="live-inspector" data-auto={auto ? "on" : "off"}>
      <div className="panel-head console-head">
        <div>
          <h2 id="live-inspector-title">🔎 {t.liveTools.inspectorTitle}</h2>
          <p className="muted small">{t.liveTools.inspectorSubtitle}</p>
        </div>
        <div className="row-gap">
          <button
            type="button"
            className={`btn small ${auto ? "primary" : "ghost"}`}
            data-testid="live-toggle"
            aria-pressed={auto}
            onClick={() => setAuto((v) => !v)}
          >
            {auto ? "● " : "○ "}{t.liveTools.auto}
          </button>
          <button
            type="button"
            className="btn soft small"
            data-testid="live-refresh"
            onClick={() => { void refresh(); }}
            disabled={loading || !activeFile}
          >
            ↻ {t.liveTools.refresh}
          </button>
        </div>
      </div>

      {loading && <p className="muted small" role="status" data-testid="live-status">{t.liveTools.refreshing}</p>}
      {offline && !loading && (
        <p className="import-error small" role="alert" data-testid="live-offline">{t.liveTools.offline}</p>
      )}
      {result?.error && !loading && !offline && (
        <p className="import-error small" role="alert" data-testid="live-error">
          {result.error.title[contentLang(lang)]}: {result.error.detail[contentLang(lang)]}
        </p>
      )}

      {!loading && !offline && !result?.error && (
        <>
          {last && (
            <p className="muted small live-inspector-where" dir="ltr" data-testid="live-where">
              📍 {last.func}() · line {last.line}
              {last.nodeId && onFocusBlock && (
                <button type="button" className="link-btn small" onClick={() => onFocusBlock(last.nodeId!)} data-testid="live-show-block">
                  🧩 {t.profiler.showBlock}
                </button>
              )}
            </p>
          )}
          {vars.length === 0 ? (
            <p className="muted small" data-testid="live-no-vars">{t.liveTools.noVars}</p>
          ) : (
            <ul className="live-vars-list" data-testid="live-vars">
              {vars.map(([name, info]) => (
                <li key={name} className={`live-var ${changed.has(name) ? "changed" : ""}`} data-testid="live-var">
                  <span className="live-var-name" dir="ltr">{name}</span>
                  <span className="live-var-value" dir="ltr">{info.value}</span>
                  <span className="live-var-type">{info.type}</span>
                  {changed.has(name) && <span className="meta-pill warn" data-testid="live-var-changed">{t.liveTools.changed}</span>}
                </li>
              ))}
            </ul>
          )}
          {result?.stdout && (
            <div className="live-inspector-output">
              <span className="muted small">{t.repl.output}</span>
              <pre className="live-inspector-pre" dir="ltr" data-testid="live-output">{result.stdout.slice(-1200)}</pre>
            </div>
          )}
        </>
      )}
    </section>
  );
}

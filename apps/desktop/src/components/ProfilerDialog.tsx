import React, { useEffect, useRef, useState } from "react";
import { useModalA11y } from "../a11y";
import { contentLang, type Language } from "../i18n";
import type { FileNode, ProjectIR } from "../../../../packages/core/src/ir";

interface ProfileEntry {
  file: string;
  line: number;
  func: string;
  calls: number;
  primitive: number;
  cumulative: number;
  nodeId?: string;
  percent: number;
}
interface ProfileResult {
  ok: boolean;
  entries: ProfileEntry[];
  totalCumulative: number;
  error: { code: string; errorType: string; title: { en: string; fa: string }; detail: { en: string; fa: string }; hint: { en: string; fa: string }; frames: Array<{ path: string; line: number; nodeId?: string }> } | null;
  durationMs: number;
}

function fmtMs(n: number): string {
  if (!Number.isFinite(n)) return "0 ms";
  if (n < 1) return `${Math.round(n * 1000) / 1000} ms`;
  if (n < 100) return `${Math.round(n * 10) / 10} ms`;
  return `${Math.round(n)} ms`;
}

export function ProfilerDialog({
  t,
  lang,
  project,
  activeFile,
  onClose,
  onFocusBlock,
}: {
  t: any;
  lang: Language;
  project: ProjectIR;
  activeFile: FileNode | null;
  onClose: () => void;
  onFocusBlock?: (nodeId: string) => void;
}) {
  const dialogRef = useRef<HTMLDivElement>(null);
  useModalA11y(dialogRef, onClose);
  const [result, setResult] = useState<ProfileResult | null>(null);
  const [running, setRunning] = useState(false);
  const [offline, setOffline] = useState(false);

  const measure = async () => {
    setRunning(true);
    setResult(null);
    setOffline(false);
    try {
      const r = await fetch("/api/profile", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ project, fileId: activeFile?.id }),
      });
      if (!r.ok) throw new Error("bad status " + r.status);
      const data = (await r.json()) as ProfileResult;
      setResult(data);
    } catch {
      setOffline(true);
    } finally {
      setRunning(false);
    }
  };

  useEffect(() => {
    void measure();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const entries = result?.entries ?? [];
  const max = entries.length ? Math.max(...entries.map((e) => e.cumulative), 0.000001) : 1;

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div ref={dialogRef} className="modal clay profile-dialog" role="dialog" aria-modal="true" aria-labelledby="profile-title" data-testid="profile-dialog">
        <div className="modal-head">
          <div>
            <h2 id="profile-title">🔥 {t.profiler.title}</h2>
            <p className="muted">{t.profiler.subtitle}</p>
          </div>
          <button className="icon-btn" aria-label={t.profiler.close} onClick={onClose} data-testid="profile-close">✕</button>
        </div>

        {running && (
          <div className="import-loading" role="status" data-testid="profile-loading">
            <span className="spinner" aria-hidden="true" />
            <p>{t.profiler.running}</p>
          </div>
        )}
        {offline && !running && (
          <div className="import-error" role="alert" data-testid="profile-offline">
            <p>{t.profiler.offline}</p>
          </div>
        )}

        {result && !running && (
          <>
            <div className="profile-toolbar">
              <span className="meta-pill" data-testid="profile-total">
                ⏱ {t.profiler.totalTime.replace("{ms}", String(Math.round(result.durationMs)))}
              </span>
              <button type="button" className="btn soft small" onClick={() => { void measure(); }} data-testid="profile-run-again">↻ {t.profiler.runAgain}</button>
            </div>

            {result.ok && entries.length === 0 && (
              <p className="muted" data-testid="profile-empty">{t.profiler.empty}</p>
            )}

            {result.ok && entries.length > 0 && (
              <>
                <p className="muted small">{t.profiler.legend}</p>
                <div className="profile-flame" role="table" aria-label={t.profiler.title} data-testid="profile-flame">
                  <div className="profile-row profile-head" role="row">
                    <span role="columnheader">{t.profiler.headerFunc}</span>
                    <span role="columnheader">{t.profiler.headerTime}</span>
                    <span role="columnheader">{t.profiler.headerCalls}</span>
                    <span role="columnheader">{t.profiler.headerWhere}</span>
                  </div>
                  {entries.map((e, i) => (
                    <div
                      key={`${e.file}:${e.line}:${e.func}:${i}`}
                      className="profile-row"
                      role="row"
                      data-testid="profile-row"
                      data-func={e.func}
                    >
                      <span className="profile-func" dir="ltr">
                        {e.func === "<module>" ? t.profiler.functionDef : e.func}
                      </span>
                      <span className="profile-bar-cell">
                        <span
                          className="profile-bar"
                          data-testid="profile-bar"
                          data-percent={String(e.percent)}
                          style={{ width: `${Math.max(4, Math.round((e.cumulative / max) * 100))}%` }}
                        />
                      </span>
                      <span className="profile-time" dir="ltr">{fmtMs(e.cumulative)} · {e.percent}%</span>
                      <span className="profile-calls" dir="ltr">×{e.calls}</span>
                      <span className="profile-where">
                        <code dir="ltr">{e.file}:{e.line}</code>
                        {e.nodeId && onFocusBlock && (
                          <button
                            type="button"
                            className="link-btn small"
                            data-testid="profile-show-block"
                            onClick={() => onFocusBlock(e.nodeId!)}
                          >
                            🧩 {t.profiler.showBlock}
                          </button>
                        )}
                      </span>
                    </div>
                  ))}
                </div>
              </>
            )}

            {result.error && (
              <div className="friendly-error" role="alert" data-testid="profile-error" data-code={result.error.code}>
                <div className="friendly-error-head">
                  <span className="friendly-icon" aria-hidden="true">🩹</span>
                  <div>
                    <h3>{result.error.title[contentLang(lang)]}</h3>
                    <p>{result.error.detail[contentLang(lang)]}</p>
                  </div>
                </div>
                <div className="friendly-hint"><strong>{t.runner.hintTitle}:</strong> {result.error.hint[contentLang(lang)]}</div>
              </div>
            )}
          </>
        )}

        <div className="modal-actions">
          <button type="button" className="btn ghost" onClick={onClose}>{t.profiler.close}</button>
        </div>
      </div>
    </div>
  );
}

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useModalA11y } from "../a11y";
import { contentLang, type Language } from "../i18n";
import { generateFileCodeMapped } from "../../../../packages/core/src/codegen-exports";
import { highlightPython } from "../pythonHighlight";
import { changedLocals } from "../../../../packages/core/src/live";
import type { FileNode, ProjectIR, TreeNode } from "../../../../packages/core/src/ir";

interface DebugLocal { value: string; type: string; }
interface DebugStep {
  step: number;
  filePath: string;
  fileId?: string;
  line: number;
  func: string;
  nodeId?: string;
  locals: Record<string, DebugLocal>;
  stdoutLength: number;
}
interface DebugResult {
  ok: boolean;
  steps: DebugStep[];
  stdout: string;
  stderr: string;
  truncated: boolean;
  error: { code: string; errorType: string; title: { en: string; fa: string }; detail: { en: string; fa: string }; hint: { en: string; fa: string }; frames: Array<{ path: string; line: number; nodeId?: string }> } | null;
  durationMs: number;
  filePath?: string;
}

function findFile(project: ProjectIR, fileId: string | undefined, filePath: string | undefined): FileNode | null {
  const walk = (nodes: TreeNode[], prefix: string): FileNode | null => {
    for (const n of nodes) {
      if (n.kind === "file") {
        const p = prefix ? `${prefix}/${n.name}.py` : `${n.name}.py`;
        if ((fileId && n.id === fileId) || (filePath && p === filePath)) return n;
        const p2 = p;
        if (fileId && n.id === fileId) return n;
        void p2;
      } else {
        const found = walk(n.children, prefix ? `${prefix}/${n.name}` : n.name);
        if (found) return found;
      }
    }
    return null;
  };
  // Prefer exact filePath match first (steps can be in imported modules)
  if (filePath) {
    const byPath = (nodes: TreeNode[], prefix: string): FileNode | null => {
      for (const n of nodes) {
        if (n.kind === "file") {
          const p = prefix ? `${prefix}/${n.name}.py` : `${n.name}.py`;
          if (p === filePath) return n;
        } else {
          const f = byPath(n.children, prefix ? `${prefix}/${n.name}` : n.name);
          if (f) return f;
        }
      }
      return null;
    };
    const f = byPath(project.tree, "");
    if (f) return f;
  }
  return walk(project.tree, "");
}

function filePathOf(project: ProjectIR, fileId: string): string | null {
  const walk = (nodes: TreeNode[], prefix: string): string | null => {
    for (const n of nodes) {
      if (n.kind === "file" && n.id === fileId) return prefix ? `${prefix}/${n.name}.py` : `${n.name}.py`;
      if (n.kind !== "file") {
        const p = walk(n.children, prefix ? `${prefix}/${n.name}` : n.name);
        if (p) return p;
      }
    }
    return null;
  };
  return walk(project.tree, "");
}

export function DebugDialog({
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
  const [result, setResult] = useState<DebugResult | null>(null);
  const [running, setRunning] = useState(false);
  const [stepIndex, setStepIndex] = useState(0);
  const [breakpoints, setBreakpoints] = useState<Set<string>>(new Set());
  const [offline, setOffline] = useState(false);

  const startDebug = async () => {
    setRunning(true);
    setResult(null);
    setOffline(false);
    setStepIndex(0);
    setBreakpoints(new Set());
    try {
      const r = await fetch("/api/debug", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ project, fileId: activeFile?.id }),
      });
      if (!r.ok) throw new Error("bad status");
      const data = (await r.json()) as DebugResult;
      setResult(data);
      setStepIndex(0);
    } catch {
      setOffline(true);
    } finally {
      setRunning(false);
    }
  };

  useEffect(() => {
    void startDebug();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const steps = result?.steps ?? [];
  const safeIndex = Math.min(stepIndex, Math.max(0, steps.length - 1));
  const current = steps[safeIndex];
  const currentFilePath = current?.filePath ?? (activeFile ? filePathOf(project, activeFile.id) : null) ?? undefined;
  const currentFile = current ? findFile(project, current.fileId, current.filePath) : activeFile;
  const mapped = useMemo(() => (currentFile ? generateFileCodeMapped(currentFile) : { code: "", lines: [] }), [currentFile]);
  const tokenLines = useMemo(() => highlightPython(mapped.code), [mapped.code]);

  const keyOf = (s: DebugStep) => `${s.filePath}:${s.line}`;
  const toggleBreakpoint = (line: number) => {
    if (!currentFilePath) return;
    const key = `${currentFilePath}:${line}`;
    setBreakpoints((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key); else next.add(key);
      return next;
    });
  };
  const jumpBreakpoint = () => {
    for (let i = safeIndex + 1; i < steps.length; i++) {
      if (breakpoints.has(keyOf(steps[i]))) { setStepIndex(i); return; }
    }
  };
  const hasNextBreakpoint = breakpoints.size > 0 && steps.some((s, i) => i > safeIndex && breakpoints.has(keyOf(s)));
  const stdoutCutoff = result && current
    ? (safeIndex >= steps.length - 1 ? result.stdout.length : (steps[safeIndex + 1]?.stdoutLength ?? current.stdoutLength))
    : (result ? result.stdout.length : 0);
  const shownStdout = result ? result.stdout.slice(0, stdoutCutoff) : "";
  const locals = current ? Object.entries(current.locals).sort(([a], [b]) => a.localeCompare(b)) : [];
  const prevStep = safeIndex > 0 ? steps[safeIndex - 1] : null;
  const changed = new Set(changedLocals(prevStep?.locals, current?.locals));

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div ref={dialogRef} className="modal clay debug-dialog" role="dialog" aria-modal="true" aria-labelledby="debug-title" data-testid="debug-dialog">
        <div className="modal-head">
          <div>
            <h2 id="debug-title">🐞 {t.debugger.title}</h2>
            <p className="muted">{t.debugger.subtitle}</p>
          </div>
          <button className="icon-btn" aria-label={t.debugger.close} onClick={onClose} data-testid="debug-close">✕</button>
        </div>

        {running && (
          <div className="import-loading" role="status" data-testid="debug-loading">
            <span className="spinner" aria-hidden="true" />
            <p>{t.debugger.running}</p>
          </div>
        )}

        {offline && !running && (
          <div className="import-error" role="alert" data-testid="debug-offline">
            <p>{t.debugger.offline}</p>
          </div>
        )}

        {result && !running && (
          <>
            <div className="debug-toolbar">
              <div className="row-gap">
                <button type="button" className="btn ghost small" onClick={() => setStepIndex(0)} disabled={safeIndex === 0} data-testid="debug-first" aria-label={t.debugger.first}>⏮</button>
                <button type="button" className="btn ghost small" onClick={() => setStepIndex(Math.max(0, safeIndex - 1))} disabled={safeIndex === 0} data-testid="debug-back">◀ {t.debugger.back}</button>
                <button type="button" className="btn primary small" onClick={() => setStepIndex(Math.min(steps.length - 1, safeIndex + 1))} disabled={steps.length === 0 || safeIndex >= steps.length - 1} data-testid="debug-next">{t.debugger.next} ▶</button>
                <button type="button" className="btn ghost small" onClick={() => setStepIndex(Math.max(0, steps.length - 1))} disabled={steps.length === 0 || safeIndex >= steps.length - 1} data-testid="debug-last" aria-label={t.debugger.last}>⏭</button>
                <button type="button" className="btn soft small" onClick={jumpBreakpoint} disabled={!hasNextBreakpoint} data-testid="debug-next-breakpoint">⏩ {t.debugger.nextBreakpoint}</button>
              </div>
              <div className="row-gap">
                <span
                  className="meta-pill"
                  data-testid="debug-step"
                  data-step={steps.length > 0 ? safeIndex + 1 : 0}
                  data-total={steps.length}
                >
                  {steps.length > 0 ? t.debugger.stepOf.replace("{n}", String(safeIndex + 1)).replace("{total}", String(steps.length)) : "0 / 0"}
                </span>
                <button type="button" className="btn ghost small" onClick={startDebug} data-testid="debug-run-again">↻ {t.debugger.runAgain}</button>
              </div>
            </div>

            {steps.length > 0 && (
              <label className="debug-timeline-wrap">
                <span className="muted small">⏳ {t.debugger.timeline}</span>
                <input
                  type="range"
                  className="debug-timeline"
                  data-testid="debug-timeline"
                  min={0}
                  max={Math.max(0, steps.length - 1)}
                  value={safeIndex}
                  onChange={(e) => setStepIndex(Number(e.target.value))}
                  aria-label={t.debugger.timeline}
                  aria-valuetext={t.debugger.stepOf.replace("{n}", String(safeIndex + 1)).replace("{total}", String(steps.length))}
                  title={t.debugger.timelineHint}
                />
                <span className="muted small debug-timeline-hint">{t.debugger.timelineHint}</span>
              </label>
            )}

            {steps.length === 0 && !result.error && (
              <p className="muted debug-empty" data-testid="debug-empty">{t.debugger.empty}</p>
            )}

            {result.truncated && (
              <p className="import-partial-error" data-testid="debug-truncated">
                ⚠ {t.debugger.truncated.replace("{n}", String(steps.length))}
              </p>
            )}

            {current && (
              <div className="debug-step-info">
                <span className="meta-pill" dir="ltr" data-testid="debug-location">
                  📍 {t.debugger.fileLine.replace("{file}", current.filePath).replace("{line}", String(current.line))} · {current.func}()
                </span>
                {current.nodeId && onFocusBlock && (
                  <button type="button" className="btn ghost small" data-testid="debug-show-block" onClick={() => onFocusBlock(current.nodeId!)}>
                    🧩 {t.debugger.showBlock}
                  </button>
                )}
              </div>
            )}

            <div className="debug-grid">
              <div className="debug-code-wrap">
                <div className="debug-code" dir="ltr" data-testid="debug-code">
                  {mapped.lines.length === 0 ? (
                    <p className="muted small debug-empty-code">(empty file)</p>
                  ) : (
                    mapped.lines.map((line, i) => {
                      const lineNo = i + 1;
                      const active = !!current && current.line === lineNo && current.filePath === currentFilePath;
                      const bp = !!currentFilePath && breakpoints.has(`${currentFilePath}:${lineNo}`);
                      const tokens = tokenLines[i] ?? [{ t: "ident", v: line.text }];
                      return (
                        <div
                          key={i}
                          className={`dbg-line ${active ? "active" : ""} ${bp ? "breakpoint" : ""}`}
                          data-testid="debug-code-line"
                          data-line={lineNo}
                          role="button"
                          tabIndex={0}
                          aria-label={t.a11y.toggleBreakpoint.replace("{line}", String(lineNo))}
                          aria-pressed={bp}
                          onClick={() => toggleBreakpoint(lineNo)}
                          onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); toggleBreakpoint(lineNo); } }}
                          title={t.debugger.breakpointHint}
                        >
                          <span className="dbg-bp" aria-hidden="true">{bp ? "●" : ""}</span>
                          <span className="dbg-no" aria-hidden="true">{lineNo}</span>
                          <span className="dbg-text">
                            {tokens.map((tok, k) => tok.t === "space" || tok.t === "ident" ? <span key={k}>{tok.v}</span> : tok.t === "str" ? <span key={k} className="tok-str">{tok.v}</span> : <span key={k} className={`tok-${tok.t}`}>{tok.v}</span>)}
                          </span>
                        </div>
                      );
                    })
                  )}
                </div>
                <p className="muted small debug-bp-hint">● {t.debugger.breakpointHint}</p>
              </div>

              <div className="debug-side">
                <section className="debug-vars" aria-label={t.debugger.variables}>
                  <h3>{t.debugger.variables}</h3>
                  {locals.length === 0 ? (
                    <p className="muted small" data-testid="debug-no-vars">{t.debugger.noVariables}</p>
                  ) : (
                    <table className="vars-table" data-testid="debug-vars">
                      <tbody>
                        {locals.map(([name, info]) => (
                          <tr key={name} data-testid="debug-var" data-changed={changed.has(name) ? "true" : "false"} className={changed.has(name) ? "changed" : ""}>
                            <td className="var-name" dir="ltr">{name}</td>
                            <td className="var-value" dir="ltr">{info.value}</td>
                            <td className="var-type">
                              {info.type}
                              {changed.has(name) && <span className="meta-pill warn" data-testid="debug-var-changed">{t.debugger.changed}</span>}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </section>
                <section className="debug-output-wrap" aria-label={t.debugger.output}>
                  <h3>{t.debugger.output}</h3>
                  <pre className="debug-output" dir="ltr" data-testid="debug-output">{shownStdout || " "}</pre>
                </section>
              </div>
            </div>

            {result.error && (
              <div className="friendly-error" role="alert" data-testid="debug-error" data-code={result.error.code}>
                <div className="friendly-error-head">
                  <span className="friendly-icon" aria-hidden="true">🩹</span>
                  <div>
                    <h3>{result.error.title[contentLang(lang)]}</h3>
                    <p>{result.error.detail[contentLang(lang)]}</p>
                  </div>
                </div>
                <div className="friendly-hint"><strong>{t.problems.details}:</strong> {result.error.hint[contentLang(lang)]}</div>
                {result.error.frames.length > 0 && (
                  <div className="friendly-frames">
                    <span className="muted small">{t.runner.where}:</span>
                    {result.error.frames.map((f, i) => (
                      <button
                        key={i}
                        type="button"
                        className="frame-btn"
                        data-testid="debug-error-frame"
                        data-node={f.nodeId ?? ""}
                        onClick={() => { if (f.nodeId) onFocusBlock?.(f.nodeId); }}
                      >
                        📍 {f.path}:{f.line}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </>
        )}

        <div className="modal-actions">
          <button type="button" className="btn ghost" onClick={onClose}>{t.debugger.close}</button>
        </div>
      </div>
    </div>
  );
}

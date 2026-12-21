import React, { useMemo, useRef, useState } from "react";
import { useModalA11y } from "../a11y";
import type { Language } from "../i18n";
import { addSampleTestFile, collectTests } from "../../../../packages/core/src/testing";
import type { ProjectIR } from "../../../../packages/core/src/ir";

interface TestResultRow {
  name: string;
  module: string;
  filePath: string;
  fileId: string;
  nodeId: string;
  status: "passed" | "failed";
  errorType?: string;
  message?: string;
  frames?: Array<{ path: string; line: number; nodeId?: string }>;
}

interface RunTestsResult {
  ok: boolean;
  passed: number;
  failed: number;
  total: number;
  results: TestResultRow[];
  stdout: string;
  stderr: string;
  durationMs: number;
  error?: string;
}

export function TestsDialog({
  t,
  lang,
  project,
  onChange,
  onClose,
  onFocusBlock,
}: {
  t: any;
  lang: Language;
  project: ProjectIR;
  onChange: (next: ProjectIR) => void;
  onClose: () => void;
  onFocusBlock?: (nodeId: string) => void;
}) {
  const dialogRef = useRef<HTMLDivElement>(null);
  useModalA11y(dialogRef, onClose);
  const inventory = useMemo(() => collectTests(project), [project]);
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<RunTestsResult | null>(null);
  const [offline, setOffline] = useState(false);

  const addSample = () => {
    onChange(addSampleTestFile(project));
    setResult(null);
    setOffline(false);
  };

  const runTests = async () => {
    if (inventory.tests.length === 0) return;
    setRunning(true);
    setResult(null);
    setOffline(false);
    try {
      const r = await fetch("/api/tests/run", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ project }),
      });
      if (!r.ok) throw new Error("bad status");
      const data = (await r.json()) as RunTestsResult;
      setResult(data);
    } catch {
      setOffline(true);
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div ref={dialogRef} className="modal clay tests-dialog" role="dialog" aria-modal="true" aria-labelledby="tests-title" data-testid="tests-dialog">
        <div className="modal-head">
          <div>
            <h2 id="tests-title">✅ {t.testingPanel.title}</h2>
            <p className="muted">{t.testingPanel.subtitle}</p>
          </div>
          <button className="icon-btn" aria-label={t.testingPanel.close} onClick={onClose} data-testid="tests-close">✕</button>
        </div>

        <div className="testing-note" role="note">
          <span aria-hidden="true">🧪</span>
          <p>{t.testingPanel.pytestNote}</p>
        </div>

        <section className="tests-found">
          <div className="env-head">
            <div>
              <h3>{t.testingPanel.found}</h3>
              <p className="muted small" data-testid="tests-inventory">
                {inventory.tests.length} {inventory.tests.length === 1 ? "test" : "tests"} · {inventory.assertCount} assert{inventory.assertCount === 1 ? "" : "s"}
              </p>
            </div>
            <div className="row-gap">
              <button type="button" className="btn ghost small" onClick={addSample} data-testid="tests-add-sample">
                ＋ {t.testingPanel.addSample}
              </button>
              <button
                type="button"
                className="btn primary small"
                onClick={runTests}
                disabled={running || inventory.tests.length === 0}
                data-testid="tests-run"
              >
                {running ? `⏳ ${t.testingPanel.running}` : `▶ ${t.testingPanel.run}`}
              </button>
            </div>
          </div>

          {inventory.tests.length === 0 ? (
            <div className="tests-empty" data-testid="tests-empty">
              <span className="empty-emoji" aria-hidden="true">🧪</span>
              <p><strong>{t.testingPanel.noTests}</strong></p>
              <p className="muted small">{t.testingPanel.noTestsHint}</p>
            </div>
          ) : (
            <ul className="tests-list" data-testid="tests-list">
              {inventory.tests.map((test) => (
                <li key={test.id} className="tests-item">
                  <span className="tests-item-icon" aria-hidden="true">🧪</span>
                  <div>
                    <strong dir="ltr">{test.name}()</strong>
                    <p className="muted small" dir="ltr">{test.filePath} · {test.asserts} assert{test.asserts === 1 ? "" : "s"}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        {offline && !running && (
          <div className="import-error" role="alert" data-testid="tests-offline">
            <p>{t.testingPanel.offline}</p>
          </div>
        )}

        {result && !running && (
          <section className="tests-results" data-testid="tests-results">
            <div className={`tests-summary ${result.ok ? "ok" : "bad"}`} data-testid="tests-summary">
              <strong>{result.ok ? `🎉 ${t.testingPanel.allPassed}` : `🛠️ ${t.testingPanel.someFailed}`}</strong>
              <span>{t.testingPanel.resultSummary.replace("{passed}", String(result.passed)).replace("{failed}", String(result.failed))}</span>
            </div>
            <ul className="tests-result-list">
              {result.results.map((r) => (
                <li key={`${r.module}::${r.name}`} className={`test-result ${r.status}`} data-testid={`test-result-${r.name}`} data-status={r.status}>
                  <span className="test-mark" aria-hidden="true">{r.status === "passed" ? "✓" : "✕"}</span>
                  <div className="test-result-body">
                    <strong dir="ltr">{r.name}()</strong>
                    <span className="muted small" dir="ltr"> · {r.filePath}</span>
                    {r.status === "failed" && (
                      <p className="test-fail-msg" dir="auto">{r.errorType ?? "Error"}: {r.message}</p>
                    )}
                    {r.status === "failed" && r.frames && r.frames.length > 0 && (
                      <div className="friendly-frames">
                        {r.frames.map((f, i) => (
                          <button
                            key={i}
                            type="button"
                            className="frame-btn"
                            data-testid="test-frame"
                            data-node={f.nodeId ?? ""}
                            onClick={() => { if (f.nodeId) onFocusBlock?.(f.nodeId); }}
                          >
                            📍 {f.path}:{f.line}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </li>
              ))}
            </ul>
            {result.error && !result.results.length && (
              <p className="pkg-error">{result.error}</p>
            )}
          </section>
        )}

        <div className="modal-actions">
          <button type="button" className="btn ghost" onClick={onClose}>{t.testingPanel.close}</button>
        </div>
      </div>
    </div>
  );
}

import React, { useEffect, useRef, useState } from "react";
import { useModalA11y } from "../a11y";
import type { Language } from "../i18n";

interface ReplVariable { type: string; value: string }
interface ReplResponse {
  ok: boolean;
  stdout?: string;
  stderr?: string;
  result?: string | null;
  error?: { type: string; message: string; line: number | null } | null;
  variables?: Record<string, ReplVariable>;
  sessionId?: string;
  errorCode?: string;
}
interface Entry {
  id: number;
  code: string;
  ok: boolean;
  stdout: string;
  result: string | null;
  error: string | null;
}

export function ReplDialog({
  t,
  lang,
  onClose,
}: {
  t: any;
  lang: Language;
  onClose: () => void;
}) {
  const dialogRef = useRef<HTMLDivElement>(null);
  useModalA11y(dialogRef, onClose);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const sessionRef = useRef<string | null>(null);
  const [starting, setStarting] = useState(true);
  const [offline, setOffline] = useState(false);
  const [code, setCode] = useState("");
  const [entries, setEntries] = useState<Entry[]>([]);
  const [variables, setVariables] = useState<Record<string, ReplVariable>>({});
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const nextId = useRef(1);
  const inputRef = useRef<HTMLInputElement>(null);

  const startSession = async (fresh = false) => {
    setStarting(true);
    setOffline(false);
    try {
      if (fresh && sessionRef.current) {
        await fetch("/api/repl", {
          method: "POST", headers: { "content-type": "application/json" },
          body: JSON.stringify({ action: "close", sessionId: sessionRef.current }),
        }).catch(() => {});
      }
      const r = await fetch("/api/repl", {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "start" }),
      });
      if (!r.ok) throw new Error("bad status " + r.status);
      const data = (await r.json()) as ReplResponse;
      if (!data.ok || !data.sessionId) throw new Error("no session");
      sessionRef.current = data.sessionId;
      setSessionId(data.sessionId);
      if (fresh) {
        setEntries([]);
        setVariables({});
        setNotice(t.repl.restarted);
      } else {
        setNotice(t.repl.started);
      }
      window.setTimeout(() => inputRef.current?.focus(), 60);
    } catch {
      sessionRef.current = null;
      setSessionId(null);
      setOffline(true);
    } finally {
      setStarting(false);
    }
  };

  useEffect(() => {
    void startSession(false);
    return () => {
      const id = sessionRef.current;
      if (id) {
        fetch("/api/repl", {
          method: "POST", headers: { "content-type": "application/json" },
          body: JSON.stringify({ action: "close", sessionId: id }),
        }).catch(() => {});
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const evaluate = async (override?: string) => {
    const source = (override ?? code).trim();
    if (!source || busy || !sessionRef.current) return;
    setBusy(true);
    if (override === undefined) setCode("");
    try {
      const r = await fetch("/api/repl", {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "eval", sessionId: sessionRef.current, code: source }),
      });
      if (!r.ok) throw new Error("bad status " + r.status);
      const data = (await r.json()) as ReplResponse;
      if (typeof data.sessionId === "string") {
        sessionRef.current = data.sessionId;
        setSessionId(data.sessionId);
      }
      if (data.error && (data.error as any).type === "ReplClosed") {
        setOffline(true);
        return;
      }
      const out = data.stdout || "";
      const result = data.result ?? null;
      const errText = data.ok || !data.error ? null : `${data.error.type}: ${data.error.message}${data.error.line ? ` (line ${data.error.line})` : ""}`;
      setEntries((prev) => [
        ...prev,
        {
          id: nextId.current++,
          code: source,
          ok: !!data.ok,
          stdout: out + (data.stderr || ""),
          result,
          error: errText,
        },
      ]);
      if (data.variables) setVariables(data.variables);
      setNotice("");
    } catch {
      setOffline(true);
    } finally {
      setBusy(false);
      window.setTimeout(() => inputRef.current?.focus(), 30);
    }
  };

  const quick = [
    { key: "quick1", code: "x = 5" },
    { key: "quick2", code: 'print("Hello, Pythonia!")' },
    { key: "quick3", code: "for i in range(3):\n    print(i)" },
    { key: "quick4", code: "[n * n for n in range(5)]" },
  ] as const;

  const vars = Object.entries(variables).sort(([a], [b]) => a.localeCompare(b));

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div ref={dialogRef} className="modal clay repl-dialog" role="dialog" aria-modal="true" aria-labelledby="repl-title" data-testid="repl-dialog" data-session={sessionId ?? ""}>
        <div className="modal-head">
          <div>
            <h2 id="repl-title">🧪 {t.repl.title}</h2>
            <p className="muted">{t.repl.subtitle}</p>
          </div>
          <button className="icon-btn" aria-label={t.repl.close} onClick={onClose} data-testid="repl-close">✕</button>
        </div>

        {starting && <p className="muted small" role="status" data-testid="repl-starting">…</p>}
        {offline && (
          <div className="import-error" role="alert" data-testid="repl-offline">
            <p>{t.repl.offline}</p>
            <button type="button" className="btn soft small" onClick={() => { void startSession(true); }}>{t.repl.restart}</button>
          </div>
        )}

        {!offline && (
          <>
            <div className="repl-quick-row">
              <span className="muted small">{t.repl.quickTitle}:</span>
              {quick.map((q) => (
                <button
                  key={q.key}
                  type="button"
                  className="filter-chip"
                  data-testid={`repl-${q.key}`}
                  disabled={busy || starting || !sessionId}
                  onClick={() => { void evaluate(q.code); }}
                >
                  {t.repl[q.key]}
                </button>
              ))}
            </div>

            <div className="repl-body">
              <div className="repl-transcript clay" data-testid="repl-transcript" aria-live="polite">
                {entries.length === 0 ? (
                  <p className="muted small" data-testid="repl-empty">{notice || t.repl.empty}</p>
                ) : (
                  entries.map((e) => (
                    <div key={e.id} className={`repl-entry ${e.ok ? "ok" : "bad"}`} data-testid="repl-entry">
                      <div className="repl-line" dir="ltr">
                        <span className="repl-prompt">{t.repl.prompt}</span>
                        <pre className="repl-code">{e.code}</pre>
                      </div>
                      {e.stdout.trim() !== "" && <pre className="repl-stdout" dir="ltr" data-testid="repl-stdout">{e.stdout}</pre>}
                      {e.result !== null && e.result !== undefined && (
                        <pre className="repl-result" dir="ltr" data-testid="repl-result">{e.result}</pre>
                      )}
                      {e.error && <pre className="repl-error" dir="ltr" data-testid="repl-error">{e.error}</pre>}
                    </div>
                  ))
                )}
              </div>

              <aside className="repl-side">
                <h3>{t.repl.variables}</h3>
                {vars.length === 0 ? (
                  <p className="muted small">{t.liveTools.noVars}</p>
                ) : (
                  <ul className="repl-vars" data-testid="repl-vars">
                    {vars.map(([name, info]) => (
                      <li key={name} data-testid="repl-var">
                        <span className="live-var-name" dir="ltr">{name}</span>
                        <span className="live-var-value" dir="ltr">{info.value}</span>
                        <span className="live-var-type">{info.type}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </aside>
            </div>

            <form
              className="repl-input-row"
              onSubmit={(e) => { e.preventDefault(); void evaluate(); }}
            >
              <span className="repl-prompt" aria-hidden="true">{t.repl.prompt}</span>
              <input
                ref={inputRef}
                className="text-input repl-input"
                data-testid="repl-input"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder={t.repl.placeholder}
                disabled={starting || busy || !sessionId}
                aria-label={t.repl.placeholder}
                dir="ltr"
                autoComplete="off"
                spellCheck={false}
              />
              <button type="submit" className="btn primary small" data-testid="repl-run" disabled={starting || busy || !code.trim() || !sessionId}>
                ▶ {t.repl.run}
              </button>
              <button type="button" className="btn ghost small" data-testid="repl-clear" onClick={() => { setEntries([]); setNotice(""); }} disabled={entries.length === 0}>
                {t.repl.clear}
              </button>
              <button type="button" className="btn soft small" data-testid="repl-restart" onClick={() => { void startSession(true); }} disabled={starting}>
                ↻ {t.repl.restart}
              </button>
            </form>
          </>
        )}

        <div className="modal-actions">
          <button type="button" className="btn ghost" onClick={onClose}>{t.repl.close}</button>
        </div>
      </div>
    </div>
  );
}

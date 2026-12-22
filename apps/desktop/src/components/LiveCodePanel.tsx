import React, { useMemo } from "react";
import { generateFileCodeMapped } from "../../../../packages/core/src/codegen-exports";
import type { StatementCodeCache } from "../../../../packages/core/src/codegen";
import { highlightPython } from "../pythonHighlight";
import type { FileNode } from "../../../../packages/core/src/ir";

export function LiveCodePanel({
  t,
  file,
  activeBlockIds,
  onHoverOwner,
  onLeaveCode,
  onFocusOwner,
  exportButton,
  cache,
}: {
  t: any;
  file: FileNode;
  cache?: StatementCodeCache;
  activeBlockIds: string[];
  onHoverOwner: (owner: string | null) => void;
  onLeaveCode: () => void;
  onFocusOwner: (owner: string) => void;
  exportButton?: React.ReactNode;
}) {
  const mapped = useMemo(() => generateFileCodeMapped(file, cache), [file, cache]);
  const tokenLines = useMemo(() => highlightPython(mapped.code), [mapped.code]);

  return (
    <section className="panel clay live-code-panel" aria-labelledby="live-title" data-testid="live-code-panel" data-cache-reused={mapped.cacheStats?.statementsReused ?? 0}>
      <div className="panel-head">
        <div>
          <h2 id="live-title">{t.live.title}</h2>
          <p className="muted small">
            {t.live.subtitle} · <code dir="ltr">{file.name}.py</code>
          </p>
        </div>
        <span className="live-badge"><span className="live-dot" /> {t.live.badge}</span>
      </div>

      {mapped.lines.length === 0 ? (
        <div className="live-empty" data-testid="live-code-empty">
          <span className="empty-emoji" aria-hidden="true">🪄</span>
          <p className="muted">{t.live.empty}</p>
        </div>
      ) : (
        <div className="live-code-scroll" role="region" aria-label={t.live.title} onMouseLeave={onLeaveCode}>
          <pre className="live-code" dir="ltr">
            {mapped.lines.map((line, i) => {
              const owner = line.nodeIds[0];
              const isActive = !!owner && activeBlockIds.includes(owner);
              const tokens = tokenLines[i] ?? [{ t: "ident", v: line.text }];
              return (
                <div
                  key={i}
                  className={`code-line ${isActive ? "active" : ""} ${owner ? "mapped" : ""}`}
                  data-testid="code-line"
                  data-line={i + 1}
                  data-owner={owner ?? ""}
                  onMouseEnter={() => onHoverOwner(owner ?? null)}
                  onFocus={() => onHoverOwner(owner ?? null)}
                  onBlur={onLeaveCode}
                  onClick={() => { if (owner) onFocusOwner(owner); }}
                  onKeyDown={(e) => { if (owner && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); onFocusOwner(owner); } }}
                  tabIndex={owner ? 0 : -1}
                  aria-label={owner ? t.live.lineLabel.replace("{n}", String(i + 1)) : undefined}
                >
                  <span className="code-line-no" aria-hidden="true">{i + 1}</span>
                  <span className="code-line-text">
                    {tokens.map((tok, k) => (
                      tok.t === "space" || tok.t === "ident" ? (
                        <span key={k}>{tok.v}</span>
                      ) : tok.t === "str" ? (
                        <span key={k} className="tok-str">{tok.v}</span>
                      ) : (
                        <span key={k} className={`tok-${tok.t}`}>{tok.v}</span>
                      )
                    ))}
                    {line.text.length === 0 ? " " : ""}
                  </span>
                </div>
              );
            })}
          </pre>
        </div>
      )}

      <div className="live-foot">
        <p className="muted small">{t.live.hint}</p>
        {exportButton}
      </div>
    </section>
  );
}

import React, { useMemo, useRef, useState } from "react";
import { useModalA11y } from "../a11y";
import type { Language } from "../i18n";
import {
  addSnapshot,
  createSnapshot,
  deleteSnapshot,
  diffProjects,
  snapshotsForProject,
  type ProjectSnapshot,
} from "../../../../packages/core/src/collab";
import type { ProjectIR } from "../../../../packages/core/src/ir";
import { recordQuestEvent } from "../progress";

const MAX_DIFF_LINES = 240;

function fmtWhen(iso: string, lang: Language): string {
  try {
    const d = new Date(iso);
    return new Intl.DateTimeFormat(lang === "fa" ? "fa-IR" : lang === "es" ? "es-ES" : "en-US", {
      month: "short", day: "numeric", hour: "2-digit", minute: "2-digit",
    }).format(d);
  } catch {
    return iso.slice(0, 16);
  }
}

export function HistoryDialog({
  t,
  lang,
  project,
  snapshots,
  onSnapshotsChange,
  onRestore,
  onClose,
}: {
  t: any;
  lang: Language;
  project: ProjectIR;
  snapshots: ProjectSnapshot[];
  onSnapshotsChange: (next: ProjectSnapshot[]) => void;
  onRestore: (restored: ProjectIR) => void;
  onClose: () => void;
}) {
  const dialogRef = useRef<HTMLDivElement>(null);
  useModalA11y(dialogRef, onClose);
  const [label, setLabel] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [notice, setNotice] = useState("");

  const list = useMemo(() => snapshotsForProject(snapshots, project.id), [snapshots, project.id]);
  const selected = list.find((s) => s.id === selectedId) ?? null;
  const diff = useMemo(() => (selected ? diffProjects(selected.project, project) : null), [selected, project]);

  const save = () => {
    const snap = createSnapshot(project, label);
    onSnapshotsChange(addSnapshot(snapshots, snap));
    setLabel("");
    setSelectedId(snap.id);
    setNotice(t.history.saved);
    recordQuestEvent("save-version");
    window.setTimeout(() => setNotice(""), 2200);
  };

  const remove = (id: string) => {
    onSnapshotsChange(deleteSnapshot(snapshots, id));
    if (selectedId === id) setSelectedId(null);
  };

  const restore = (snap: ProjectSnapshot) => {
    const restored: ProjectIR = {
      ...JSON.parse(JSON.stringify(snap.project)),
      id: project.id,
      name: project.name,
      updatedAt: new Date().toISOString(),
    };
    onRestore(restored);
  };

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div ref={dialogRef} className="modal clay history-dialog" role="dialog" aria-modal="true" aria-labelledby="history-title" data-testid="history-dialog">
        <div className="modal-head">
          <div>
            <h2 id="history-title">🕰️ {t.history.title}</h2>
            <p className="muted">{t.history.subtitle}</p>
          </div>
          <button className="icon-btn" aria-label={t.history.close} onClick={onClose} data-testid="history-close">✕</button>
        </div>

        <form className="history-save-row" onSubmit={(e) => { e.preventDefault(); save(); }}>
          <label className="field-label" htmlFor="history-label">{t.history.labelLabel}</label>
          <input
            id="history-label"
            className="text-input"
            data-testid="history-label"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder={t.history.labelPlaceholder}
            maxLength={80}
            dir="auto"
          />
          <button type="submit" className="btn primary small" data-testid="history-save">💾 {t.history.save}</button>
        </form>
        {notice && <p className="muted small" role="status" data-testid="history-notice">✓ {notice}</p>}

        <div className="history-grid">
          <div className="history-list-wrap">
            {list.length === 0 ? (
              <p className="muted comment-empty" data-testid="history-empty">{t.history.empty}</p>
            ) : (
              <ul className="history-list" data-testid="history-list">
                {list.map((snap) => (
                  <li key={snap.id} className={`history-item clay ${selectedId === snap.id ? "selected" : ""}`} data-testid="history-item" data-snapshot={snap.id}>
                    <div>
                      <strong dir="auto">{snap.label || fmtWhen(snap.createdAt, lang)}</strong>
                      <p className="muted small">{fmtWhen(snap.createdAt, lang)}</p>
                    </div>
                    <div className="row-gap history-item-actions">
                      <button type="button" className="btn ghost small" data-testid="history-compare" onClick={() => setSelectedId(snap.id)}>
                        🔍 {t.history.compare}
                      </button>
                      <button type="button" className="btn soft small" data-testid="history-restore" onClick={() => restore(snap)}>
                        ↺ {t.history.restore}
                      </button>
                      <button type="button" className="btn danger-ghost small" data-testid="history-delete" onClick={() => remove(snap.id)}>
                        🗑
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="history-diff-wrap" data-testid="history-diff">
            {!selected ? (
              <p className="muted small">{t.history.subtitle}</p>
            ) : diff && diff.changedFiles === 0 ? (
              <p className="muted" data-testid="history-no-changes">✓ {t.history.noChanges}</p>
            ) : diff ? (
              <>
                <div className="history-summary meta-pill" data-testid="history-summary">
                  {t.history.summary
                    .replace("{files}", String(diff.changedFiles))
                    .replace("{added}", String(diff.addedLines))
                    .replace("{removed}", String(diff.removedLines))
                    .replace("{before}", String(diff.blocksBefore))
                    .replace("{after}", String(diff.blocksAfter))}
                </div>
                {diff.files.map((f) => {
                  const shown = f.lines.slice(0, MAX_DIFF_LINES);
                  const cut = f.lines.length > MAX_DIFF_LINES;
                  return (
                    <div key={f.path} className="diff-file" data-testid="history-diff-file" data-path={f.path} data-status={f.status}>
                      <div className="diff-file-head">
                        <code dir="ltr">{f.path}</code>
                        <span className={`meta-pill diff-${f.status}`}>
                          {f.status === "added" ? t.history.fileAdded : f.status === "removed" ? t.history.fileRemoved : t.history.fileChanged}
                        </span>
                      </div>
                      <pre className="diff-lines" dir="ltr">
                        {shown.map((line, i) => (
                          <div key={i} className={`diff-line diff-${line.kind}`} data-testid="history-diff-line" data-kind={line.kind}>
                            <span className="diff-sign">{line.kind === "add" ? "+" : line.kind === "del" ? "-" : " "}</span>
                            <span className="diff-no">{line.oldLine ?? ""}</span>
                            <span className="diff-no">{line.newLine ?? ""}</span>
                            <span className="diff-text">{line.text || " "}</span>
                          </div>
                        ))}
                      </pre>
                      {cut && <p className="muted small">{t.history.diffTooLong.replace("{n}", String(MAX_DIFF_LINES))}</p>}
                    </div>
                  );
                })}
              </>
            ) : null}
          </div>
        </div>

        <div className="modal-actions">
          <button type="button" className="btn ghost" onClick={onClose}>{t.history.close}</button>
        </div>
      </div>
    </div>
  );
}

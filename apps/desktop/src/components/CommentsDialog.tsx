import React, { useEffect, useMemo, useRef, useState } from "react";
import { useModalA11y } from "../a11y";
import { contentLang, type Language } from "../i18n";
import {
  addBlockComment,
  commentsForProject,
  deleteBlockComment,
  toggleBlockCommentResolved,
  type BlockComment,
} from "../../../../packages/core/src/collab";
import { recordQuestEvent } from "../progress";
import { loadAuthor, saveAuthor } from "../collabStore";

function fmtTime(iso: string, lang: Language): string {
  try {
    const d = new Date(iso);
    return new Intl.DateTimeFormat(lang === "fa" ? "fa-IR" : lang === "es" ? "es-ES" : "en-US", {
      month: "short", day: "numeric", hour: "2-digit", minute: "2-digit",
    }).format(d);
  } catch {
    return iso.slice(0, 16);
  }
}

export function CommentsDialog({
  t,
  lang,
  projectId,
  selectedBlockId,
  comments,
  onCommentsChange,
  onShowBlock,
  onClose,
}: {
  t: any;
  lang: Language;
  projectId: string;
  selectedBlockId: string | null;
  comments: BlockComment[];
  onCommentsChange: (next: BlockComment[]) => void;
  onShowBlock: (blockId: string) => void;
  onClose: () => void;
}) {
  const dialogRef = useRef<HTMLDivElement>(null);
  useModalA11y(dialogRef, onClose);
  const [author, setAuthor] = useState(() => loadAuthor());
  const [text, setText] = useState("");
  const [error, setError] = useState("");

  useEffect(() => { setAuthor(loadAuthor()); }, []);

  const list = useMemo(() => commentsForProject(comments, projectId), [comments, projectId]);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (!selectedBlockId) {
      setError(t.comments.noSelected);
      return;
    }
    const res = addBlockComment(comments, { projectId, blockId: selectedBlockId, author, text });
    if (!res.ok) {
      setError(res.error === "empty_text" ? t.comments.placeholder : t.comments.noSelected);
      return;
    }
    saveAuthor(author);
    onCommentsChange(res.comments);
    recordQuestEvent("add-comment");
    setText("");
  };

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div ref={dialogRef} className="modal clay comments-dialog" role="dialog" aria-modal="true" aria-labelledby="comments-title" data-testid="comments-dialog">
        <div className="modal-head">
          <div>
            <h2 id="comments-title">💬 {t.comments.title}</h2>
            <p className="muted">{t.comments.subtitle}</p>
          </div>
          <button className="icon-btn" aria-label={t.comments.close} onClick={onClose} data-testid="comments-close">✕</button>
        </div>

        <div className="comment-selected" data-testid="comment-selected-block">
          {selectedBlockId ? (
            <span className="meta-pill">🧩 {t.comments.selected.replace("{id}", selectedBlockId.slice(0, 14))}</span>
          ) : (
            <span className="meta-pill warn">{t.comments.noSelected}</span>
          )}
        </div>

        <form className="comment-form" onSubmit={submit}>
          <label className="field-label" htmlFor="comment-author">{t.comments.authorLabel}</label>
          <input id="comment-author" className="text-input" data-testid="comment-author" value={author} onChange={(e) => setAuthor(e.target.value)} maxLength={60} dir="auto" />
          <label className="field-label" htmlFor="comment-input">{t.comments.placeholder}</label>
          <div className="comment-input-row">
            <input
              id="comment-input"
              className="text-input"
              data-testid="comment-input"
              value={text}
              onChange={(e) => { setText(e.target.value); setError(""); }}
              placeholder={t.comments.placeholder}
              maxLength={1000}
              dir="auto"
            />
            <button type="submit" className="btn primary small" data-testid="comment-add" disabled={!text.trim() || !selectedBlockId}>
              ＋ {t.comments.add}
            </button>
          </div>
          {error && <p className="field-error" role="alert" data-testid="comment-error">{error}</p>}
        </form>

        {list.length === 0 ? (
          <p className="muted comment-empty" data-testid="comment-empty">{t.comments.empty}</p>
        ) : (
          <ul className="comment-list" data-testid="comment-list">
            {list.map((c) => (
              <li key={c.id} className={`comment-item clay ${c.resolved ? "resolved" : ""}`} data-testid="comment-item" data-resolved={c.resolved ? "true" : "false"}>
                <div className="comment-head">
                  <strong dir="auto">{c.author}</strong>
                  <span className="meta-pill">{c.resolved ? t.comments.resolvedState : t.comments.openState}</span>
                  <span className="muted small">{fmtTime(c.createdAt, lang)}</span>
                </div>
                <p className="comment-text" dir="auto" data-testid="comment-text">{c.text}</p>
                <div className="comment-actions row-gap">
                  <button
                    type="button"
                    className="btn ghost small"
                    data-testid="comment-resolve"
                    onClick={() => onCommentsChange(toggleBlockCommentResolved(comments, c.id))}
                  >
                    {c.resolved ? "↩ " + t.comments.reopen : "✓ " + t.comments.resolve}
                  </button>
                  <button
                    type="button"
                    className="btn ghost small"
                    data-testid="comment-show-block"
                    onClick={() => { onShowBlock(c.blockId); onClose(); }}
                  >
                    🧩 {t.comments.showBlock}
                  </button>
                  <button
                    type="button"
                    className="btn danger-ghost small"
                    data-testid="comment-delete"
                    onClick={() => onCommentsChange(deleteBlockComment(comments, c.id))}
                  >
                    🗑 {t.comments.delete}
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}

        <div className="modal-actions">
          <button type="button" className="btn ghost" onClick={onClose}>{t.comments.close}</button>
        </div>
      </div>
    </div>
  );
}

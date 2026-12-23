import React, { useEffect, useRef, useState } from "react";
import { useModalA11y } from "../a11y";
import { copyText } from "../download";
import type { Language } from "../i18n";
import {
  buildShareLink,
  decodeShareBundle,
  encodeShareBundle,
  extractShareToken,
  type ShareBundle,
} from "../../../../packages/core/src/collab";
import type { ProjectIR } from "../../../../packages/core/src/ir";
import { recordQuestEvent } from "../progress";
import { loadAuthor, saveAuthor } from "../collabStore";

export function ShareDialog({
  t,
  lang,
  project,
  onClose,
  onImportProject,
}: {
  t: any;
  lang: Language;
  project: ProjectIR;
  onClose: () => void;
  onImportProject: (project: ProjectIR, meta: ShareBundle) => void;
}) {
  const dialogRef = useRef<HTMLDivElement>(null);
  useModalA11y(dialogRef, onClose);
  const [title, setTitle] = useState(project.name);
  const [author, setAuthor] = useState(() => loadAuthor());
  const [note, setNote] = useState("");
  const [link, setLink] = useState("");
  const [generateError, setGenerateError] = useState("");
  const [importText, setImportText] = useState("");
  const [importError, setImportError] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => { setTitle(project.name); }, [project.name]);

  const generate = () => {
    setGenerateError("");
    setCopied(false);
    const enc = encodeShareBundle({ project, title, author, note });
    if (!enc.ok) {
      setGenerateError(t.share.errors[enc.error] ?? t.share.errors.invalid_data);
      return;
    }
    const base = `${location.origin}${location.pathname}`;
    setLink(buildShareLink(base, enc.token));
    saveAuthor(author);
    recordQuestEvent("share-project");
  };

  const copy = async () => {
    if (!link) return;
    try {
      await navigator.clipboard?.writeText(link);
    } catch { /* clipboard may be blocked in headless/offline */ }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  const importShared = () => {
    setImportError("");
    const raw = importText.trim();
    if (!raw) {
      setImportError(t.share.errors.empty);
      return;
    }
    const token = extractShareToken(raw);
    if (!token) {
      setImportError(t.share.errors.invalid_format);
      return;
    }
    const decoded = decodeShareBundle(token);
    if (!decoded.ok) {
      setImportError(t.share.errors[decoded.error] ?? t.share.errors.invalid_data);
      return;
    }
    saveAuthor(author);
    recordQuestEvent("share-project");
    onImportProject(decoded.bundle.project, decoded.bundle);
  };

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div ref={dialogRef} className="modal clay share-dialog" role="dialog" aria-modal="true" aria-labelledby="share-title" data-testid="share-dialog">
        <div className="modal-head">
          <div>
            <h2 id="share-title">🔗 {t.share.title}</h2>
            <p className="muted">{t.share.subtitle}</p>
          </div>
          <button className="icon-btn" aria-label={t.share.close} onClick={onClose} data-testid="share-close">✕</button>
        </div>

        <div className="share-grid">
          <section className="share-card" aria-labelledby="share-create-title">
            <h3 id="share-create-title">{t.share.linkTitle}</h3>
            <label className="field-label" htmlFor="share-title-input">{t.share.titleLabel}</label>
            <input id="share-title-input" className="text-input" data-testid="share-title-input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder={t.share.titlePlaceholder} maxLength={80} dir="auto" />
            <label className="field-label" htmlFor="share-author-input">{t.share.authorLabel}</label>
            <input id="share-author-input" className="text-input" data-testid="share-author-input" value={author} onChange={(e) => setAuthor(e.target.value)} placeholder={t.share.authorPlaceholder} maxLength={60} dir="auto" />
            <label className="field-label" htmlFor="share-note-input">{t.share.noteLabel}</label>
            <input id="share-note-input" className="text-input" data-testid="share-note-input" value={note} onChange={(e) => setNote(e.target.value)} placeholder={t.share.notePlaceholder} maxLength={400} dir="auto" />
            <div className="row-gap share-actions">
              <button type="button" className="btn primary small" data-testid="share-generate" onClick={generate}>✨ {t.share.generate}</button>
              <button type="button" className="btn soft small" data-testid="share-copy" onClick={() => { void copy(); }} disabled={!link}>
                {copied ? "✓ " + t.share.copied : "📋 " + t.share.copy}
              </button>
            </div>
            {generateError && <p className="field-error" role="alert" data-testid="share-error">{generateError}</p>}
            {link && <p className="muted small" role="status" data-testid="share-ready">✓ {t.share.linkReady}</p>}
            <textarea
              className="text-input share-link-box"
              data-testid="share-link"
              value={link}
              readOnly
              rows={4}
              placeholder={t.share.linkPlaceholder}
              dir="ltr"
              aria-label={t.share.linkTitle}
            />
          </section>

          <section className="share-card" aria-labelledby="share-import-title">
            <h3 id="share-import-title">{t.share.importTitle}</h3>
            <textarea
              className="text-input share-link-box"
              data-testid="share-import-input"
              value={importText}
              onChange={(e) => { setImportText(e.target.value); setImportError(""); }}
              rows={5}
              placeholder={t.share.importPlaceholder}
              dir="ltr"
              aria-label={t.share.importTitle}
            />
            {importError && <p className="field-error" role="alert" data-testid="share-import-error">{importError}</p>}
            <button type="button" className="btn primary small" data-testid="share-import-btn" onClick={importShared}>📥 {t.share.importBtn}</button>
            <div className="collab-presence clay">
              <strong>🤝 {t.collab.presenceTitle}</strong>
              <span className="meta-pill" data-testid="collab-local-peer">🟣 {t.collab.presenceLocal}</span>
              <p className="muted small">{t.collab.presenceHint}</p>
            </div>
          </section>
        </div>
        <p className="muted small share-privacy">🔒 {t.share.privacy}</p>
        <div className="modal-actions">
          <button type="button" className="btn ghost" onClick={onClose} data-testid="share-close-bottom">{t.share.close}</button>
        </div>
      </div>
    </div>
  );
}

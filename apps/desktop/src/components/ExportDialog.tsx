import React, { useMemo, useRef, useState } from "react";
import { useModalA11y } from "../a11y";
import type { Language } from "../i18n";
import { exportProjectFiles, exportProjectZip } from "../../../../packages/core/src/export";
import { toSafeFolderName } from "../../../../packages/core/src/projectName";
import { validateProject, summarizeDiagnostics } from "../../../../packages/core/src/validator";
import type { FileNode, ProjectIR } from "../../../../packages/core/src/ir";
import { triggerDownload } from "../download";
import { recordQuestEvent } from "../progress";
import { ExecutableSection } from "./ExecutableSection";

const SOURCE_ICON: Record<string, string> = { blocks: "📄", package: "📦", generated: "✨" };

export function ExportDialog({
  t,
  lang,
  project,
  activeFile,
  onClose,
}: {
  t: any;
  lang: Language;
  project: ProjectIR;
  activeFile: FileNode | null;
  onClose: () => void;
}) {
  const files = useMemo(() => exportProjectFiles(project), [project]);
  const diagSummary = useMemo(() => summarizeDiagnostics(validateProject(project)), [project]);
  const activePath = useMemo(() => {
    if (!activeFile) return files[0]?.path ?? "";
    // Match active file by body/path heuristic: prefer a .py path whose basename matches.
    const assumed = files.find((f) => f.path.endsWith(`/${activeFile.name}.py`) || f.path === `${activeFile.name}.py`);
    return assumed?.path ?? files[0]?.path ?? "";
  }, [files, activeFile]);
  const [selectedPath, setSelectedPath] = useState(activePath);
  const [copied, setCopied] = useState(false);
  const dialogRef = useRef<HTMLDivElement>(null);
  useModalA11y(dialogRef, onClose);
  const selected = files.find((f) => f.path === selectedPath) ?? files[0];
  const bytesOf = (s: string) => new TextEncoder().encode(s).length;
  const sourceLabel = (src: string) =>
    src === "blocks" ? t.export.sourceBlocks : src === "package" ? t.export.sourcePackage : t.export.sourceGenerated;

  const downloadZip = () => {
    recordQuestEvent("export-project");
    const { zip } = exportProjectZip(project);
    triggerDownload(`${toSafeFolderName(project.name)}.zip`, zip, "application/zip");
  };

  const downloadSingle = () => {
    if (!selected || !selected.path.endsWith(".py")) return;
    recordQuestEvent("export-project");
    triggerDownload(selected.path.split("/").pop()!, selected.content, "text/x-python");
  };

  const copyCode = async () => {
    if (!selected) return;
    try {
      await navigator.clipboard.writeText(selected.content);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch { /* clipboard blocked */ }
  };

  const pyFiles = files.filter((f) => f.path.endsWith(".py"));

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div ref={dialogRef} className="modal clay export-dialog" role="dialog" aria-modal="true" aria-labelledby="export-title" data-testid="export-dialog">
        <div className="modal-head">
          <div>
            <h2 id="export-title">{t.export.title}</h2>
            <p className="muted">{t.export.subtitle}</p>
          </div>
          <button className="icon-btn" aria-label={t.common.close} onClick={onClose} data-testid="export-close">✕</button>
        </div>

        {diagSummary.errors > 0 && (
          <p className="export-warning" data-testid="export-warning">
            ⚠ {t.export.errorsWarning.replace("{n}", String(diagSummary.errors))}
          </p>
        )}

        {files.length === 0 || pyFiles.length === 0 ? (
          <p className="export-empty">{t.export.noCodeFiles}</p>
        ) : (
          <div className="export-grid">
            <div className="export-files">
              <h3>{t.export.filesTitle}</h3>
              <ul data-testid="export-file-list">
                {files.map((f) => (
                  <li key={f.path}>
                    <button
                      type="button"
                      className={`export-file-row ${selected?.path === f.path ? "selected" : ""}`}
                      onClick={() => setSelectedPath(f.path)}
                      data-testid="export-file-row"
                      data-path={f.path}
                    >
                      <span aria-hidden="true">{SOURCE_ICON[f.source]}</span>
                      <span className="export-file-path" dir="ltr">{f.path}</span>
                      <span className={`source-badge ${f.source}`}>{sourceLabel(f.source)}</span>
                      <span className="export-file-size">{t.export.bytes.replace("{n}", String(bytesOf(f.content)))}</span>
                    </button>
                  </li>
                ))}
              </ul>
              <p className="muted small">{t.export.zipHint}</p>
            </div>

            <div className="export-preview">
              <div className="export-preview-head">
                <h3>{t.export.previewTitle}</h3>
                <div className="row-gap">
                  <button type="button" className="btn ghost small" onClick={copyCode} data-testid="export-copy">
                    {copied ? `✓ ${t.export.copied}` : `📋 ${t.export.copy}`}
                  </button>
                  <button type="button" className="btn soft small" onClick={downloadSingle} data-testid="export-single">
                    ⬇ {t.export.downloadFile.replace("{name}", selected?.path.split("/").pop() ?? "")}
                  </button>
                </div>
              </div>
              <pre className="export-code" dir="ltr" data-testid="export-code-preview">
                {selected?.content || t.export.emptyFile}
              </pre>
              <p className="muted small">{t.export.singleHint}</p>
            </div>
          </div>
        )}

        <ExecutableSection t={t} lang={lang} project={project} />

        <div className="modal-actions">
          <button type="button" className="btn ghost" onClick={onClose}>{t.common.close}</button>
          <button type="button" className="btn primary" onClick={downloadZip} data-testid="export-zip" disabled={pyFiles.length === 0}>
            ⬇ {t.export.downloadZip}
          </button>
        </div>
      </div>
    </div>
  );
}

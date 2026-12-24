import React, { useEffect, useMemo, useRef, useState } from "react";
import { useModalA11y } from "../a11y";
import type { Language } from "../i18n";
import { exportProjectFiles, exportProjectZip } from "../../../../packages/core/src/export";
import { toSafeFolderName } from "../../../../packages/core/src/projectName";
import { validateProject, summarizeDiagnostics } from "../../../../packages/core/src/validator";
import type { FileNode, ProjectIR } from "../../../../packages/core/src/ir";
import { copyText, saveExportFile } from "../download";
import { isAndroidApp } from "../platform";
import { recordQuestEvent } from "../progress";
import { ExecutableSection } from "./ExecutableSection";

const SOURCE_ICON: Record<string, string> = { blocks: "📄", package: "📦", generated: "✨" };

export function ExportDialog({
  t,
  lang,
  project,
  activeFile,
  onBusyChange,
  onClose,
}: {
  t: any;
  lang: Language;
  project: ProjectIR;
  activeFile: FileNode | null;
  onBusyChange?: (busy: boolean) => void;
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
  const [busy, setBusy] = useState<"zip" | "file" | null>(null);
  useEffect(() => {
    onBusyChange?.(busy !== null);
    return () => onBusyChange?.(false);
  }, [busy, onBusyChange]);
  const [saveNotice, setSaveNotice] = useState<{ kind: "ok"; text: string } | { kind: "error"; text: string } | null>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  useModalA11y(dialogRef, onClose);
  const selected = files.find((f) => f.path === selectedPath) ?? files[0];
  const bytesOf = (s: string) => new TextEncoder().encode(s).length;
  const sourceLabel = (src: string) =>
    src === "blocks" ? t.export.sourceBlocks : src === "package" ? t.export.sourcePackage : t.export.sourceGenerated;

  const downloadZip = async () => {
    if (busy) return;
    setBusy("zip");
    // One frame shows the real save state without delaying the export work.
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
    try {
      const { zip } = exportProjectZip(project);
      const filename = `${toSafeFolderName(project.name)}.zip`;
      const res = await saveExportFile(filename, zip, "application/zip");
      if (res.mode === "error") {
        setSaveNotice({ kind: "error", text: t.export.saveFailedBody });
        return;
      }
      recordQuestEvent("export-project");
      if (res.mode === "native") {
        setSaveNotice({ kind: "ok", text: t.export.savedOnDevice.replace("{path}", res.path) });
      } else {
        setSaveNotice({ kind: "ok", text: t.export.savedDownload.replace("{name}", filename) });
      }
    } finally {
      setBusy(null);
    }
  };

  const downloadSingle = async () => {
    if (!selected || !selected.path.endsWith(".py")) return;
    if (busy) return;
    setBusy("file");
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
    try {
      const filename = selected.path.split("/").pop()!;
      const res = await saveExportFile(filename, selected.content, "text/x-python");
      if (res.mode === "error") {
        setSaveNotice({ kind: "error", text: t.export.saveFailedBody });
        return;
      }
      recordQuestEvent("export-project");
      if (res.mode === "native") {
        setSaveNotice({ kind: "ok", text: t.export.savedOnDevice.replace("{path}", res.path) });
      } else {
        setSaveNotice({ kind: "ok", text: t.export.savedDownload.replace("{name}", filename) });
      }
    } finally {
      setBusy(null);
    }
  };

  const copyCode = async () => {
    if (!selected) return;
    const ok = await copyText(selected.content);
    if (ok) {
      setCopied(true);
      setSaveNotice({ kind: "ok", text: t.export.copied });
      setTimeout(() => setCopied(false), 1800);
    } else {
      setSaveNotice({ kind: "error", text: t.export.copyFailed });
    }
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
                  <button type="button" className={`btn soft small export-progress ${busy === "file" ? "busy" : ""}`} onClick={() => { void downloadSingle(); }} data-testid="export-single" data-busy={busy === "file" ? "1" : "0"}>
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

        {isAndroidApp() && (
          <p className="export-android-hint" data-testid="export-android-hint">📱 {t.export.androidSaveHint}</p>
        )}

        {saveNotice && (
          <p className={`export-save-notice ${saveNotice.kind}`} role="status" data-testid="export-save-notice" data-kind={saveNotice.kind}>
            {saveNotice.kind === "ok" ? "✓ " : "⚠ "}{saveNotice.text}
          </p>
        )}

        <ExecutableSection t={t} lang={lang} project={project} />

        <div className="modal-actions">
          <button type="button" className="btn ghost" onClick={onClose}>{t.common.close}</button>
          <button type="button" className={`btn primary export-progress ${busy === "zip" ? "busy" : ""}`} onClick={() => { void downloadZip(); }} data-testid="export-zip" data-busy={busy === "zip" ? "1" : "0"} disabled={pyFiles.length === 0}>
            ⬇ {t.export.downloadZip}
          </button>
        </div>
      </div>
    </div>
  );
}

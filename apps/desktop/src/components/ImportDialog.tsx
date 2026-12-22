import React, { useRef, useState } from "react";
import { useModalA11y } from "../a11y";
import type { Language } from "../i18n";
import { isValidProjectIR } from "../../../../packages/core/src/ir";

interface ImportErrorInfo {
  path: string;
  type: string;
  message: string;
  line: number;
  offset: number;
  text: string;
}

interface ImportReport {
  files: Array<{ path: string; error?: ImportErrorInfo; rawStatements?: number; rawExpressions?: number; comments?: number; renamedTo?: string }>;
  skipped: string[];
  errors: ImportErrorInfo[];
  rawStatements: number;
  rawExpressions: number;
  commentsPreserved: number;
  renamed: Array<{ from: string; to: string }>;
}

interface ImportResult {
  ok: boolean;
  project?: any;
  report: ImportReport;
  error?: ImportErrorInfo;
  errorCode?: string;
}

export function ImportDialog({
  t,
  lang,
  onClose,
  onImported,
}: {
  t: any;
  lang: Language;
  onClose: () => void;
  onImported: (result: ImportResult) => void;
}) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const folderInputRef = useRef<HTMLInputElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  useModalA11y(dialogRef, onClose);
  const [stage, setStage] = useState<"pick" | "loading" | "done" | "error">("pick");
  const [errorText, setErrorText] = useState("");
  const [result, setResult] = useState<ImportResult | null>(null);

  const friendlyError = (data: Partial<ImportResult>): string => {
    if (data.error) {
      return t.importer.syntaxError
        .replace("{path}", data.error.path)
        .replace("{line}", String(data.error.line))
        .replace("{message}", data.error.message);
    }
    switch (data.errorCode) {
      case "python_not_found": return t.importer.pythonMissing;
      case "no_python_files": return t.importer.noPythonFiles;
      case "no_files": return t.importer.noPythonFiles;
      case "too_large": return t.importer.tooLarge;
      default: return t.importer.generic;
    }
  };

  const handleFiles = async (fileList: FileList | null, fromFolder: boolean) => {
    if (!fileList || fileList.length === 0) return;
    setStage("loading");
    setErrorText("");
    try {
      const selected = Array.from(fileList);
      const files: Array<{ path: string; content: string }> = [];
      for (const f of selected) {
        const path = (f as any).webkitRelativePath || f.name;
        if (fromFolder && !path.endsWith(".py")) continue;
        const content = await f.text();
        files.push({ path, content });
      }
      if (files.length === 0) {
        setErrorText(t.importer.noPythonFiles);
        setStage("error");
        return;
      }
      const rootName = fromFolder ? files[0].path.split("/")[0] : files[0].path.replace(/\.py$/, "");
      const payload = {
        files,
        name: rootName || undefined,
        stripCommonRoot: fromFolder,
      };
      let response: Response;
      try {
        response = await fetch("/api/import", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(payload),
        });
      } catch {
        setErrorText(t.importer.offline);
        setStage("error");
        return;
      }
      let data: ImportResult;
      try {
        data = await response.json();
      } catch {
        setErrorText(t.importer.generic);
        setStage("error");
        return;
      }
      if (!data.ok || !data.project || !isValidProjectIR(data.project)) {
        setErrorText(friendlyError(data));
        setStage("error");
        return;
      }
      setResult(data);
      setStage("done");
    } catch {
      setErrorText(t.importer.generic);
      setStage("error");
    }
  };

  const reset = () => {
    setStage("pick");
    setErrorText("");
    setResult(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
    if (folderInputRef.current) folderInputRef.current.value = "";
  };

  const importedCount = result ? result.report.files.filter((f) => !f.error).length : 0;
  const rawCount = result ? result.report.rawStatements + result.report.rawExpressions : 0;

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div ref={dialogRef} className="modal clay import-dialog" role="dialog" aria-modal="true" aria-labelledby="import-title" data-testid="import-dialog">
        <div className="modal-head">
          <div>
            <h2 id="import-title">{t.importer.title}</h2>
            <p className="muted">{t.importer.subtitle}</p>
          </div>
          <button className="icon-btn" aria-label={t.common.close} onClick={onClose} data-testid="import-close">✕</button>
        </div>

        {stage === "pick" && (
          <>
            <div className="import-options">
              <button type="button" className="import-option clay" data-testid="import-file-button" onClick={() => fileInputRef.current?.click()}>
                <span className="import-emoji" aria-hidden="true">📄</span>
                <span>
                  <strong>{t.importer.chooseFile}</strong>
                  <span className="muted small">{t.importer.chooseFileHint}</span>
                </span>
              </button>
              <button type="button" className="import-option clay" data-testid="import-folder-button" onClick={() => folderInputRef.current?.click()}>
                <span className="import-emoji" aria-hidden="true">📁</span>
                <span>
                  <strong>{t.importer.chooseFolder}</strong>
                  <span className="muted small">{t.importer.chooseFolderHint}</span>
                </span>
              </button>
            </div>
            <p className="muted small import-privacy">🔒 {t.importer.privacy}</p>
          </>
        )}

        {stage === "loading" && (
          <div className="import-loading" role="status" data-testid="import-loading">
            <span className="spinner" aria-hidden="true" />
            <p>{t.importer.reading}</p>
          </div>
        )}

        {stage === "error" && (
          <div className="import-error" role="alert" data-testid="import-error">
            <h3>{t.importer.errorTitle}</h3>
            <p>{errorText}</p>
            <div className="modal-actions">
              <button type="button" className="btn ghost" onClick={onClose}>{t.common.close}</button>
              <button type="button" className="btn primary" onClick={reset} data-testid="import-retry">{t.importer.chooseAgain}</button>
            </div>
          </div>
        )}

        {stage === "done" && result && (
          <div className="import-report" data-testid="import-success">
            <h3>🎉 {t.importer.successTitle}</h3>
            <p className="muted">{t.importer.successBody}</p>
            <div className="report-grid">
              <div className="report-stat"><strong data-testid="report-files">{importedCount}</strong><span>{t.importer.filesImported}</span></div>
              <div className="report-stat"><strong data-testid="report-raw">{rawCount}</strong><span>{t.importer.rawPreserved}</span></div>
              <div className="report-stat"><strong data-testid="report-comments">{result.report.commentsPreserved}</strong><span>{t.importer.commentsKept}</span></div>
            </div>
            {result.report.skipped.length > 0 && (
              <p className="muted small">{t.importer.skipped}: {result.report.skipped.slice(0, 6).join(", ")}{result.report.skipped.length > 6 ? "…" : ""}</p>
            )}
            {result.report.renamed.length > 0 && (
              <p className="muted small">{t.importer.renamed}: {result.report.renamed.slice(0, 4).map((r) => `${r.from} → ${r.to}`).join(", ")}</p>
            )}
            {result.report.errors.length > 0 && (
              <div className="import-partial-error">
                <strong>{t.importer.parseErrors}:</strong>{" "}
                {result.report.errors.slice(0, 3).map((e) => `${e.path} (${e.line})`).join(", ")}
              </div>
            )}
            <div className="modal-actions">
              <button type="button" className="btn ghost" onClick={reset}>{t.importer.chooseAgain}</button>
              <button type="button" className="btn primary" data-testid="import-open-workspace" onClick={() => onImported(result)}>
                {t.importer.openWorkspace}
              </button>
            </div>
          </div>
        )}

        <input
          ref={fileInputRef}
          type="file"
          accept=".py,text/x-python"
          multiple
          className="visually-hidden"
          data-testid="import-file-input"
          onChange={(e) => handleFiles(e.target.files, false)}
        />
        <input
          ref={folderInputRef}
          type="file"
          multiple
          className="visually-hidden"
          data-testid="import-folder-input"
          onChange={(e) => handleFiles(e.target.files, true)}
          {...({ webkitdirectory: "", directory: "" } as any)}
        />
      </div>
    </div>
  );
}

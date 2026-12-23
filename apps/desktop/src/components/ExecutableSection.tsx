import React, { useEffect, useMemo, useState } from "react";
import type { Language } from "../i18n";
import {
  EXECUTABLE_TARGETS,
  artifactName,
  buildExecutablePlan,
  estimateSizeMb,
  safeAppName,
  sizeReport,
  type ExecutableOptions,
  type ExecutableTarget,
} from "../../../../packages/core/src/executable";
import { exportProjectFiles, exportProjectZip, createZip } from "../../../../packages/core/src/export";
import type { ProjectIR } from "../../../../packages/core/src/ir";
import { triggerDownload } from "../download";
import { toSafeFolderName } from "../../../../packages/core/src/projectName";
import { recordQuestEvent } from "../progress";

export function ExecutableSection({ t, lang, project }: { t: any; lang: Language; project: ProjectIR }) {
  const fa = lang === "fa";
  const files = useMemo(() => exportProjectFiles(project), [project]);
  const projectBytes = useMemo(() => new TextEncoder().encode(files.map((f) => f.content).join("")).length, [files]);
  const [appName, setAppName] = useState(project.name);
  const [version, setVersion] = useState("1.0.0");
  const [target, setTarget] = useState<ExecutableTarget>("windows");
  const [bundlePython, setBundlePython] = useState(true);
  const [icon, setIcon] = useState<{ name: string; bytes: number; mime: string; dataUrl?: string } | null>(null);
  const [toolchain, setToolchain] = useState<{ localAvailable: boolean; detail: string } | null>(null);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetch("/api/executable/status").then((r) => r.json()).then((d) => {
      if (d?.ok) setToolchain({ localAvailable: !!d.localAvailable, detail: String(d.detail || "") });
    }).catch(() => setToolchain({ localAvailable: false, detail: "" }));
  }, []);

  const options: ExecutableOptions = useMemo(() => ({
    appName: safeAppName(appName),
    version: version.trim(),
    projectName: project.name,
    projectFilesBytes: projectBytes,
    target,
    bundlePython,
    iconName: icon?.name,
    iconBytes: icon?.bytes,
    iconMime: icon?.mime,
  }), [appName, version, project.name, projectBytes, target, bundlePython, icon]);

  const result = useMemo(() => buildExecutablePlan(options, { localAvailable: !!toolchain?.localAvailable }), [options, toolchain]);
  const size = estimateSizeMb(options);
  const artifact = artifactName(options.appName || "App", options.version || "0.0.0", target);
  const fileReport = useMemo(() => sizeReport(files.map((f) => ({ path: f.path, bytes: new TextEncoder().encode(f.content).length }))), [files]);

  const onIcon = (file: File | null) => {
    if (!file) { setIcon(null); return; }
    setErr("");
    setIcon({ name: file.name, bytes: file.size, mime: file.type });
  };

  const preparePackage = () => {
    if (!result.ok || !result.plan) {
      setErr(t.v4exe.invalid);
      return;
    }
    setErr(""); setMsg("");
    // Include project files + manifest + CI workflow + README in one app package zip.
    const entries = files.map((f) => ({ path: f.path, content: f.content }));
    entries.push({ path: "pythonia-app/manifest.json", content: JSON.stringify(result.plan.manifest, null, 2) });
    entries.push({ path: "pythonia-app/tauri-config.json", content: result.plan.tauriConfig });
    entries.push({ path: ".github/workflows/executable-export.yml", content: result.plan.workflow });
    entries.push({ path: "pythonia-app/README.txt", content: fa ? "این بسته را روی GitHub Actions با فایل workflow بساز یا اگر ابزار Tauri داری دکمه ساخت محلی را بزن." : "Use the bundled workflow on GitHub Actions, or press Build locally if the Tauri toolchain is installed." });
    const zip = createZip(entries, { date: new Date() });
    triggerDownload(`${toSafeFolderName(appName || project.name)}-app-package.zip`, zip, "application/zip");
    recordQuestEvent("export-app");
    setMsg(t.v4exe.packageReady.replace("{name}", artifact));
  };

  const buildLocal = async () => {
    if (!result.ok) { setErr(t.v4exe.invalid); return; }
    setBusy(true); setErr(""); setMsg("");
    try {
      const r = await fetch("/api/executable/build", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ options }) });
      const data = await r.json();
      if (data?.ok) { setMsg(t.v4exe.built.replace("{name}", String(data.artifact || artifact))); recordQuestEvent("export-app"); }
      else if (data?.code === "toolchain_missing") setErr(t.v4exe.noToolchain);
      else setErr(t.v4exe.buildFailed);
    } catch { setErr(t.v4exe.buildFailed); }
    finally { setBusy(false); }
  };

  return (
    <section className="exe-section" data-testid="exe-section" aria-labelledby="exe-title">
      <div className="env-head">
        <div>
          <h3 id="exe-title">📦 {t.v4exe.title}</h3>
          <p className="muted small">{t.v4exe.subtitle}</p>
        </div>
        <span className="meta-pill" data-testid="exe-toolchain" data-local={toolchain?.localAvailable ? "1" : "0"}>
          {toolchain?.localAvailable ? `🛠️ ${t.v4exe.localReady}` : `☁️ ${t.v4exe.ciReady}`}
        </span>
      </div>
      <div className="exe-grid">
        <div className="exe-fields">
          <label className="field-label" htmlFor="exe-name">{t.v4exe.appName}</label>
          <input id="exe-name" className="text-input" data-testid="exe-name" value={appName} onChange={(e) => setAppName(e.target.value)} maxLength={48} dir="auto" />
          <label className="field-label" htmlFor="exe-version">{t.v4exe.version}</label>
          <input id="exe-version" className="text-input" data-testid="exe-version" value={version} onChange={(e) => setVersion(e.target.value)} maxLength={16} dir="ltr" />
          <span className="field-label">{t.v4exe.target}</span>
          <div className="exe-targets" role="group" aria-label={t.v4exe.target}>
            {EXECUTABLE_TARGETS.map((tg) => (
              <button
                key={tg.id}
                type="button"
                className={`theme-pick ${target === tg.id ? "active" : ""}`}
                data-testid={`exe-target-${tg.id}`}
                aria-pressed={target === tg.id}
                onClick={() => setTarget(tg.id)}
              >
                {tg.icon} {fa ? tg.os.fa : tg.os.en} <code dir="ltr">{tg.extension}</code>
              </button>
            ))}
          </div>
          <label className="exe-check"><input type="checkbox" data-testid="exe-bundle-python" checked={bundlePython} onChange={(e) => setBundlePython(e.target.checked)} /> {t.v4exe.bundlePython}</label>
          <label className="field-label" htmlFor="exe-icon">{t.v4exe.icon}</label>
          <input id="exe-icon" type="file" accept=".png,.svg,.ico,image/png,image/svg+xml" data-testid="exe-icon" onChange={(e) => onIcon(e.target.files?.[0] ?? null)} />
          {icon && <p className="muted small" dir="ltr">🖼️ {icon.name} · {Math.round(icon.bytes / 1024)} KB</p>}
        </div>
        <div className="exe-preview">
          <div className="preview-chips">
            <span className="meta-pill" data-testid="exe-artifact" dir="ltr">📦 {artifact}</span>
            <span className="meta-pill" data-testid="exe-size" data-size={size}>📏 {t.v4exe.estimated.replace("{mb}", String(size))}</span>
            <span className="meta-pill">📄 {t.v4exe.projectFiles.replace("{kb}", String(fileReport.totalKb))}</span>
          </div>
          {result.ok ? (
            <ol className="exe-steps" data-testid="exe-steps">
              {result.plan!.steps.map((s) => <li key={s.id}><strong>{fa ? s.title.fa : s.title.en}</strong> <span className="muted small" dir="ltr">{s.detail}</span></li>)}
            </ol>
          ) : (
            <p className="field-error" data-testid="exe-error" role="alert">{t.v4exe.invalid}</p>
          )}
          {err && <p className="pkg-error" role="alert" data-testid="exe-error-msg">{err}</p>}
          {msg && <p className="pkg-success" role="status" data-testid="exe-success">✓ {msg}</p>}
          <div className="row-gap">
            <button type="button" className="btn primary small" data-testid="exe-package" onClick={preparePackage} disabled={!result.ok || busy}>⬇ {t.v4exe.package}</button>
            {toolchain?.localAvailable && (
              <button type="button" className="btn soft small" data-testid="exe-local-build" onClick={() => void buildLocal()} disabled={!result.ok || busy}>{busy ? `⏳ ${t.v4exe.building}` : `🛠️ ${t.v4exe.buildLocal}`}</button>
            )}
          </div>
          <p className="muted small">{t.v4exe.ciHint}</p>
        </div>
      </div>
    </section>
  );
}

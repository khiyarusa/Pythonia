import React, { useEffect, useMemo, useRef, useState } from "react";
import { useModalA11y } from "../a11y";
import { GlossaryTip } from "./GlossaryTip";
import { contentLang, type Language } from "../i18n";
import {
  PACKAGE_CATALOG,
  PACKAGE_CATEGORIES,
  addPackage,
  dependenciesOf,
  hasPackage,
  parseRequirementName,
  removePackage,
  searchCatalog,
  type PackageCategory,
  type PackageInfo,
} from "../../../../packages/core/src/packages";
import type { ProjectIR } from "../../../../packages/core/src/ir";
import { recordQuestEvent } from "../progress";
import {
  LIBRARY_PACKS,
  buildPackLockfile,
  checkCompatibility,
  hasPackUpdate,
  installPackSafe,
  libraryPack,
  offlineCacheSizeMb,
  packSizeMb,
  removePack,
  updatePack,
  type ProjectPackState,
} from "../../../../packages/core/src/library-packs";
import { ensureOfflinePackCache, loadOfflinePackCache, loadProjectPackState, saveProjectPackState } from "../packStore";

interface EnvStatus {
  projectId: string;
  venvDir: string;
  venvExists: boolean;
  pythonPath: string;
  pipPath: string;
  lock: { requirements: string[]; installed: Array<{ name: string; version: string }>; updatedAt: string } | null;
}

export function PackagesDialog({
  t,
  lang,
  project,
  onChange,
  onClose,
}: {
  t: any;
  lang: Language;
  project: ProjectIR;
  onChange: (next: ProjectIR) => void;
  onClose: () => void;
}) {
  const dialogRef = useRef<HTMLDivElement>(null);
  useModalA11y(dialogRef, onClose);
  const [status, setStatus] = useState<EnvStatus | null>(null);
  const [statusError, setStatusError] = useState("");
  const [envBusy, setEnvBusy] = useState(false);
  const [envMsg, setEnvMsg] = useState("");
  const [envErr, setEnvErr] = useState("");
  const [installing, setInstalling] = useState(false);
  const [installMsg, setInstallMsg] = useState("");
  const [installErr, setInstallErr] = useState("");
  const [log, setLog] = useState("");
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<"all" | PackageCategory>("all");
  const [packState, setPackState] = useState<ProjectPackState>(() => loadProjectPackState(project.id));
  const [packCache, setPackCache] = useState(() => ensureOfflinePackCache());
  const [packMsg, setPackMsg] = useState("");
  const [packErr, setPackErr] = useState("");
  const lang2 = contentLang(lang);

  const applyPack = (id: string, mode: "install" | "remove" | "update") => {
    const pack = libraryPack(id);
    if (!pack) return;
    const name = pack.name[lang2];
    setPackMsg(""); setPackErr("");
    if (mode === "install") {
      const res = installPackSafe(project, packState, id);
      if (!res.ok) { setPackErr(res.error === "incompatible" ? t.v4packs.incompatible : t.v4packs.failed); return; }
      onChange(res.project);
      setPackState(res.state);
      saveProjectPackState(project.id, res.state);
      setPackCache(ensureOfflinePackCache());
      recordQuestEvent("install-pack");
      setPackMsg(t.v4packs.installedMsg.replace("{name}", name));
    } else if (mode === "remove") {
      const res = removePack(project, packState, id);
      if (!res.ok) { setPackErr(t.v4packs.failed); return; }
      onChange(res.project);
      setPackState(res.state);
      saveProjectPackState(project.id, res.state);
      setPackMsg(t.v4packs.removedMsg.replace("{name}", name));
    } else {
      const res = updatePack(project, packState, id);
      if (!res.ok) { setPackErr(t.v4packs.failed); return; }
      onChange(res.project);
      setPackState(res.state);
      saveProjectPackState(project.id, res.state);
      setPackMsg(t.v4packs.updatedMsg.replace("{name}", name));
    }
  };

  const packLock = useMemo(() => buildPackLockfile(project, packState), [project, packState]);

  const deps = dependenciesOf(project);

  const refreshStatus = async () => {
    try {
      const r = await fetch(`/api/packages/status?projectId=${encodeURIComponent(project.id)}`);
      if (!r.ok) throw new Error("bad status");
      const data = await r.json();
      if (data?.ok && data.status) setStatus(data.status);
      else setStatusError(t.packages.offline);
    } catch {
      setStatusError(t.packages.offline);
    }
  };

  useEffect(() => {
    void refreshStatus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [project.id]);

  const friendlyEnvError = (code?: string, details?: string) => {
    const c = code ?? "unknown";
    if (c === "python_not_found") return t.importer.pythonMissing;
    if (c === "venv_timeout" || c === "install_timeout") return t.packages.installFailed.replace("{error}", c);
    if (details && details.trim()) return details.trim().split("\n").slice(-2).join(" ");
    return c;
  };

  const prepareEnv = async () => {
    setEnvBusy(true);
    setEnvMsg("");
    setEnvErr("");
    setLog("");
    try {
      const r = await fetch("/api/packages/venv", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ projectId: project.id }),
      });
      const data = await r.json();
      if (data?.ok) {
        if (data.status) setStatus(data.status);
        setEnvMsg(t.packages.envReadyMsg);
        if (data.log) setLog(data.log);
      } else {
        setEnvErr(t.packages.envError.replace("{error}", friendlyEnvError(data?.error, data?.log)));
        if (data?.log) setLog(data.log);
      }
    } catch {
      setEnvErr(t.packages.offline);
    } finally {
      setEnvBusy(false);
    }
  };

  const install = async () => {
    setInstalling(true);
    setInstallMsg("");
    setInstallErr("");
    setLog("");
    try {
      const r = await fetch("/api/packages/install", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ projectId: project.id, dependencies: deps }),
      });
      const data = await r.json();
      if (data?.ok) {
        if (data.status) setStatus(data.status);
        setInstallMsg(t.packages.installedMsg);
        if (data.log) setLog(data.log);
      } else {
        const reason = data?.invalid?.length
          ? data.invalid.join(", ")
          : friendlyEnvError(data?.error, data?.log);
        setInstallErr(t.packages.installFailed.replace("{error}", reason));
        if (data?.log) setLog(data.log);
      }
    } catch {
      setInstallErr(t.packages.offline);
    } finally {
      setInstalling(false);
    }
  };

  const togglePackage = (pkg: PackageInfo) => {
    if (hasPackage(project, pkg)) onChange(removePackage(project, pkg));
    else {
      onChange(addPackage(project, pkg));
      recordQuestEvent("add-package");
    }
    setInstallMsg("");
    setInstallErr("");
  };

  const visible = useMemo(() => {
    let list = query.trim() ? searchCatalog(query) : PACKAGE_CATALOG;
    if (category !== "all") list = list.filter((p) => p.category === category);
    return list;
  }, [query, category]);

  const installed = status?.lock?.installed ?? [];

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div ref={dialogRef} className="modal clay packages-dialog" role="dialog" aria-modal="true" aria-labelledby="packages-title" data-testid="packages-dialog">
        <div className="modal-head">
          <div>
            <h2 id="packages-title">{t.packages.title}</h2>
            <p className="muted">{t.packages.subtitle} <GlossaryTip term="environment" lang={contentLang(lang)} /> <GlossaryTip term="package" lang={contentLang(lang)} /></p>
          </div>
          <button className="icon-btn" aria-label={t.packages.close} onClick={onClose} data-testid="packages-close">✕</button>
        </div>

        <div className="safety-banner" role="note">
          <span aria-hidden="true">🛡️</span>
          <div>
            <strong>{t.packages.warningTitle}</strong>
            <p>{t.packages.warningBody}</p>
          </div>
        </div>

        <section className="library-packs-section" aria-labelledby="library-packs-title" data-testid="library-packs">
          <div className="env-head">
            <div>
              <h3 id="library-packs-title">📚 {t.v4packs.title}</h3>
              <p className="muted small">{t.v4packs.subtitle}</p>
            </div>
            <span className="meta-pill" data-testid="pack-cache" data-count={Object.keys(packCache.packs || {}).length}>
              💾 {t.v4packs.cacheInfo.replace("{count}", String(Object.keys(packCache.packs || {}).length)).replace("{mb}", String(offlineCacheSizeMb(packCache)))}
            </span>
          </div>
          {packMsg && <p className="pkg-success" data-testid="pack-message" role="status">✓ {packMsg}</p>}
          {packErr && <p className="pkg-error" data-testid="pack-error" role="alert">{packErr}</p>}
          <div className="library-pack-grid">
            {LIBRARY_PACKS.map((pack) => {
              const installed = packState.installed[pack.id];
              const compat = checkCompatibility(pack, "3.12.0");
              const canUpdate = hasPackUpdate(pack, packState);
              return (
                <article key={pack.id} className={`library-pack-card clay ${installed ? "installed" : ""}`} data-testid={`library-pack-${pack.id}`} data-installed={installed ? "1" : "0"}>
                  <div className="pack-head">
                    <span className="pack-icon" aria-hidden="true">{pack.icon}</span>
                    <div>
                      <strong>{pack.name[lang2]}</strong>
                      <p className="muted small">{pack.desc[lang2]}</p>
                    </div>
                    {installed && <span className="size-badge small" data-testid={`pack-status-${pack.id}`}>✓ {t.v4packs.installed} v{installed.version}</span>}
                  </div>
                  <p className="muted small pack-meta-line">
                    <span data-testid={`pack-size-${pack.id}`}>📦 {t.v4packs.size.replace("{mb}", String(packSizeMb(pack)))}</span> ·{" "}
                    <span data-testid={`pack-compat-${pack.id}`}>🐍 {t.v4packs.compat.replace("{v}", pack.python.replace(">=", ""))}</span> ·{" "}
                    <span>💾 {t.v4packs.cached}</span>
                  </p>
                  <div className="pack-packages" dir="ltr">{pack.packages.map((p) => <code key={p.spec}>{p.spec}</code>)}</div>
                  {pack.warning && <p className="package-warning small">⚠️ {pack.warning[lang2]}</p>}
                  <div className="pack-actions">
                    {!installed ? (
                      <button type="button" className="btn primary small" data-testid={`pack-install-${pack.id}`} onClick={() => applyPack(pack.id, "install")}>＋ {t.v4packs.install}</button>
                    ) : (
                      <>
                        {canUpdate && <button type="button" className="btn soft small" data-testid={`pack-update-${pack.id}`} onClick={() => applyPack(pack.id, "update")}>⬆ {t.v4packs.update}</button>}
                        <button type="button" className="btn ghost small" data-testid={`pack-remove-${pack.id}`} onClick={() => applyPack(pack.id, "remove")}>✕ {t.v4packs.remove}</button>
                      </>
                    )}
                    {!compat.ok && <span className="pkg-error small">{t.v4packs.incompatible}</span>}
                  </div>
                </article>
              );
            })}
          </div>
          <details className="pack-lockfile" data-testid="pack-lockfile">
            <summary className="btn ghost small">🔒 {t.v4packs.lockfile} · {packLock.requirements.length} · {packLock.packs.length}</summary>
            <pre dir="ltr">{JSON.stringify(packLock, null, 2)}</pre>
          </details>
        </section>

        <section className="env-card clay-inset" aria-labelledby="env-title">
          <div className="env-head">
            <div>
              <h3 id="env-title">{t.packages.envTitle}</h3>
              {status?.venvDir && <p className="muted small env-path" dir="ltr">{status.venvDir}</p>}
            </div>
            <div className="row-gap">
              <span className={`env-badge ${status?.venvExists ? "ready" : "missing"}`} data-testid="env-status-badge">
                {statusError ? t.packages.offline : status?.venvExists ? `✓ ${t.packages.envReady}` : t.packages.envMissing}
              </span>
              <button
                type="button"
                className="btn ghost small"
                onClick={prepareEnv}
                disabled={envBusy}
                data-testid="packages-prepare"
              >
                {envBusy ? `⏳ ${t.packages.envCreating}` : `🧪 ${t.packages.envCreate}`}
              </button>
            </div>
          </div>
          {envMsg && <p className="pkg-success" data-testid="env-success">✓ {envMsg}</p>}
          {envErr && <p className="pkg-error" data-testid="env-error" role="alert">{envErr}</p>}
          <div className="installed-list">
            <span className="muted small">{t.packages.installed}:</span>{" "}
            {installed.length === 0 ? (
              <span className="muted small">{t.packages.noneInstalled}</span>
            ) : (
              installed.slice(0, 12).map((p) => <code key={p.name} dir="ltr" className="installed-chip">{p.name}=={p.version}</code>)
            )}
          </div>
        </section>

        <section className="project-deps" aria-labelledby="deps-title">
          <div className="env-head">
            <div>
              <h3 id="deps-title">{t.packages.depsTitle}</h3>
              <p className="muted small">{t.packages.depsHint}</p>
            </div>
            <button
              type="button"
              className="btn primary small"
              onClick={install}
              disabled={installing || envBusy || deps.length === 0}
              data-testid="packages-install"
            >
              {installing ? `⏳ ${t.packages.installing}` : `⬇ ${t.packages.install}`}
            </button>
          </div>
          {deps.length === 0 ? (
            <p className="muted small" data-testid="deps-empty">{t.packages.noDeps}</p>
          ) : (
            <ul className="dep-chips" data-testid="deps-list">
              {deps.map((d) => (
                <li key={d} className="dep-chip" dir="ltr">
                  <span>{d}</span>
                  <button
                    type="button"
                    aria-label={`${t.packages.remove} ${d}`}
                    onClick={() => {
                      const pkg = PACKAGE_CATALOG.find((p) => parseRequirementName(p.pip) === parseRequirementName(d));
                      if (pkg) onChange(removePackage(project, pkg));
                      else onChange({ ...project, settings: { ...project.settings, dependencies: deps.filter((x) => x !== d) }, updatedAt: new Date().toISOString() });
                    }}
                  >
                    ✕
                  </button>
                </li>
              ))}
            </ul>
          )}
          {installMsg && <p className="pkg-success" data-testid="install-success">✓ {installMsg}</p>}
          {installErr && <p className="pkg-error" data-testid="install-error" role="alert">{installErr}</p>}
          {log && <pre className="pkg-log" dir="ltr" data-testid="packages-log">{log.slice(-1200)}</pre>}
        </section>

        <section className="catalog" aria-labelledby="catalog-title">
          <div className="catalog-head">
            <h3 id="catalog-title">{t.packages.catalog} <GlossaryTip term="package" lang={contentLang(lang)} /></h3>
            <input
              className="search-input packages-search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t.packages.searchPlaceholder}
              aria-label={t.packages.searchPlaceholder}
              data-testid="packages-search"
            />
          </div>
          <div className="filter-row">
            <button
              type="button"
              className={`filter-chip ${category === "all" ? "active" : ""}`}
              onClick={() => setCategory("all")}
              data-testid="pkg-filter-all"
            >
              {t.packages.all}
            </button>
            {PACKAGE_CATEGORIES.map((c) => (
              <button
                key={c.id}
                type="button"
                className={`filter-chip ${category === c.id ? "active" : ""}`}
                onClick={() => setCategory(c.id)}
                data-testid={`pkg-filter-${c.id}`}
              >
                {c.name[contentLang(lang)]}
              </button>
            ))}
          </div>
          <div className="package-grid">
            {visible.map((p) => {
              const added = hasPackage(project, p);
              const catName = PACKAGE_CATEGORIES.find((c) => c.id === p.category)?.name[contentLang(lang)] ?? p.category;
              return (
                <article key={p.id} className={`package-card clay ${added ? "added" : ""}`} data-testid={`package-card-${p.id}`}>
                  <div className="package-head">
                    <div>
                      <h4 dir="ltr">{p.name[contentLang(lang)]}</h4>
                      <code className="package-spec" dir="ltr">{p.pip}{p.version}</code>
                    </div>
                    <span className={`size-badge ${p.size}`}>{t.packages.size[p.size]}</span>
                  </div>
                  <p className="muted small">{p.summary[contentLang(lang)]}</p>
                  {p.warning && <p className="package-warning small">⚠️ {p.warning[contentLang(lang)]}</p>}
                  <div className="package-foot">
                    <span className="package-cat">{catName}</span>
                    <button
                      type="button"
                      className={`btn small ${added ? "ghost" : "primary"}`}
                      onClick={() => togglePackage(p)}
                      data-testid={`package-toggle-${p.id}`}
                      aria-pressed={added}
                    >
                      {added ? `✓ ${t.packages.added} · ${t.packages.remove}` : `＋ ${t.packages.add}`}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        <div className="modal-actions">
          <button type="button" className="btn ghost" onClick={onClose}>{t.packages.close}</button>
        </div>
      </div>
    </div>
  );
}

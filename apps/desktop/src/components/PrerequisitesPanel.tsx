import React, { useEffect, useState } from "react";
import {
  evaluatePrerequisites,
  jobPercent,
  offlineFallback,
  parseInstallJob,
  prerequisitesSummary,
  resumeInstallJob,
  type InstallJob,
  type OfflineFallback,
  type Platform,
  type PrereqId,
  type PrereqStatus,
} from "../../../../packages/core/src/prerequisites";
import { recordQuestEvent } from "../progress";

const JOB_KEY = "pythonia.prereqJob.v4";

export function PrerequisitesPanel({ t, lang }: { t: any; lang: string }) {
  const fa = lang === "fa";
  const [platform, setPlatform] = useState<Platform>("linux");
  const [statuses, setStatuses] = useState<PrereqStatus[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [job, setJob] = useState<InstallJob | null>(() => {
    try { return parseInstallJob(localStorage.getItem(JOB_KEY)); } catch { return null; }
  });
  const [fallbacks, setFallbacks] = useState<Array<{ id: PrereqId; fallback: OfflineFallback }>>([]);
  const [busy, setBusy] = useState(false);

  const saveJob = (next: InstallJob | null) => {
    setJob(next);
    try { if (next) localStorage.setItem(JOB_KEY, JSON.stringify(next)); else localStorage.removeItem(JOB_KEY); } catch { /* ignore */ }
  };

  const refresh = async () => {
    setLoading(true);
    setError("");
    try {
      const r = await fetch("/api/prerequisites/status");
      const data = await r.json();
      if (data?.ok && Array.isArray(data.statuses)) {
        setPlatform(data.platform || "linux");
        setStatuses(data.statuses);
      } else setError(t.v4prereq.offline);
    } catch {
      setError(t.v4prereq.offline);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { void refresh(); }, []);

  const summary = statuses.length ? prerequisitesSummary(statuses) : null;
  const missing = statuses.filter((s) => s.needed && !s.ok && s.action !== "none");
  const missingRequired = missing.filter((s) => s.required);
  const missingOptional = missing.filter((s) => !s.required);

  const install = async (ids: PrereqId[], offline = false) => {
    if (!ids.length) return;
    setBusy(true);
    setError("");
    const starting: InstallJob = {
      platform,
      current: 0,
      resumed: false,
      items: ids.map((id) => ({ id, status: "checking", percent: 10, message: { en: "Preparing…", fa: "آماده‌سازی…" } })),
    };
    saveJob(starting);
    try {
      const r = await fetch("/api/prerequisites/install", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ids, offline }),
      });
      const data = await r.json();
      if (data?.job) {
        saveJob(data.job);
        if (Array.isArray(data.statuses)) setStatuses(data.statuses);
        setFallbacks(Array.isArray(data.fallbacks) ? data.fallbacks : []);
        if (data.job.items?.some((i: any) => i.status === "done")) recordQuestEvent("install-prerequisite");
      } else setError(t.v4prereq.offline);
    } catch {
      setError(t.v4prereq.offline);
    } finally { setBusy(false); }
  };

  const resume = () => {
    if (!job) return;
    const next = resumeInstallJob(job);
    saveJob(next);
    void install(next.items.filter((_, i) => i >= next.current).map((it) => it.id));
  };

  return (
    <section className="setting-card clay wide prereq-card" data-testid="prereq-card" aria-labelledby="prereq-title">
      <div className="env-head">
        <div>
          <h2 id="prereq-title">🧰 {t.v4prereq.title}</h2>
          <p className="muted small">{t.v4prereq.subtitle}</p>
        </div>
        <button type="button" className="btn ghost small" onClick={() => void refresh()} disabled={loading || busy} data-testid="prereq-check">
          {loading ? `⏳ ${t.v4prereq.checking}` : `🔄 ${t.v4prereq.checkAgain}`}
        </button>
      </div>
      {summary && (
        <div className="prereq-summary" data-testid="prereq-summary" data-ready={summary.ready ? "1" : "0"} data-percent={summary.percent}>
          <div className="prereq-bar"><div className="prereq-bar-fill" style={{ width: `${summary.percent}%` }} /></div>
          <span className="muted small">{summary.ready ? `✓ ${t.v4prereq.allReady}` : t.v4prereq.needSome.replace("{done}", String(summary.done)).replace("{total}", String(summary.total))}</span>
        </div>
      )}
      {error && <p className="pkg-error" role="alert" data-testid="prereq-error">{error}</p>}
      <ul className="prereq-list">
        {statuses.map((s) => (
          <li key={s.id} className={`prereq-row ${s.ok ? "ok" : s.required ? "missing" : "optional"}`} data-testid={`prereq-row-${s.id}`} data-ok={s.ok ? "1" : "0"} data-needed={s.needed ? "1" : "0"}>
            <span className="prereq-icon" aria-hidden="true">{s.icon}</span>
            <div className="prereq-body">
              <strong>{fa ? s.name.fa : s.name.en} {!s.needed && <span className="meta-pill">{t.v4prereq.notNeeded}</span>}</strong>
              <p className="muted small">{fa ? s.why.fa : s.why.en} {s.version ? `· ${s.version}` : ""} {s.detail ? `· ${s.detail}` : ""}</p>
            </div>
            <span className={`prereq-badge ${s.ok ? "ready" : "missing"}`} data-testid={`prereq-badge-${s.id}`}>
              {!s.needed ? t.v4prereq.notNeeded : s.ok ? `✓ ${t.v4prereq.ready}` : s.required ? t.v4prereq.missing : t.v4prereq.optionalMiss}
            </span>
            {s.needed && !s.ok && (
              <button type="button" className="btn soft small" onClick={() => void install([s.id])} disabled={busy} data-testid={`prereq-install-${s.id}`}>
                ⬇ {s.required ? t.v4prereq.install : t.v4prereq.installOptional}
              </button>
            )}
          </li>
        ))}
      </ul>
      <div className="prereq-actions">
        {missingRequired.length > 0 && (
          <button type="button" className="btn primary small" onClick={() => void install(missingRequired.map((s) => s.id))} disabled={busy} data-testid="prereq-install-all">
            {busy ? `⏳ ${t.v4prereq.installing}` : `✨ ${t.v4prereq.installAll}`}
          </button>
        )}
        {missingOptional.length > 0 && !busy && (
          <button type="button" className="btn ghost small" onClick={() => void install(missingOptional.map((s) => s.id))} data-testid="prereq-install-optional">
            {t.v4prereq.installOptional}
          </button>
        )}
        {job && job.items.some((it) => it.status !== "done") && !busy && (
          <button type="button" className="btn soft small" onClick={resume} data-testid="prereq-resume">▶ {t.v4prereq.resume}</button>
        )}
        {missingRequired.length === 0 && !busy && (
          <button type="button" className="btn ghost small" onClick={() => void install(statuses.filter((s) => s.needed).map((s) => s.id), true)} data-testid="prereq-offline-demo">
            {t.v4prereq.offlineHelp}
          </button>
        )}
      </div>
      {job && (
        <div className="prereq-job" data-testid="prereq-job" data-percent={jobPercent(job)}>
          <div className="prereq-bar"><div className="prereq-bar-fill" style={{ width: `${jobPercent(job)}%` }} /></div>
          <ul className="prereq-job-items">
            {job.items.map((it) => (
              <li key={it.id} data-testid={`prereq-job-${it.id}`} data-status={it.status}>
                {it.status === "done" ? "✓" : it.status === "offline" ? "📴" : it.status === "failed" ? "⚠️" : "⏳"} {it.id} · {it.percent}% · {fa ? it.message.fa : it.message.en}
              </li>
            ))}
          </ul>
          <p className="muted small">{t.v4prereq.noTerminal}</p>
        </div>
      )}
      {fallbacks.length > 0 && (
        <div className="prereq-fallback clay-inset" data-testid="prereq-fallback">
          <strong>🛟 {fa ? fallbacks[0].fallback.title.fa : fallbacks[0].fallback.title.en}</strong>
          <p className="small">{fa ? fallbacks[0].fallback.body.fa : fallbacks[0].fallback.body.en}</p>
          <ol className="prereq-fallback-steps">
            {fallbacks[0].fallback.steps.map((step, i) => <li key={i}>{fa ? step.fa : step.en}</li>)}
          </ol>
          {fallbacks[0].fallback.url && (
            <a className="btn soft small" href={fallbacks[0].fallback.url} target="_blank" rel="noreferrer" data-testid="prereq-download-link">
              ⬇ {fa ? fallbacks[0].fallback.linkLabel.fa : fallbacks[0].fallback.linkLabel.en}
            </a>
          )}
          <button type="button" className="btn primary small" onClick={() => void refresh()} data-testid="prereq-fallback-recheck">{t.v4prereq.checkAgain}</button>
        </div>
      )}
    </section>
  );
}

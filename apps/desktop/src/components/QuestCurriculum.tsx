import React, { useEffect, useMemo, useRef, useState } from "react";
import type { Language } from "../i18n";
import {
  CHAPTERS,
  CURRICULUM,
  certificateModel,
  certificateSvg,
  evaluateQuest,
  projectBlockCount,
  questById,
  summarizeCurriculum,
  type CurriculumQuest,
  type CurriculumSummary,
} from "../../../../packages/core/src/curriculum";
import { useLearningProgress, recordQuestEvent } from "../progress";
import { loadProjects } from "../types";
import { loadProjectIR } from "../irStore";
import { useModalA11y } from "../a11y";

function useLatestProject() {
  const [ctx, setCtx] = useState<{ project: any; templateId: string | null }>({ project: null, templateId: null });
  useEffect(() => {
    try {
      const projects = loadProjects();
      if (projects.length) {
        const p = loadProjectIR(projects[0]);
        let templateId: string | null = null;
        try { templateId = localStorage.getItem("pythonia.lastTemplate") || localStorage.getItem(`pythonia.ir.template.${p.id}`); } catch { /* ignore */ }
        setCtx({ project: p, templateId });
      }
    } catch { /* ignore */ }
  }, []);
  return ctx;
}

function CertificateDialog({ t, lang, summary, onClose }: { t: any; lang: Language; summary: CurriculumSummary; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  useModalA11y(ref, onClose);
  const fa = lang === "fa";
  const [name, setName] = useState(() => {
    try { return localStorage.getItem("pythonia.certificate.name") || ""; } catch { return ""; }
  });
  const [ready, setReady] = useState(false);
  const model = useMemo(() => certificateModel({ name, lang: fa ? "fa" : "en", summary }), [name, lang, summary]);
  const svg = useMemo(() => certificateSvg(model), [model]);

  useEffect(() => {
    setReady(false);
    const img = new Image();
    const url = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
    img.onload = () => {
      try {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext("2d");
        if (!ctx) return;
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        setReady(true);
      } catch { setReady(false); }
    };
    img.onerror = () => setReady(false);
    img.src = url;
  }, [svg]);

  const download = () => {
    try { localStorage.setItem("pythonia.certificate.name", name); } catch { /* ignore */ }
    const canvas = canvasRef.current;
    if (!canvas) return;
    const a = document.createElement("a");
    a.download = `pythonia-certificate-${fa ? "fa" : "en"}.png`;
    try {
      a.href = canvas.toDataURL("image/png");
      document.body.appendChild(a);
      a.click();
      a.remove();
    } catch { /* ignore */ }
    recordQuestEvent("certificate-download");
  };

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div ref={ref} className="modal clay certificate-dialog" role="dialog" aria-modal="true" aria-labelledby="certificate-title" data-testid="certificate-dialog">
        <div className="modal-head">
          <div>
            <h2 id="certificate-title">🎖️ {t.v4quest.certificateTitle}</h2>
            <p className="muted small">{t.v4quest.certificateHint}</p>
          </div>
          <button type="button" className="icon-btn" aria-label={t.common.close} onClick={onClose} data-testid="certificate-close">✕</button>
        </div>
        <label className="field-label" htmlFor="certificate-name">{t.v4quest.certificateName}</label>
        <input id="certificate-name" className="text-input" data-testid="certificate-name" value={name} onChange={(e) => setName(e.target.value)} placeholder={fa ? "نام تو" : "Your name"} dir="auto" maxLength={60} />
        <canvas ref={canvasRef} width={1000} height={700} className="certificate-canvas" data-testid="certificate-canvas" data-ready={ready ? "1" : "0"} aria-label={model.title} />
        <div className="modal-actions">
          <button type="button" className="btn ghost" onClick={onClose}>{t.common.close}</button>
          <button type="button" className="btn primary" onClick={download} data-testid="certificate-download" disabled={!ready}>⬇ {t.v4quest.downloadPng}</button>
        </div>
      </div>
    </div>
  );
}

export function QuestCurriculum({ t, lang, onAction }: { t: any; lang: Language; onAction?: (action: any) => void }) {
  const fa = lang === "fa";
  const progress = useLearningProgress();
  const { project, templateId } = useLatestProject();
  const [questId, setQuestId] = useState<string | null>(null);
  const [checkMsg, setCheckMsg] = useState("");
  const [certOpen, setCertOpen] = useState(false);
  const modalRef = useRef<HTMLDivElement>(null);
  useModalA11y(modalRef, () => setQuestId(null), !!questId);
  const [tick, setTick] = useState(0);
  const summary = useMemo(() => summarizeCurriculum(progress.events, project, templateId), [progress.events, project, templateId, tick]);
  const quest = questId ? questById(questId) : null;
  const qState = quest ? summary.quests.find((q) => q.quest.id === quest.id) : null;

  const checkWork = (q: CurriculumQuest) => {
    setCheckMsg("");
    const ctx = { events: { ...progress.events }, project, templateId };
    let newly = 0;
    for (const task of q.tasks) {
      if (ctx.events[task.event]) continue;
      let ok = false;
      if (task.event === "complete-quests") ok = summary.completedQuests >= 6;
      else if (!task.rule) ok = false;
      else if (task.rule.kind === "event") ok = false;
      else ok = evaluateQuest({ ...q, tasks: [task] }, ctx).completed;
      if (ok) { recordQuestEvent(task.event); ctx.events[task.event] = new Date().toISOString(); newly += 1; }
    }
    setTick((x) => x + 1);
    setCheckMsg(newly > 0 ? t.v4quest.checkedPassed.replace("{count}", String(newly)) : t.v4quest.checkedNone);
  };

  const badges: Record<string, string> = { "first-quest": "🌟", "six-quests": "🔥", halfway: "⚡", "twenty-quests": "👑", "streak-3": "📅", "streak-7": "🗓️" };

  return (
    <section className="learn-section curriculum-section" aria-labelledby="curriculum-title" data-testid="curriculum-section">
      <div className="section-head">
        <h2 id="curriculum-title">🗺️ {t.v4quest.mapTitle}</h2>
        <button type="button" className="btn soft small" data-testid="certificate-open" onClick={() => setCertOpen(true)}>🎖️ {t.v4quest.certificate}</button>
      </div>
      <p className="muted section-sub">{t.v4quest.mapSubtitle}</p>
      <div className="curriculum-rewards clay" data-testid="curriculum-rewards" data-xp={summary.earnedXp} data-streak={summary.streakDays} data-completed={summary.completedQuests}>
        <div className="reward-stat"><span aria-hidden="true">⚡</span><strong>{summary.earnedXp}</strong><small>XP</small></div>
        <div className="reward-stat"><span aria-hidden="true">🔥</span><strong data-testid="quest-streak">{summary.streakDays}</strong><small>{t.v4quest.streak}</small></div>
        <div className="reward-stat"><span aria-hidden="true">🏁</span><strong data-testid="quest-completed">{summary.completedQuests}/{summary.totalQuests}</strong><small>{t.v4quest.quests}</small></div>
        <div className="reward-badges" data-testid="quest-badges">
          {summary.badges.length === 0 ? <span className="muted small">{t.v4quest.noBadges}</span> : summary.badges.map((b) => (
            <span key={b} className="reward-badge" data-testid={`badge-${b}`} title={t.v4quest.badges[b as keyof typeof t.v4quest.badges] || b}>{badges[b] || "🏅"} {t.v4quest.badges[b as keyof typeof t.v4quest.badges] || b}</span>
          ))}
        </div>
        <div className="reward-progress"><div className="xp-fill" style={{ width: `${summary.maxXp ? Math.round((summary.earnedXp / summary.maxXp) * 100) : 0}%` }} /></div>
      </div>

      <div className="curriculum-map" data-testid="curriculum-map" data-quest-count={CURRICULUM.length}>
        {CHAPTERS.map((chapter, ci) => {
          const list = summary.quests.filter((q) => q.quest.chapter === chapter.id);
          const cp = summary.chapterProgress[chapter.id];
          return (
            <div key={chapter.id} className="curriculum-chapter" data-testid={`curriculum-chapter-${chapter.id}`}>
              <div className="chapter-head">
                <span className="chapter-icon" aria-hidden="true">{chapter.icon}</span>
                <div>
                  <h3>{t.v4quest.chapterOf.replace("{n}", String(ci + 1))} · {fa ? chapter.title.fa : chapter.title.en}</h3>
                  <p className="muted small">{fa ? chapter.subtitle.fa : chapter.subtitle.en}</p>
                </div>
                <span className="meta-pill">{cp.done}/{cp.total}</span>
              </div>
              <div className="chapter-quests">
                {list.map((q) => (
                  <button
                    type="button"
                    key={q.quest.id}
                    className={`curriculum-quest clay ${q.completed ? "complete" : ""} ${!q.completed && q.done > 0 ? "active" : ""}`}
                    data-testid={`curriculum-quest-${q.quest.id}`}
                    data-completed={q.completed ? "1" : "0"}
                    onClick={() => { setQuestId(q.quest.id); setCheckMsg(""); }}
                  >
                    <span className="cq-icon" aria-hidden="true">{q.completed ? "✓" : q.quest.icon}</span>
                    <span className="cq-body">
                      <strong>{fa ? q.quest.title.fa : q.quest.title.en}</strong>
                      <small>{fa ? q.quest.desc.fa : q.quest.desc.en}</small>
                      <span className="cq-meta"><span>{q.done}/{q.total}</span><span>+{q.quest.tasks.reduce((a, task) => a + task.xp, 0)} XP</span></span>
                    </span>
                    <span className="cq-ring" style={{ background: `conic-gradient(var(--brand) ${q.percent}%, var(--surface-2) 0)` }} aria-hidden="true">{q.percent}%</span>
                  </button>
                ))}
              </div>
            </div>
          );
        })}
      </div>

      {quest && qState && (
        <div className="modal-backdrop" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) setQuestId(null); }}>
          <div ref={modalRef} className="modal clay quest-modal curriculum-modal" role="dialog" aria-modal="true" aria-labelledby="curriculum-quest-title" data-testid="curriculum-modal">
            <div className="modal-head">
              <div className="row-gap">
                <span className="quest-modal-icon" aria-hidden="true">{quest.icon}</span>
                <div>
                  <h2 id="curriculum-quest-title">{fa ? quest.title.fa : quest.title.en}</h2>
                  <p className="muted small">{fa ? quest.desc.fa : quest.desc.en}</p>
                </div>
              </div>
              <button type="button" className="icon-btn" aria-label={t.common.close} onClick={() => setQuestId(null)} data-testid="curriculum-modal-close">✕</button>
            </div>
            {qState.completed && <p className="quest-complete-banner" data-testid="curriculum-complete">🎉 {t.v4quest.questComplete}</p>}
            <ul className="quest-task-list">
              {qState.states.map(({ task, done }) => (
                <li key={task.id} className={`quest-task ${done ? "done" : ""}`} data-testid={`curriculum-task-${task.id}`} data-done={done ? "1" : "0"}>
                  <span className="task-check" aria-hidden="true">{done ? "✓" : "○"}</span>
                  <div className="task-body">
                    <div className="task-title-row">
                      <strong>{fa ? task.title.fa : task.title.en}</strong>
                      <span className="meta-pill warn">+{task.xp} XP</span>
                    </div>
                    <p className="muted small" data-testid={`curriculum-hint-${task.id}`}>💡 {fa ? task.hint.fa : task.hint.en}</p>
                  </div>
                  {!done && task.action && onAction && (
                    <button type="button" className="btn soft small" onClick={() => { setQuestId(null); onAction(task.action); }}>{t.learn.showMe}</button>
                  )}
                </li>
              ))}
            </ul>
            {checkMsg && <p className="fix-notice clay" role="status" data-testid="check-result">{checkMsg}</p>}
            <div className="modal-actions">
              <button type="button" className="btn primary" onClick={() => checkWork(quest)} data-testid="check-my-work">✅ {t.v4quest.checkWork}</button>
              <button type="button" className="btn ghost" onClick={() => setQuestId(null)}>{t.v4quest.close}</button>
            </div>
          </div>
        </div>
      )}

      {certOpen && <CertificateDialog t={t} lang={lang} summary={summary} onClose={() => setCertOpen(false)} />}
    </section>
  );
}

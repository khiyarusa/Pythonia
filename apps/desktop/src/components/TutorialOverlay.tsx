import React, { useEffect, useMemo, useRef, useState } from "react";
import type { Language } from "../i18n";
import {
  TUTORIALS,
  advanceTutorial,
  backTutorial,
  createTutorialRun,
  ghostPath,
  pauseTutorial,
  replayTutorialStep,
  spotlightRect,
  tutorialById,
  tutorialRunTotal,
  type TutorialRun,
} from "../../../../packages/core/src/tutorials";
import { loadTutorialProgress, persistRun } from "../tutorialStore";
import { recordQuestEvent } from "../progress";

interface Box { left: number; top: number; width: number; height: number; }

function rectOf(selector: string | undefined): Box | null {
  if (!selector) return null;
  try {
    const el = document.querySelector(selector) as HTMLElement | null;
    if (!el) return null;
    const r = el.getBoundingClientRect();
    if (r.width <= 0 && r.height <= 0) return null;
    return { left: r.left, top: r.top, width: r.width, height: r.height };
  } catch { return null; }
}

export function TutorialOverlay({
  t,
  lang,
  onClose,
}: {
  t: any;
  lang: Language;
  onClose: () => void;
}) {
  const fa = lang === "fa";
  const [run, setRun] = useState<TutorialRun | null>(null);
  const [progress, setProgress] = useState(() => loadTutorialProgress());
  const [rect, setRect] = useState<Box | null>(null);
  const [ghost, setGhost] = useState<{ x: number; y: number } | null>(null);
  const [ghostMoving, setGhostMoving] = useState(false);
  const timerRef = useRef<number | null>(null);

  const tutorial = run ? tutorialById(run.tutorialId) : null;
  const step = tutorial && run ? tutorial.steps[run.index] : null;

  // Keep the spotlight glued to the real UI target (drawers/panels move).
  useEffect(() => {
    if (!step) { setRect(null); return; }
    const update = () => setRect(rectOf(step.target));
    update();
    const id = window.setInterval(update, 220);
    return () => window.clearInterval(id);
  }, [step?.id]);

  // Ghost cursor travels from the start of the action to the target.
  useEffect(() => {
    if (!step) { setGhost(null); return; }
    const dest = rectOf(step.target);
    if (!dest) { setGhost(null); return; }
    const from = rectOf(step.ghostFrom) ?? { left: window.innerWidth - 120, top: window.innerHeight - 100, width: 0, height: 0 };
    const path = ghostPath(
      { x: from.left + from.width / 2, y: from.top + from.height / 2 },
      { x: dest.left + dest.width / 2, y: dest.top + dest.height / 2 },
      5,
    );
    setGhost(path[0]);
    setGhostMoving(false);
    if (timerRef.current) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => {
      setGhost({ x: path[path.length - 1].x, y: path[path.length - 1].y });
      setGhostMoving(true);
    }, 90);
    return () => { if (timerRef.current) window.clearTimeout(timerRef.current); };
  }, [step?.id, run?.replays, run?.index, rect?.left, rect?.top]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") { e.preventDefault(); onClose(); }
      else if (e.key === "ArrowRight" && run) next();
      else if (e.key === "ArrowLeft" && run) prev();
      else if (e.key === " " && run) { e.preventDefault(); togglePause(); }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  });

  const sync = (next: TutorialRun) => {
    setRun(next);
    setProgress(persistRun(next));
    if (next.completed) recordQuestEvent("complete-tutorial");
  };
  const start = (id: string) => { recordQuestEvent("open-tutorial"); sync(createTutorialRun(id)); };
  const next = () => { if (!run) return; sync(advanceTutorial(run)); };
  const prev = () => { if (!run) return; sync(backTutorial(run)); };
  const togglePause = () => { if (run) sync(pauseTutorial(run)); };
  const replay = () => { if (run) sync(replayTutorialStep(run)); };
  const skip = () => { if (run) persistRun({ ...run, completed: false }); onClose(); };

  const spotlight = useMemo(() => (rect ? spotlightRect(rect) : null), [rect]);
  const total = run ? tutorialRunTotal(run.tutorialId) : 0;
  const doneCount = progress.completed.length;

  if (!run || !tutorial || !step) {
    return (
      <div className="tutorial-overlay tutorial-picker-backdrop" role="dialog" aria-modal="true" aria-labelledby="tutorial-picker-title" data-testid="tutorial-overlay" data-mode="picker">
        <div className="tutorial-picker clay">
          <div className="modal-head">
            <div>
              <h2 id="tutorial-picker-title">🎓 {t.v4tutorial.title}</h2>
              <p className="muted small">{t.v4tutorial.subtitle} · {t.v4tutorial.offline}</p>
            </div>
            <button type="button" className="icon-btn" aria-label={t.v4tutorial.skip} onClick={onClose} data-testid="tutorial-close">✕</button>
          </div>
          {doneCount > 0 && <p className="pill" data-testid="tutorial-done-count">{t.v4tutorial.completedCount.replace("{count}", String(doneCount))}</p>}
          <ul className="tutorial-list">
            {TUTORIALS.map((item) => {
              const saved = progress.current[item.id];
              const done = progress.completed.includes(item.id);
              return (
                <li key={item.id} className={`tutorial-card clay ${done ? "done" : ""}`} data-testid={`tutorial-item-${item.id}`}>
                  <div>
                    <strong>{fa ? item.title.fa : item.title.en}</strong> {done && <span className="pill">✓</span>}
                    <p className="muted small">{fa ? item.desc.fa : item.desc.en}</p>
                    <p className="muted small" dir="auto">⏱ {item.minutes} · {item.steps.length} {t.v4tutorial.steps} {saved ? `· ${t.v4tutorial.resumeAt.replace("{n}", String(saved.index + 1))}` : ""}</p>
                  </div>
                  <button type="button" className="btn primary small" data-testid={`tutorial-start-${item.id}`} onClick={() => start(item.id)}>
                    ▶ {saved ? t.v4tutorial.resume : t.v4tutorial.start}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    );
  }

  return (
    <div className={`tutorial-overlay ${run.paused ? "paused" : ""}`} data-testid="tutorial-overlay" data-mode="running" data-tutorial={tutorial.id} data-step={step.id} data-paused={run.paused ? "1" : "0"}>
      {spotlight && (
        <div
          className="tutorial-spotlight"
          data-testid="tutorial-spotlight"
          style={{ left: spotlight.left, top: spotlight.top, width: spotlight.width, height: spotlight.height }}
        />
      )}
      {ghost && (
        <div
          className={`tutorial-ghost ${ghostMoving ? "moving" : ""}`}
          data-testid="tutorial-ghost"
          aria-hidden="true"
          style={{ transform: `translate(${ghost.x}px, ${ghost.y}px)` }}
        >
          <svg viewBox="0 0 24 24" width="26" height="26"><path d="M4 2l15 9-6 1.5L10 19z" fill="var(--ink)" stroke="#fff" strokeWidth="1.5"/></svg>
        </div>
      )}
      <section className="tutorial-card tutorial-step-card clay" role="dialog" aria-modal="true" aria-labelledby="tutorial-step-title" data-testid="tutorial-card">
        <div className="tutorial-card-head">
          <span className="pill" data-testid="tutorial-progress">{t.v4tutorial.stepOf.replace("{n}", String(run.index + 1)).replace("{total}", String(total))}</span>
          <button type="button" className="icon-btn small" aria-label={t.v4tutorial.skip} onClick={skip} data-testid="tutorial-skip">✕</button>
        </div>
        <h3 id="tutorial-step-title">{fa ? step.title.fa : step.title.en}</h3>
        <p>{fa ? step.body.fa : step.body.en}</p>
        {step.tip && <p className="tutorial-tip">💡 {fa ? step.tip.fa : step.tip.en}</p>}
        <span className="tutorial-action-badge" data-testid="tutorial-action">{t.v4tutorial.actions[step.action]}</span>
        <div className="tutorial-controls">
          <button type="button" className="btn ghost small" onClick={prev} disabled={run.index === 0} data-testid="tutorial-back">← {t.v4tutorial.back}</button>
          <button type="button" className="btn ghost small" onClick={togglePause} data-testid="tutorial-pause" aria-pressed={run.paused}>
            {run.paused ? `▶ ${t.v4tutorial.resume}` : `⏸ ${t.v4tutorial.pause}`}
          </button>
          <button type="button" className="btn ghost small" onClick={replay} data-testid="tutorial-replay">↻ {t.v4tutorial.replay}</button>
          {run.completed || run.index >= total - 1 ? (
            <button type="button" className="btn primary small" onClick={() => { sync(advanceTutorial(run)); onClose(); }} data-testid="tutorial-finish">{t.v4tutorial.finish}</button>
          ) : (
            <button type="button" className="btn primary small" onClick={next} data-testid="tutorial-next">{t.v4tutorial.next} →</button>
          )}
        </div>
        <div className="tutorial-dots" aria-hidden="true">
          {tutorial.steps.map((s, i) => <span key={s.id} className={`tutorial-dot ${i === run.index ? "on" : ""} ${i < run.index ? "done" : ""}`} />)}
        </div>
      </section>
    </div>
  );
}

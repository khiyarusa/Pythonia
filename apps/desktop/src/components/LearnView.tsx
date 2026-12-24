import React, { useMemo, useRef, useState } from "react";
import { useModalA11y } from "../a11y";
import { contentLang, type Language } from "../i18n";
import {
  LESSONS,
  QUESTS,
  computeLearningSummary,
  findLesson,
  findQuest,
  learnerLevel,
  type LearnAction,
  type Lesson,
  type Quest,
} from "../../../../packages/core/src/learning";
import { useLearningProgress, recordLessonDone, recordPathDone, saveLastLesson, loadLastLesson, earnedBeginnerBadges } from "../progress";
import { Mascot } from "./Mascot";
import { QuestCurriculum } from "./QuestCurriculum";
import { BEGINNER_PATHS, checkBeginnerPath, type BeginnerPath } from "../../../../packages/core/src/beginner-paths";
import { loadProjects } from "../types";
import { loadProjectIR } from "../irStore";

export function LearnView({
  t,
  lang,
  onAction,
  onUseTemplate,
}: {
  t: any;
  lang: Language;
  onAction: (action: LearnAction) => void;
  onUseTemplate: (templateId: string) => void;
}) {
  const progress = useLearningProgress();
  const summary = useMemo(() => computeLearningSummary(Object.keys(progress.events)), [progress]);
  const level = learnerLevel(summary.earnedXp, contentLang(lang));
  const lessonsDone = LESSONS.filter((l) => progress.lessons[l.id]).length;

  const [questId, setQuestId] = useState<string | null>(null);
  const [lessonId, setLessonId] = useState<string | null>(null);
  const [slide, setSlide] = useState(0);
  const [pathId, setPathId] = useState<string | null>(null);
  const [pathMsg, setPathMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const lastLesson = useMemo(() => loadLastLesson(), [lessonId]);
  const badges = useMemo(() => earnedBeginnerBadges(progress), [progress]);
  const activePath = pathId ? BEGINNER_PATHS.find((p) => p.id === pathId) ?? null : null;
  const pathRef = useRef<HTMLDivElement>(null);
  useModalA11y(pathRef, () => setPathId(null), !!activePath);

  const pathBadgeLabel = (id: string) => {
    if (id === "first-run") return t.learn.badgeFirstRun;
    if (id === "first-lesson") return t.learn.badgeFirstLesson;
    if (id === "first-template") return t.learn.badgeFirstTemplate;
    return t.learn.badgeFirstPath;
  };

  const latestProjectContext = () => {
    try {
      const projects = loadProjects();
      if (!projects.length) return { project: null, templateId: null as string | null };
      const p = loadProjectIR(projects[0]);
      let templateId: string | null = null;
      try { templateId = localStorage.getItem("pythonia.lastTemplate") || localStorage.getItem(`pythonia.ir.template.${p.id}`); } catch { /* ignore */ }
      return { project: p, templateId };
    } catch {
      return { project: null, templateId: null as string | null };
    }
  };

  const checkPath = (p: BeginnerPath) => {
    const { project, templateId } = latestProjectContext();
    const res = checkBeginnerPath(p, { events: progress.events, project, templateId });
    if (res.ok) {
      recordPathDone(p.id);
      setPathMsg({ ok: true, text: t.learn.checkPassed });
    } else {
      const missing = res.missing
        .map((m) => m.startsWith("template:") ? m.slice(9) : m.startsWith("block:") ? m.slice(6) : m.startsWith("blocks>=") ? "blocks" : m)
        .join(", ");
      setPathMsg({ ok: false, text: t.learn.checkNotYet.replace("{missing}", missing) });
    }
  };

  const quest = questId ? findQuest(questId) : undefined;
  const questRef = useRef<HTMLDivElement>(null);
  useModalA11y(questRef, () => setQuestId(null), !!questId);
  const computedQuest = quest ? summary.quests.find((q) => q.id === quest.id) : undefined;
  const lesson = lessonId ? findLesson(lessonId) : undefined;

  const openLesson = (l: Lesson, startSlide = 0) => {
    setLessonId(l.id);
    setSlide(Math.min(startSlide, Math.max(0, l.slides.length - 1)));
    saveLastLesson(l.id, Math.min(startSlide, Math.max(0, l.slides.length - 1)));
  };

  const finishLesson = () => {
    if (!lesson) return;
    recordLessonDone(lesson.id);
    setLessonId(null);
  };

  return (
    <div className="page learn-page" data-testid="learn-view">
      <div className="page-head">
        <h1>{t.learn.title}</h1>
        <p className="muted page-subtitle">{t.learn.subtitle}</p>
      </div>

      <section className="learn-summary clay" data-testid="learn-summary">
        <div className="learn-level-badge" aria-hidden="true">🏅</div>
        <div className="learn-summary-body">
          <div className="learn-summary-top">
            <div>
              <span className="pill">{t.learn.levelLabel.replace("{n}", String(level.level))}</span>
              <h2>{level.name}</h2>
            </div>
            <div className="xp-box" data-testid="learn-xp">
              <strong>{summary.earnedXp}</strong>
              <span>/ {summary.maxXp} XP</span>
            </div>
          </div>
          <div className="xp-track" role="progressbar" aria-valuenow={summary.percent} aria-valuemin={0} aria-valuemax={100}>
            <div className="xp-fill" style={{ width: `${summary.percent}%` }} />
          </div>
          <div className="learn-stats">
            <span>{t.learn.questsDone.replace("{done}", String(summary.completedQuests)).replace("{total}", String(QUESTS.length))}</span>
            <span>{t.learn.lessonsDone.replace("{done}", String(lessonsDone)).replace("{total}", String(LESSONS.length))}</span>
            <span>{t.learn.tasksDone.replace("{done}", String(summary.completedTasks)).replace("{total}", String(summary.totalTasks))}</span>
          </div>
        </div>
      </section>

      <section className="badge-strip" data-testid="badges-strip" aria-label={t.learn.badgesTitle}>
        <h2>{t.learn.badgesTitle}</h2>
        <div className="badge-row">
          {badges.map((b) => (
            <span
              key={b.id}
              className={`beginner-badge ${b.earned ? "earned" : "locked"}`}
              data-testid={`badge-${b.id}`}
              data-earned={b.earned ? "1" : "0"}
            >
              <span aria-hidden="true">{b.earned ? b.icon : "🔒"}</span> {pathBadgeLabel(b.id)}
            </span>
          ))}
        </div>
      </section>

      {lastLesson && (() => {
        const l = LESSONS.find((x) => x.id === lastLesson.lessonId);
        if (!l || progress.lessons[l.id]) return null;
        return (
          <section className="resume-lesson clay" data-testid="resume-lesson">
            <div>
              <strong>▶️ {t.learn.resumeLesson}</strong>
              <p className="muted small">{l.title[contentLang(lang)]} · {t.learn.resumeLessonHint}</p>
            </div>
            <button type="button" className="btn soft small" data-testid="resume-lesson-open" onClick={() => openLesson(l, lastLesson.slide)}>
              {t.learn.resumeLesson}
            </button>
          </section>
        );
      })()}

      <section className="learn-section paths-section" aria-labelledby="paths-title" data-testid="beginner-paths">
        <div className="section-head">
          <h2 id="paths-title">🏁 {t.learn.pathsTitle}</h2>
        </div>
        <p className="muted section-sub">{t.learn.pathsSubtitle}</p>
        <div className="path-grid">
          {BEGINNER_PATHS.map((p) => {
            const done = !!progress.paths?.[p.id];
            return (
              <article key={p.id} className={`path-card clay ${done ? "done" : ""}`} data-testid={`path-card-${p.id}`}>
                <div className="path-card-top">
                  <span className="path-icon" aria-hidden="true">{p.icon}</span>
                  {done && <span className="lesson-done-pill">✓ {t.learn.pathDonePill}</span>}
                </div>
                <h3>{p.title[contentLang(lang)]}</h3>
                <p className="muted small">{p.goal[contentLang(lang)]}</p>
                <div className="lesson-meta">
                  <span className="meta-pill">⏱ {t.learn.minutes.replace("{n}", String(p.minutes))}</span>
                  <span className="meta-pill">{p.steps.length} {t.learn.pathSteps}</span>
                </div>
                <button type="button" className="btn soft small" data-testid={`path-open-${p.id}`} onClick={() => { setPathId(p.id); setPathMsg(null); }}>
                  ▶ {t.learn.startLesson}
                </button>
              </article>
            );
          })}
        </div>
      </section>

      <QuestCurriculum t={t} lang={lang} onAction={onAction} />

      <details className="learn-section classic-quests">
        <summary className="section-head"><h2 id="quests-title">🗺️ {t.learn.questsTitle}</h2></summary>
        <div className="section-head">
          <h2 id="quests-title">🗺️ {t.learn.questsTitle}</h2>
        </div>
        <p className="muted section-sub">{t.learn.questsSubtitle}</p>
        <div className="quest-map" data-testid="quest-map">
          {summary.quests.map((q) => (
            <article
              key={q.id}
              className={`quest-node clay ${q.completed ? "complete" : ""} ${summary.currentQuestId === q.id ? "current" : ""}`}
              data-testid={`quest-card-${q.id}`}
            >
              <div
                className="quest-ring"
                style={{
                  ["--quest-colour" as any]: q.colour,
                  background: `conic-gradient(${q.colour} ${q.percent}%, var(--surface-2) 0)`,
                }}
              >
                <span className="quest-icon" aria-hidden="true">{q.completed ? "✓" : q.icon}</span>
              </div>
              <div className="quest-info">
                <h3>{q.title[contentLang(lang)]}</h3>
                <p className="muted small">{q.desc[contentLang(lang)]}</p>
                <div className="quest-meta">
                  <span className="meta-pill">{q.doneCount}/{q.totalCount}</span>
                  <span className="meta-pill warn">+{q.xpTotal} XP</span>
                </div>
              </div>
              <button
                type="button"
                className={`btn small ${q.completed ? "ghost" : "primary"}`}
                onClick={() => setQuestId(q.id)}
                data-testid={`quest-open-${q.id}`}
              >
                {q.completed ? `✓ ${t.learn.complete}` : t.learn.openQuest}
              </button>
            </article>
          ))}
        </div>
      </details>

      <section className="learn-section" aria-labelledby="lessons-title">
        <div className="section-head">
          <h2 id="lessons-title">🎓 {t.learn.lessonsTitle}</h2>
        </div>
        <p className="muted section-sub">{t.learn.lessonsSubtitle}</p>
        <div className="lesson-grid">
          {LESSONS.map((l) => {
            const done = !!progress.lessons[l.id];
            return (
              <article key={l.id} className={`lesson-card clay ${done ? "done" : ""}`} data-testid={`lesson-card-${l.id}`}>
                <div className="lesson-top">
                  <span className="lesson-icon" aria-hidden="true">{l.icon}</span>
                  {done && <span className="lesson-done-pill">✓ {t.learn.lessonCompleted}</span>}
                </div>
                <h3>{l.title[contentLang(lang)]}</h3>
                <p className="muted small">{l.desc[contentLang(lang)]}</p>
                <div className="lesson-meta">
                  <span className="meta-pill">⏱ {t.learn.minutes.replace("{n}", String(l.minutes))}</span>
                  <span className="meta-pill">{t.learn.slides.replace("{n}", String(l.slides.length))}</span>
                </div>
                <button type="button" className="btn primary small" onClick={() => openLesson(l)} data-testid={`lesson-start-${l.id}`}>
                  ▶ {t.learn.startLesson}
                </button>
              </article>
            );
          })}
        </div>
      </section>

      {quest && computedQuest && (
        <div className="modal-backdrop" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) setQuestId(null); }}>
          <div ref={questRef} className="modal clay quest-modal" role="dialog" aria-modal="true" aria-labelledby="quest-modal-title" data-testid="quest-modal">
            <div className="modal-head">
              <div className="row-gap">
                <span className="quest-modal-icon" style={{ background: quest.colour }} aria-hidden="true">{quest.icon}</span>
                <div>
                  <h2 id="quest-modal-title">{quest.title[contentLang(lang)]}</h2>
                  <p className="muted small">{quest.desc[contentLang(lang)]}</p>
                </div>
              </div>
              <button className="icon-btn" aria-label={t.common.close} onClick={() => setQuestId(null)}>✕</button>
            </div>
            {computedQuest.completed && <p className="quest-complete-banner">🎉 {t.learn.questComplete}</p>}
            <ul className="quest-task-list">
              {quest.tasks.map((task) => {
                const done = !!progress.events[task.event];
                return (
                  <li key={task.id} className={`quest-task ${done ? "done" : ""}`} data-testid={`quest-task-${task.id}`}>
                    <span className="task-check" aria-hidden="true">{done ? "✓" : "○"}</span>
                    <div className="task-body">
                      <div className="task-title-row">
                        <strong>{task.title[contentLang(lang)]}</strong>
                        <span className="meta-pill warn">+{task.xp} XP</span>
                      </div>
                      <p className="muted small">{task.hint[contentLang(lang)]}</p>
                    </div>
                    {!done && task.action && (
                      <button
                        type="button"
                        className="btn soft small"
                        onClick={() => { setQuestId(null); onAction(task.action!); }}
                        data-testid={`quest-go-${task.event}`}
                      >
                        {t.learn.showMe}
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
            <div className="modal-actions">
              <button type="button" className="btn ghost" onClick={() => setQuestId(null)}>{t.learn.close}</button>
            </div>
          </div>
        </div>
      )}

      {activePath && (
        <div className="modal-backdrop" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) setPathId(null); }}>
          <div ref={pathRef} className="modal clay lesson-modal path-modal" role="dialog" aria-modal="true" aria-labelledby="path-modal-title" data-testid="path-modal" data-path={activePath.id}>
            <div className="modal-head">
              <span className="pill">{activePath.icon} {activePath.title[contentLang(lang)]}</span>
              <button type="button" className="icon-btn" aria-label={t.common.close} onClick={() => setPathId(null)} data-testid="path-close">✕</button>
            </div>
            <div className="path-modal-body">
              <p className="path-goal" data-testid="path-goal"><strong>{t.learn.pathGoal}:</strong> {activePath.goal[contentLang(lang)]}</p>
              <ol className="path-steps" data-testid="path-steps">
                {activePath.steps.map((st, i) => (
                  <li key={i} className="path-step" data-block-type={st.blockType}>
                    <strong>{st.title[contentLang(lang)]}</strong>
                    <p className="muted small">{st.body[contentLang(lang)]}</p>
                  </li>
                ))}
              </ol>
              <div className="path-common">
                <p><strong>⚠️ {t.learn.pathMistake}:</strong> {activePath.commonMistake[contentLang(lang)]}</p>
                <p><strong>🛠 {t.learn.pathSolution}:</strong> {activePath.solution[contentLang(lang)]}</p>
              </div>
              <p className="path-challenge"><strong>🏁 {t.learn.pathChallenge}:</strong> {activePath.challenge[contentLang(lang)]}</p>
              {pathMsg && (
                <p className={`path-check ${pathMsg.ok ? "ok" : "wait"}`} role="status" data-testid="path-check-msg" data-ok={pathMsg.ok ? "1" : "0"}>{pathMsg.text}</p>
              )}
            </div>
            <div className="tour-foot">
              <div className="modal-actions">
                {activePath.templateId && (
                  <button
                    type="button"
                    className="btn soft"
                    data-testid="path-use-template"
                    onClick={() => { const tid = activePath.templateId!; setPathId(null); onUseTemplate(tid); }}
                  >
                    {t.learn.tryPathTemplate}
                  </button>
                )}
                <button type="button" className="btn primary" data-testid="path-check" onClick={() => checkPath(activePath)}>
                  ✅ {t.learn.checkWork}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {lesson && (
        <LessonModal
          t={t}
          lang={lang}
          lesson={lesson}
          slide={slide}
          setSlide={(n) => { setSlide(n); saveLastLesson(lesson.id, n); }}
          onClose={() => setLessonId(null)}
          onFinish={finishLesson}
          onUseTemplate={() => { const tid = lesson.templateId!; finishLesson(); onUseTemplate(tid); }}
          onStartBuilding={() => { finishLesson(); onAction("open-wizard"); }}
        />
      )}
    </div>
  );
}

function LessonModal({
  t,
  lang,
  lesson,
  slide,
  setSlide,
  onClose,
  onFinish,
  onUseTemplate,
  onStartBuilding,
}: {
  t: any;
  lang: Language;
  lesson: Lesson;
  slide: number;
  setSlide: (n: number) => void;
  onClose: () => void;
  onFinish: () => void;
  onUseTemplate: () => void;
  onStartBuilding: () => void;
}) {
  const dialogRef = useRef<HTMLDivElement>(null);
  useModalA11y(dialogRef, onClose);
  const current = lesson.slides[slide];
  const last = slide === lesson.slides.length - 1;
  const mood = last ? "celebrate" : slide % 2 === 0 ? "wave" : "happy";
  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div ref={dialogRef} className="modal clay lesson-modal" role="dialog" aria-modal="true" aria-labelledby="lesson-slide-title" data-testid="lesson-modal">
        <div className="modal-head">
          <span className="pill">{lesson.icon} {lesson.title[contentLang(lang)]}</span>
          <button className="icon-btn" aria-label={t.common.close} onClick={onClose}>✕</button>
        </div>
        <div className="tour-body">
          <Mascot mood={mood as any} size={170} />
          <div className="tour-copy">
            <p className="muted small">{t.learn.slideOf.replace("{n}", String(slide + 1)).replace("{total}", String(lesson.slides.length))}</p>
            <h2 id="lesson-slide-title" data-testid="lesson-slide-title">{current.title[contentLang(lang)]}</h2>
            <p className="tour-text" dir="auto">{current.body[contentLang(lang)]}</p>
            {current.tip && <p className="lesson-tip" dir="auto">💡 {current.tip[contentLang(lang)]}</p>}
          </div>
        </div>
        <div className="tour-foot">
          <div className="dots" aria-hidden="true">
            {lesson.slides.map((_, i) => <span key={i} className={`dot ${i === slide ? "active" : ""}`} />)}
          </div>
          <div className="modal-actions">
            {slide > 0 && (
              <button type="button" className="btn ghost" onClick={() => setSlide(slide - 1)} data-testid="lesson-back">{t.learn.back}</button>
            )}
            {!last ? (
              <button type="button" className="btn primary" onClick={() => setSlide(slide + 1)} data-testid="lesson-next">{t.learn.next}</button>
            ) : (
              <>
                {lesson.templateId ? (
                  <button type="button" className="btn soft" onClick={onUseTemplate} data-testid="lesson-use-template">
                    {t.learn.tryTemplate}
                  </button>
                ) : lesson.id === "first-10-minutes" ? (
                  <button type="button" className="btn soft" onClick={onStartBuilding} data-testid="lesson-start-building">
                    {t.learn.startBuilding}
                  </button>
                ) : null}
                <button type="button" className="btn primary" onClick={onFinish} data-testid="lesson-finish">{t.learn.finish}</button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

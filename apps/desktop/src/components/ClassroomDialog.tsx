import React, { useEffect, useRef, useState } from "react";
import { useModalA11y } from "../a11y";
import type { Language } from "../i18n";
import {
  buildClassroomLink,
  createClassroomKit,
  encodeClassroomKit,
  type ClassroomState,
} from "../../../../packages/core/src/collab";
import type { ProjectIR } from "../../../../packages/core/src/ir";
import { recordQuestEvent } from "../progress";

export function ClassroomDialog({
  t,
  lang,
  project,
  classroom,
  onClassroomChange,
  onClose,
}: {
  t: any;
  lang: Language;
  project: ProjectIR;
  classroom: ClassroomState | null;
  onClassroomChange: (next: ClassroomState | null) => void;
  onClose: () => void;
}) {
  const dialogRef = useRef<HTMLDivElement>(null);
  useModalA11y(dialogRef, onClose);
  const [className, setClassName] = useState(classroom?.kit.className ?? "");
  const [teacher, setTeacher] = useState(classroom?.kit.teacher ?? "");
  const [instructions, setInstructions] = useState(classroom?.kit.instructions ?? "");
  const [tasks, setTasks] = useState((classroom?.kit.tasks ?? []).join("\n"));
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    if (!classroom) return;
    setClassName(classroom.kit.className);
    setTeacher(classroom.kit.teacher);
    setInstructions(classroom.kit.instructions);
    setTasks(classroom.kit.tasks.join("\n"));
  }, [classroom?.kit.id]);

  const create = () => {
    setError("");
    const created = createClassroomKit(project, { className, teacher, instructions, tasks });
    if (!created.ok) {
      setError(t.classroom.errors[created.error] ?? t.classroom.errors.invalid_project);
      return;
    }
    const enc = encodeClassroomKit(created.kit);
    if (!enc.ok) {
      setError(t.classroom.errors[enc.error] ?? t.classroom.errors.invalid_kit);
      return;
    }
    const base = `${location.origin}${location.pathname}`;
    const link = buildClassroomLink(base, enc.token);
    const next: ClassroomState = {
      kit: created.kit,
      link,
      active: classroom?.active ?? false,
      doneTasks: classroom?.doneTasks ?? [],
    };
    onClassroomChange(next);
    recordQuestEvent("share-project");
    setNotice(t.classroom.kitReady);
  };

  const setActive = (active: boolean) => {
    if (!classroom) return;
    onClassroomChange({ ...classroom, active });
  };

  const copy = async () => {
    if (!classroom?.link) return;
    try { await navigator.clipboard?.writeText(classroom.link); } catch { /* ignore */ }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div ref={dialogRef} className="modal clay classroom-dialog" role="dialog" aria-modal="true" aria-labelledby="classroom-title" data-testid="classroom-dialog">
        <div className="modal-head">
          <div>
            <h2 id="classroom-title">🏫 {t.classroom.title}</h2>
            <p className="muted">{t.classroom.subtitle}</p>
          </div>
          <button className="icon-btn" aria-label={t.classroom.close} onClick={onClose} data-testid="classroom-close">✕</button>
        </div>

        <div className="classroom-form">
          <label className="field-label" htmlFor="classroom-class">{t.classroom.classLabel}</label>
          <input id="classroom-class" className="text-input" data-testid="classroom-class-input" value={className} onChange={(e) => { setClassName(e.target.value); setError(""); }} placeholder={t.classroom.classPlaceholder} maxLength={60} dir="auto" />
          <label className="field-label" htmlFor="classroom-teacher">{t.classroom.teacherLabel}</label>
          <input id="classroom-teacher" className="text-input" data-testid="classroom-teacher-input" value={teacher} onChange={(e) => setTeacher(e.target.value)} placeholder={t.classroom.teacherPlaceholder} maxLength={60} dir="auto" />
          <label className="field-label" htmlFor="classroom-instructions">{t.classroom.instructionsLabel}</label>
          <textarea id="classroom-instructions" className="text-input" data-testid="classroom-instructions-input" value={instructions} onChange={(e) => setInstructions(e.target.value)} placeholder={t.classroom.instructionsPlaceholder} rows={2} maxLength={2000} dir="auto" />
          <label className="field-label" htmlFor="classroom-tasks">{t.classroom.tasksLabel}</label>
          <textarea id="classroom-tasks" className="text-input" data-testid="classroom-tasks-input" value={tasks} onChange={(e) => setTasks(e.target.value)} placeholder={t.classroom.tasksPlaceholder} rows={3} dir="auto" />
          {error && <p className="field-error" role="alert" data-testid="classroom-error">{error}</p>}
          <div className="row-gap">
            <button type="button" className="btn primary small" data-testid="classroom-create" onClick={create}>🏫 {t.classroom.create}</button>
            {classroom && (
              <>
                <button type="button" className="btn soft small" data-testid="classroom-copy" onClick={() => { void copy(); }}>
                  {copied ? "✓ " + t.classroom.copied : "📋 " + t.classroom.copy}
                </button>
                {classroom.active ? (
                  <button type="button" className="btn danger-ghost small" data-testid="classroom-stop" onClick={() => setActive(false)}>
                    ■ {t.classroom.stop}
                  </button>
                ) : (
                  <button type="button" className="btn primary small" data-testid="classroom-start" onClick={() => setActive(true)}>
                    ▶ {t.classroom.start}
                  </button>
                )}
              </>
            )}
          </div>
          {notice && <p className="muted small" role="status" data-testid="classroom-notice">✓ {notice}</p>}
          {classroom && (
            <>
              <label className="field-label" htmlFor="classroom-link">{t.classroom.linkTitle}</label>
              <textarea id="classroom-link" className="text-input share-link-box" data-testid="classroom-link" value={classroom.link} readOnly rows={3} dir="ltr" />
              {classroom.active && <span className="meta-pill" data-testid="classroom-active-badge">🏫 {t.classroom.activeBadge}</span>}
            </>
          )}
        </div>

        <div className="modal-actions">
          <button type="button" className="btn ghost" onClick={onClose} data-testid="classroom-close-bottom">{t.classroom.close}</button>
        </div>
      </div>
    </div>
  );
}

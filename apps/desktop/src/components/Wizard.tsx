import React, { useRef, useState } from "react";
import type { Language } from "../i18n";
import { useModalA11y } from "../a11y";
import { STARTERS, type ProjectSummary, type StarterId } from "../types";
import { validateProjectName } from "../../../../packages/core/src/projectName";

export interface WizardProps {
  t: any;
  lang: Language;
  existingNames: string[];
  onCancel: () => void;
  onCreate: (name: string, starter: StarterId) => ProjectSummary;
  onOpenWorkspace: (p: ProjectSummary) => void;
  onBackHome: () => void;
}

export function Wizard({ t, lang, existingNames, onCancel, onCreate, onOpenWorkspace, onBackHome }: WizardProps) {
  const [name, setName] = useState("");
  const [starter, setStarter] = useState<StarterId>("hello");
  const [touched, setTouched] = useState(false);
  const [created, setCreated] = useState<ProjectSummary | null>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  useModalA11y(dialogRef, onCancel);

  const check = validateProjectName(name, existingNames);
  const showError = touched && !check.ok && name.trim().length > 0 || touched && check.code === "empty";

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setTouched(true);
    if (!check.ok) return;
    const project = onCreate(check.value, starter);
    setCreated(project);
  };

  const starterName = (id: StarterId) => t.starters[id].name;

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) onCancel(); }}>
      <div ref={dialogRef} className="modal clay wizard" role="dialog" aria-modal="true" aria-labelledby="wizard-title" data-testid="wizard">
        {!created ? (
          <form onSubmit={submit} noValidate>
            <div className="modal-head">
              <div>
                <h2 id="wizard-title">{t.wizard.title}</h2>
                <p className="muted">{t.wizard.subtitle}</p>
              </div>
              <button type="button" className="icon-btn" aria-label={t.common.close} onClick={onCancel}>✕</button>
            </div>

            <label className="field-label" htmlFor="project-name">{t.wizard.nameLabel}</label>
            <input
              id="project-name"
              data-testid="wizard-name"
              className={`text-input ${showError ? "invalid" : ""}`}
              value={name}
              autoFocus
              maxLength={80}
              placeholder={t.wizard.namePlaceholder}
              onChange={(e) => setName(e.target.value)}
              onBlur={() => setTouched(true)}
              aria-invalid={showError}
              aria-describedby="project-name-help"
            />
            {showError ? (
              <p className="field-error" role="alert" data-testid="wizard-error">{t.wizard.errors[check.code!]}</p>
            ) : (
              <p id="project-name-help" className="field-hint">{t.wizard.nameHint}</p>
            )}

            <p className="field-label" id="starter-label">{t.wizard.starterLabel}</p>
            <div className="starter-grid" role="radiogroup" aria-labelledby="starter-label">
              {STARTERS.map((s) => (
                <button
                  type="button"
                  key={s.id}
                  role="radio"
                  aria-checked={starter === s.id}
                  data-testid={`starter-${s.id}`}
                  className={`starter-card ${starter === s.id ? "selected" : ""}`}
                  onClick={() => setStarter(s.id)}
                  style={{ ["--card-color" as any]: s.color }}
                >
                  <span className="starter-emoji" aria-hidden="true">{s.emoji}</span>
                  <span className="starter-name">{starterName(s.id)}</span>
                  <span className="starter-desc">{t.starters[s.id].desc}</span>
                </button>
              ))}
            </div>

            <div className="modal-actions">
              <button type="button" className="btn ghost" onClick={onCancel}>{t.wizard.cancel}</button>
              <button type="submit" className="btn primary" data-testid="wizard-create">{t.wizard.create}</button>
            </div>
          </form>
        ) : (
          <div className="wizard-success" data-testid="wizard-done">
            <Confetti />
            <div className="success-emoji" aria-hidden="true">🎉</div>
            <h2>{t.wizard.successTitle}</h2>
            <p className="muted">
              {t.wizard.successBody.replace("{name}", created.name).replace("{starter}", starterName(created.starter))}
            </p>
            <div className="modal-actions center">
              <button type="button" className="btn ghost" onClick={onBackHome}>{t.wizard.backHome}</button>
              <button
                type="button"
                className="btn primary"
                data-testid="wizard-open-workspace"
                onClick={() => onOpenWorkspace(created)}
              >
                {t.wizard.openWorkspace}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export function Confetti() {
  const pieces = Array.from({ length: 22 }, (_, i) => i);
  const colors = ["var(--brand)", "var(--mint)", "var(--sun)", "var(--fam-io)", "var(--fam-definitions)"];
  return (
    <div className="confetti" aria-hidden="true">
      {pieces.map((i) => (
        <span
          key={i}
          style={{
            left: `${(i * 37) % 100}%`,
            background: colors[i % colors.length],
            animationDelay: `${(i % 7) * 0.08}s`,
            animationDuration: `${1.1 + (i % 5) * 0.18}s`,
          }}
        />
      ))}
    </div>
  );
}

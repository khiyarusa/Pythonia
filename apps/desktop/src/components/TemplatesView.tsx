import React, { useMemo, useRef, useState } from "react";
import { useModalA11y } from "../a11y";
import { contentLang, type Language } from "../i18n";
import {
  TEMPLATES,
  instantiateTemplate,
  listTemplates,
  templateCategoryName,
  templateLevelName,
  type TemplateCategory,
  type TemplateSummary,
} from "../../../../packages/core/src/templates";
import { generateProjectFiles } from "../../../../packages/core/src/codegen";
import { Mascot } from "./Mascot";
import { TemplateWizard } from "./TemplateWizard";
import type { CustomizeOptions } from "../../../../packages/core/src/customize";

const CATEGORY_ORDER: Array<"all" | TemplateCategory> = ["all", "start", "cli", "game", "data", "web", "bot", "automation", "ai"];

const CATEGORY_COLOURS: Record<TemplateCategory, string> = {
  start: "var(--fam-data)",
  cli: "var(--fam-definitions)",
  web: "var(--fam-structure)",
  bot: "var(--fam-io)",
  data: "var(--fam-text)",
  game: "var(--fam-flow)",
  automation: "var(--fam-advanced)",
  ai: "var(--mint)",
};

function previewFiles(id: string): Array<{ path: string; content: string }> {
  const project = instantiateTemplate(id);
  if (!project) return [];
  return generateProjectFiles(project).map((f) => ({ path: f.path, content: f.content }));
}

export function TemplatesView({
  t,
  lang,
  onUse,
}: {
  t: any;
  lang: Language;
  onUse: (templateId: string, options?: CustomizeOptions) => void;
}) {
  const templates = useMemo(() => listTemplates(), []);
  const [category, setCategory] = useState<"all" | TemplateCategory>("all");
  const [detail, setDetail] = useState<TemplateSummary | null>(null);
  const [tourTpl, setTourTpl] = useState<TemplateSummary | null>(null);
  const [tourStep, setTourStep] = useState(0);
  const [wizardTpl, setWizardTpl] = useState<TemplateSummary | null>(null);

  const filtered = category === "all" ? templates : templates.filter((x) => x.category === category);

  const startTour = (tpl: TemplateSummary) => {
    setDetail(null);
    setTourTpl(tpl);
    setTourStep(0);
  };

  return (
    <div className="page templates-page" data-testid="templates-view">
      <div className="page-head">
        <h1>{t.templates.title}</h1>
        <p className="muted page-subtitle">{t.templates.subtitle}</p>
      </div>

      <div className="filter-row" role="tablist" aria-label={t.templates.title}>
        {CATEGORY_ORDER.map((c) => (
          <button
            key={c}
            role="tab"
            aria-selected={category === c}
            className={`filter-chip ${category === c ? "active" : ""}`}
            data-testid={`template-filter-${c}`}
            onClick={() => setCategory(c)}
          >
            {c === "all" ? t.templates.all : templateCategoryName(c, contentLang(lang))}
          </button>
        ))}
      </div>

      <div className="template-grid">
        {filtered.map((tpl) => (
          <article key={tpl.id} className="template-card clay" data-testid={`template-card-${tpl.id}`}>
            <div className="template-card-top">
              <span className="template-icon" style={{ background: CATEGORY_COLOURS[tpl.category] }} aria-hidden="true">{tpl.icon}</span>
              <div className="template-card-title">
                <span className="template-cat">{templateCategoryName(tpl.category, contentLang(lang))}</span>
                <h3>{tpl.name[contentLang(lang)]}</h3>
              </div>
            </div>
            <p className="muted template-desc">{tpl.desc[contentLang(lang)]}</p>
            <div className="template-meta">
              <span className="meta-pill">{templateLevelName(tpl.level, contentLang(lang))}</span>
              <span className="meta-pill">⏱ {t.templates.minutes.replace("{n}", String(tpl.minutes))}</span>
              {tpl.dependencies.length > 0 && <span className="meta-pill warn">📦 {tpl.dependencies.length}</span>}
            </div>
            <div className="template-tags">
              {tpl.tags.slice(0, 4).map((tag) => <span key={tag} className="tag">{tag}</span>)}
            </div>
            <div className="template-actions">
              <button type="button" className="btn ghost small" onClick={() => setDetail(tpl)} data-testid={`template-details-${tpl.id}`}>
                👀 {t.templates.details}
              </button>
              <button type="button" className="btn soft small" onClick={() => startTour(tpl)} data-testid={`template-tour-${tpl.id}`}>
                🎬 {t.templates.tour}
              </button>
              <button type="button" className="btn primary small" onClick={() => setWizardTpl(tpl)} data-testid={`template-use-${tpl.id}`}>
                ✨ {t.templates.use}
              </button>
            </div>
          </article>
        ))}
      </div>

      {detail && (
        <TemplateDetail
          t={t}
          lang={lang}
          tpl={detail}
          onClose={() => setDetail(null)}
          onTour={() => startTour(detail)}
          onUse={() => { setDetail(null); setWizardTpl(detail); }}
        />
      )}

      {tourTpl && (
        <TemplateTour
          t={t}
          lang={lang}
          tpl={tourTpl}
          step={tourStep}
          onStep={setTourStep}
          onClose={() => setTourTpl(null)}
          onFinish={() => { const tpl = tourTpl; setTourTpl(null); setWizardTpl(tpl); }}
        />
      )}

      {wizardTpl && (
        <TemplateWizard
          t={t}
          lang={lang}
          tpl={wizardTpl}
          onCancel={() => setWizardTpl(null)}
          onCreate={(options) => { const id = wizardTpl.id; setWizardTpl(null); onUse(id, options); }}
        />
      )}
    </div>
  );
}

function TemplateDetail({
  t,
  lang,
  tpl,
  onClose,
  onTour,
  onUse,
}: {
  t: any;
  lang: Language;
  tpl: TemplateSummary;
  onClose: () => void;
  onTour: () => void;
  onUse: () => void;
}) {
  const files = useMemo(() => previewFiles(tpl.id), [tpl.id]);
  const [selectedPath, setSelectedPath] = useState(files[0]?.path ?? "");
  const selected = files.find((f) => f.path === selectedPath) ?? files[0];
  const dialogRef = useRef<HTMLDivElement>(null);
  useModalA11y(dialogRef, onClose);

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div ref={dialogRef} className="modal clay template-detail" role="dialog" aria-modal="true" aria-labelledby="template-detail-title" data-testid="template-detail">
        <div className="modal-head">
          <div className="row-gap">
            <span className="template-icon small" style={{ background: CATEGORY_COLOURS[tpl.category] }} aria-hidden="true">{tpl.icon}</span>
            <div>
              <h2 id="template-detail-title">{tpl.name[contentLang(lang)]}</h2>
              <p className="muted small">{tpl.desc[contentLang(lang)]}</p>
            </div>
          </div>
          <button className="icon-btn" aria-label={t.common.close} onClick={onClose} data-testid="template-detail-close">✕</button>
        </div>

        <div className="detail-meta-row">
          <span className="meta-pill">{templateCategoryName(tpl.category, contentLang(lang))}</span>
          <span className="meta-pill">{templateLevelName(tpl.level, contentLang(lang))}</span>
          <span className="meta-pill">⏱ {t.templates.minutes.replace("{n}", String(tpl.minutes))}</span>
          {tpl.dependencies.length > 0 ? (
            tpl.dependencies.map((d) => <span key={d} className="meta-pill warn" dir="ltr">📦 {d}</span>)
          ) : (
            <span className="meta-pill">{t.templates.noDeps}</span>
          )}
        </div>

        <div className="detail-grid">
          <div>
            <h3>{t.templates.files}</h3>
            <ul className="detail-file-list">
              {files.map((f) => (
                <li key={f.path}>
                  <button
                    type="button"
                    className={`export-file-row ${selected?.path === f.path ? "selected" : ""}`}
                    onClick={() => setSelectedPath(f.path)}
                    data-testid="template-file-row"
                    data-path={f.path}
                  >
                    <span aria-hidden="true">📄</span>
                    <span className="export-file-path" dir="ltr">{f.path}</span>
                  </button>
                </li>
              ))}
            </ul>
            <h3>{t.templates.steps}</h3>
            <ol className="detail-tour-list">
              {tpl.tour.map((s, i) => (
                <li key={i}>
                  <strong>{s.title[contentLang(lang)]}</strong>
                  <p className="muted small">{s.body[contentLang(lang)]}</p>
                </li>
              ))}
            </ol>
          </div>
          <div>
            <h3>{t.templates.code}</h3>
            <pre className="export-code template-code-preview" dir="ltr" data-testid="template-code-preview">
              {selected?.content || ""}
            </pre>
          </div>
        </div>

        <div className="modal-actions">
          <button type="button" className="btn ghost" onClick={onClose}>{t.templates.close}</button>
          <button type="button" className="btn soft" onClick={onTour} data-testid="detail-tour">🎬 {t.templates.startTour}</button>
          <button type="button" className="btn primary" onClick={onUse} data-testid="detail-use">✨ {t.templates.use}</button>
        </div>
      </div>
    </div>
  );
}

function TemplateTour({
  t,
  lang,
  tpl,
  step,
  onStep,
  onClose,
  onFinish,
}: {
  t: any;
  lang: Language;
  tpl: TemplateSummary;
  step: number;
  onStep: (n: number) => void;
  onClose: () => void;
  onFinish: () => void;
}) {
  const dialogRef = useRef<HTMLDivElement>(null);
  useModalA11y(dialogRef, onClose);
  const current = tpl.tour[step];
  const last = step === tpl.tour.length - 1;
  const mood = last ? "celebrate" : step % 2 === 0 ? "wave" : "happy";
  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div ref={dialogRef} className="modal clay tour template-tour-modal" role="dialog" aria-modal="true" aria-labelledby="tpl-tour-title" data-testid="template-tour-modal">
        <div className="modal-head">
          <span className="pill">{t.templates.tourOf.replace("{name}", tpl.name[contentLang(lang)])}</span>
          <button className="icon-btn" aria-label={t.common.close} onClick={onClose}>✕</button>
        </div>
        <div className="tour-body">
          <Mascot mood={mood as any} size={180} />
          <div className="tour-copy">
            <p className="muted small">{t.templates.step.replace("{n}", String(step + 1)).replace("{total}", String(tpl.tour.length))}</p>
            <h2 id="tpl-tour-title">{current.title[contentLang(lang)]}</h2>
            <p className="tour-text" dir="auto">{current.body[contentLang(lang)]}</p>
          </div>
        </div>
        <div className="tour-foot">
          <div className="dots" aria-hidden="true">
            {tpl.tour.map((_, i) => <span key={i} className={`dot ${i === step ? "active" : ""}`} />)}
          </div>
          <div className="modal-actions">
            {step > 0 && (
              <button type="button" className="btn ghost" onClick={() => onStep(step - 1)} data-testid="template-tour-back">{t.templates.back}</button>
            )}
            {!last ? (
              <button type="button" className="btn primary" onClick={() => onStep(step + 1)} data-testid="template-tour-next">{t.templates.next}</button>
            ) : (
              <button type="button" className="btn primary" onClick={onFinish} data-testid="template-tour-finish">{t.templates.finish}</button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

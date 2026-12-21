import React from "react";
import type { Language } from "../i18n";
import { Mascot } from "./Mascot";
import { STARTERS, type ProjectSummary } from "../types";

export function formatWhen(iso: string, lang: Language): string {
  try {
    const d = new Date(iso);
    return new Intl.DateTimeFormat(lang === "fa" ? "fa-IR" : lang === "es" ? "es-ES" : "en-US", { month: "short", day: "numeric" }).format(d);
  } catch {
    return iso.slice(0, 10);
  }
}

export function Home({
  t,
  lang,
  projects,
  onStart,
  onTour,
  onImport,
  onOpen,
  onDelete,
  onOpenWorkspace,
}: {
  t: any;
  lang: Language;
  projects: ProjectSummary[];
  onStart: () => void;
  onTour: () => void;
  onImport: () => void;
  onOpen: (p: ProjectSummary) => void;
  onDelete: (id: string) => void;
  onOpenWorkspace: (p: ProjectSummary) => void;
}) {
  const [confirming, setConfirming] = React.useState<string | null>(null);
  const starterInfo = (id: string) => STARTERS.find((s) => s.id === id) ?? STARTERS[0];

  return (
    <div className="home">
      <section className="hero">
        <div className="hero-copy">
          <p className="eyebrow">{t.hero.eyebrow}</p>
          <h1>{t.hero.title}</h1>
          <p className="subtitle">{t.hero.subtitle}</p>
          <div className="cta-row">
            <button className="btn primary" data-testid="start-building" onClick={onStart}>
              ✨ {t.hero.start}
            </button>
            {projects.length > 0 && (
              <button className="btn ghost" onClick={() => onOpen(projects[0])}>
                ▶ {t.hero.continue}
              </button>
            )}
            <button className="btn ghost" data-testid="import-open" onClick={onImport}>
              📥 {t.hero.open}
            </button>
            <button className="btn soft" data-testid="open-tour" onClick={onTour}>
              🎬 {t.hero.tour}
            </button>
          </div>
        </div>
        <div className="hero-art">
          <Mascot mood={projects.length ? "happy" : "wave"} message={projects.length ? t.mascot.happy : t.mascot.wave} size={240} />
        </div>
      </section>

      <section className="home-section" aria-labelledby="projects-title">
        <div className="section-head">
          <h2 id="projects-title">{t.home.projectsTitle}</h2>
          <span className="count-badge">{projects.length}</span>
        </div>
        {projects.length === 0 ? (
          <div className="empty-state clay" data-testid="projects-empty">
            <span className="empty-emoji" aria-hidden="true">🧸</span>
            <p>{t.home.projectsEmpty}</p>
            <button className="btn primary" onClick={onStart}>{t.home.projectsEmptyCta}</button>
          </div>
        ) : (
          <div className="project-grid" data-testid="projects-grid">
            {projects.map((p) => {
              const info = starterInfo(p.starter);
              return (
                <article key={p.id} className="project-card clay" data-testid={`project-card-${p.name}`}>
                  <div className="project-card-top">
                    <span className="project-emoji" style={{ background: info.color }} aria-hidden="true">{info.emoji}</span>
                    <div>
                      <h3 dir="auto">{p.name}</h3>
                      <p className="muted small">{t.home.projectMeta.replace("{starter}", t.starters[p.starter]?.name ?? p.starter)}</p>
                    </div>
                  </div>
                  <p className="muted small">{t.home.updated.replace("{when}", formatWhen(p.updatedAt, lang))}</p>
                  <div className="project-card-actions">
                    <button className="btn primary small" onClick={() => onOpen(p)}>{t.home.openProject}</button>
                    {confirming === p.id ? (
                      <>
                        <button
                          className="btn danger small"
                          data-testid="confirm-delete"
                          onClick={() => { onDelete(p.id); setConfirming(null); }}
                        >
                          {t.common.confirm}
                        </button>
                        <button className="btn ghost small" onClick={() => setConfirming(null)}>{t.common.cancel}</button>
                      </>
                    ) : (
                      <button className="btn ghost small" onClick={() => setConfirming(p.id)}>{t.home.deleteProject}</button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      <section className="home-section" aria-labelledby="steps-title">
        <div className="section-head">
          <h2 id="steps-title">{t.home.stepsTitle}</h2>
        </div>
        <ol className="steps-grid">
          {[1, 2, 3].map((n) => {
            const done = n === 1 ? projects.length > 0 : false;
            return (
              <li key={n} className={`step-card clay ${done ? "done" : ""}`}>
                <span className="step-check" aria-hidden="true">{done ? "✓" : n}</span>
                <h3>{t.home[`step${n}Title`]}</h3>
                <p className="muted">{t.home[`step${n}Body`]}</p>
              </li>
            );
          })}
        </ol>
      </section>
    </div>
  );
}

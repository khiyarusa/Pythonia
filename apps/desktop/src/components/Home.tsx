import React, { useEffect, useState } from "react";
import type { Language } from "../i18n";
import { Mascot } from "./Mascot";
import { STARTERS, type ProjectSummary } from "../types";
import { formatDate } from "../../../../packages/core/src/locale";

export function formatWhen(iso: string, lang: Language): string {
  return formatDate(iso, lang, { month: "short", day: "numeric" });
}

export function Home({
  t,
  lang,
  projects,
  onStart,
  onImport,
  onLearn,
  onOpen,
  onDelete,
  onTemplates,
  onGallery,
  onTour,
  onOpenWorkspace,
}: {
  t: any;
  lang: Language;
  projects: ProjectSummary[];
  onStart: () => void;
  onImport: () => void;
  onLearn: () => void;
  onOpen: (p: ProjectSummary) => void;
  onDelete: (id: string) => void;
  onTemplates?: () => void;
  onGallery?: () => void;
  onTour?: () => void;
  onOpenWorkspace?: (p: ProjectSummary) => void;
}) {
  const [confirming, setConfirming] = useState<string | null>(null);
  const starterInfo = (id: string) => STARTERS.find((s) => s.id === id) ?? STARTERS[0];
  const latest = React.useMemo(() => {
    if (!projects.length) return null;
    return [...projects].sort((a, b) => (b.updatedAt || "").localeCompare(a.updatedAt || ""))[0] ?? null;
  }, [projects]);

  return (
    <div className="home home-calm" data-testid="home-screen" data-mobile-home="1">
      <section className="hero hero-calm">
        <div className="hero-copy">
          <p className="eyebrow">{t.hero.eyebrow}</p>
          <h1>{t.hero.title}</h1>
          <p className="subtitle">{t.home.chooseHint}</p>
          <div className="choice-row" role="group" aria-label={t.home.chooseHint}>
            <button className="choice-card primary-choice" data-testid="start-building" onClick={onStart}>
              <span className="choice-emoji" aria-hidden="true">✨</span>
              <span>
                <strong>{t.home.newProject}</strong>
                <small>{t.home.newProjectHint}</small>
              </span>
            </button>
            {latest ? (
              <button className="choice-card" data-testid="home-continue" onClick={() => onOpen(latest)}>
                <span className="choice-emoji" aria-hidden="true">▶️</span>
                <span>
                  <strong>{t.home.continueProject}</strong>
                  <small>{t.home.continueHint.replace("{name}", latest.name)}</small>
                </span>
              </button>
            ) : (
              <button className="choice-card" data-testid="import-open" onClick={onImport}>
                <span className="choice-emoji" aria-hidden="true">📂</span>
                <span>
                  <strong>{t.home.openProjectChoice}</strong>
                  <small>{t.home.openProjectHint}</small>
                </span>
              </button>
            )}
            <button className="choice-card" data-testid="home-learn" onClick={onLearn}>
              <span className="choice-emoji" aria-hidden="true">🎓</span>
              <span>
                <strong>{t.home.learn}</strong>
                <small>{t.home.learnHint}</small>
              </span>
            </button>
          </div>
          <details className="home-more" data-testid="home-more">
            <summary className="link-btn home-more-toggle" data-testid="home-more-toggle">⋯ {t.home.moreOptions}</summary>
            <div className="home-more-panel clay">
              <p className="muted small">{t.home.moreHint}</p>
              <div className="home-more-grid">
                {latest && (
                  <button type="button" className="btn ghost small" data-testid="import-open" onClick={onImport}>
                    📂 {t.home.openProjectChoice}
                  </button>
                )}
                {onTemplates && (
                  <button type="button" className="btn ghost small" data-testid="home-templates" onClick={onTemplates}>
                    🧩 {t.home.templatesChoice}
                  </button>
                )}
                {onGallery && (
                  <button type="button" className="btn ghost small" data-testid="home-gallery" onClick={onGallery}>
                    🖼 {t.home.galleryChoice}
                  </button>
                )}
              </div>
              {projects.length > 0 && (
                <div className="home-all-projects">
                  <h2>{t.home.allProjects} <span className="count-badge">{projects.length}</span></h2>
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
                            <button className="btn primary small" data-testid="open-project" onClick={() => onOpen(p)}>{t.home.openProject}</button>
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
                </div>
              )}
              <p className="muted small home-share-note">🔒 {t.home.shareNote}</p>
            </div>
          </details>
        </div>
        <div className="hero-art">
          <Mascot mood={projects.length ? "happy" : "wave"} message={projects.length ? t.mascot.happy : t.mascot.wave} size={200} />
        </div>
      </section>

      {projects.length === 0 && (
        <section className="home-section" aria-labelledby="projects-title">
          <div className="empty-state calm-empty" data-testid="projects-empty">
            <span className="empty-emoji" aria-hidden="true">🧸</span>
            <p className="muted">{t.home.emptyHint}</p>
          </div>
        </section>
      )}
    </div>
  );
}

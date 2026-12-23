import React, { useMemo, useRef, useState } from "react";
import type { Language } from "../i18n";
import { useModalA11y } from "../a11y";
import type { TemplateSummary } from "../../../../packages/core/src/templates";
import { THEMES, customizeProject, type CustomizeOptions } from "../../../../packages/core/src/customize";
import { generateProjectFiles } from "../../../../packages/core/src/codegen";

export function TemplateWizard({
  t,
  lang,
  tpl,
  onCancel,
  onCreate,
}: {
  t: any;
  lang: Language;
  tpl: TemplateSummary;
  onCancel: () => void;
  onCreate: (options: CustomizeOptions) => void;
}) {
  const fa = lang === "fa";
  const dialogRef = useRef<HTMLDivElement>(null);
  useModalA11y(dialogRef, onCancel);
  const [name, setName] = useState(tpl.name[fa ? "fa" : "en"]);
  const [title, setTitle] = useState("");
  const [headline, setHeadline] = useState("");
  const [theme, setTheme] = useState<string>("sunset");
  const [token, setToken] = useState("");
  const isBot = tpl.id.includes("telegram") || tpl.id.includes("bot") || tpl.category === "bot";
  const hasTitle = ["simple-website", "game-2d", "weather-dashboard", "telegram-bot", "web-api"].includes(tpl.id);

  const options: CustomizeOptions = useMemo(() => ({
    name: name.trim() || undefined,
    title: title.trim() || undefined,
    headline: headline.trim() || undefined,
    theme,
    token: isBot ? token.trim() : undefined,
  }), [name, title, headline, theme, token, isBot]);

  const result = useMemo(() => customizeProject(tpl.id, options), [tpl.id, options]);
  const files = useMemo(() => (result.ok && result.project ? generateProjectFiles(result.project) : []), [result]);
  const firstFile = files[0];

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) onCancel(); }}>
      <div ref={dialogRef} className="modal clay template-wizard" role="dialog" aria-modal="true" aria-labelledby="template-wizard-title" data-testid="template-wizard">
        <div className="modal-head">
          <div className="row-gap">
            <span className="template-icon small" aria-hidden="true">{tpl.icon}</span>
            <div>
              <h2 id="template-wizard-title">{t.v4template.wizardTitle.replace("{name}", tpl.name[fa ? "fa" : "en"])}</h2>
              <p className="muted small">{t.v4template.wizardHint}</p>
            </div>
          </div>
          <button type="button" className="icon-btn" aria-label={t.common.close} onClick={onCancel} data-testid="template-wizard-cancel">✕</button>
        </div>
        <div className="wizard-grid">
          <div className="wizard-fields">
            <label className="field-label" htmlFor="tpl-name">{t.v4template.nameLabel}</label>
            <input id="tpl-name" className="text-input" data-testid="template-wizard-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} dir="auto" />
            {hasTitle && (
              <>
                <label className="field-label" htmlFor="tpl-title">{t.v4template.titleLabel}</label>
                <input id="tpl-title" className="text-input" data-testid="template-wizard-title-input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder={t.v4template.titlePlaceholder} maxLength={80} dir="auto" />
              </>
            )}
            {tpl.id === "simple-website" && (
              <>
                <label className="field-label" htmlFor="tpl-headline">{t.v4template.headlineLabel}</label>
                <input id="tpl-headline" className="text-input" data-testid="template-wizard-headline" value={headline} onChange={(e) => setHeadline(e.target.value)} placeholder={t.v4template.headlinePlaceholder} maxLength={120} dir="auto" />
              </>
            )}
            <span className="field-label">{t.v4template.themeLabel}</span>
            <div className="theme-picks" role="group" aria-label={t.v4template.themeLabel}>
              {THEMES.map((th) => (
                <button
                  type="button"
                  key={th}
                  className={`theme-pick theme-${th} ${theme === th ? "active" : ""}`}
                  data-testid={`template-wizard-theme-${th}`}
                  aria-pressed={theme === th}
                  onClick={() => setTheme(th)}
                >
                  <span className="theme-swatch" aria-hidden="true" /> {t.v4template.themes[th]}
                </button>
              ))}
            </div>
            {isBot && (
              <>
                <label className="field-label" htmlFor="tpl-token">{t.v4template.tokenLabel}</label>
                <input id="tpl-token" className="text-input" data-testid="template-wizard-token" value={token} onChange={(e) => setToken(e.target.value)} placeholder="123456:ABC…" dir="ltr" autoComplete="off" spellCheck={false} />
                <p className="muted small">{t.v4template.tokenHint}</p>
              </>
            )}
            {!result.ok && <p className="field-error" role="alert" data-testid="template-wizard-error">{result.error === "bad_token" ? t.v4template.badToken : t.v4template.badTheme}</p>}
            <p className="muted small">{t.v4template.oneClickHint}</p>
          </div>
          <div className="wizard-preview">
            <h3>👀 {t.v4template.previewTitle}</h3>
            <div className="preview-chips">
              <span className="meta-pill">📛 {name || tpl.name[fa ? "fa" : "en"]}</span>
              {hasTitle && <span className="meta-pill">🏷️ {title || t.v4template.defaultTitle}</span>}
              <span className={`meta-pill theme-chip theme-${theme}`}>🎨 {t.v4template.themes[theme as keyof typeof t.v4template.themes]}</span>
              {isBot && <span className="meta-pill">🔐 {token ? t.v4template.tokenReady : t.v4template.tokenOptional}</span>}
            </div>
            {firstFile && (
              <>
                <p className="muted small" dir="ltr">📄 {firstFile.path}</p>
                <pre className="export-code template-wizard-code" dir="ltr" data-testid="template-wizard-preview">{firstFile.content.slice(0, 1600)}</pre>
              </>
            )}
          </div>
        </div>
        <div className="modal-actions">
          <button type="button" className="btn ghost" onClick={onCancel}>{t.common.cancel}</button>
          <button type="button" className="btn primary" data-testid="template-wizard-create" disabled={!result.ok} onClick={() => onCreate(options)}>
            ✨ {t.v4template.createOpen}
          </button>
        </div>
      </div>
    </div>
  );
}

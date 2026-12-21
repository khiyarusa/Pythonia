import React from "react";

export function Settings({
  t,
  lang,
  theme,
  calm,
  onSetLang,
  onSetTheme,
  onSetCalm,
  onReplayTour,
  onResetProjects,
}: {
  t: any;
  lang: "en" | "fa";
  theme: "light" | "dark";
  calm: boolean;
  onSetLang: (l: "en" | "fa") => void;
  onSetTheme: (th: "light" | "dark") => void;
  onSetCalm: (c: boolean) => void;
  onReplayTour: () => void;
  onResetProjects: () => void;
}) {
  const [reset, setReset] = React.useState(false);
  return (
    <main className="page narrow">
      <div className="page-head">
        <h1>{t.settings.title}</h1>
      </div>
      <div className="settings-grid">
        <section className="setting-card clay">
          <h2>{t.settings.language}</h2>
          <div className="segmented">
            <button className={lang === "en" ? "active" : ""} onClick={() => onSetLang("en")}>English</button>
            <button className={lang === "fa" ? "active" : ""} onClick={() => onSetLang("fa")}>فارسی</button>
          </div>
        </section>
        <section className="setting-card clay">
          <h2>{t.settings.theme}</h2>
          <div className="segmented">
            <button className={theme === "light" ? "active" : ""} onClick={() => onSetTheme("light")}>☀️ {t.settings.themeLight}</button>
            <button className={theme === "dark" ? "active" : ""} onClick={() => onSetTheme("dark")}>🌙 {t.settings.themeDark}</button>
          </div>
        </section>
        <section className="setting-card clay">
          <h2>{t.settings.motion}</h2>
          <div className="segmented">
            <button className={!calm ? "active" : ""} onClick={() => onSetCalm(false)}>🌸 {t.settings.motionFull}</button>
            <button className={calm ? "active" : ""} onClick={() => onSetCalm(true)}>🐢 {t.settings.motionCalm}</button>
          </div>
        </section>
        <section className="setting-card clay">
          <h2>{t.settings.dataTitle}</h2>
          <p className="muted">{t.settings.dataBody}</p>
          <div className="setting-row">
            <button className="btn ghost" onClick={onReplayTour}>🎬 {t.settings.replayTour}</button>
            {reset ? (
              <div className="row-gap">
                <button className="btn danger" onClick={() => { onResetProjects(); setReset(false); }}>{t.common.confirm}</button>
                <button className="btn ghost" onClick={() => setReset(false)}>{t.common.cancel}</button>
              </div>
            ) : (
              <button className="btn danger-ghost" onClick={() => setReset(true)}>{t.settings.resetProjects}</button>
            )}
          </div>
        </section>
      </div>
    </main>
  );
}

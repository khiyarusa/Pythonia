import React, { useEffect, useRef, useState } from "react";
import { contentLang, type Language } from "../i18n";
import { GlossaryTip } from "./GlossaryTip";
import { PrerequisitesPanel } from "./PrerequisitesPanel";
import {
  checkForUpdate,
  parseUpdateManifest,
  verifyUpdateFile,
  verifyUpdateManifestSignature,
  type UpdateCheckResult,
  type UpdatePlatform,
} from "../../../../packages/core/src/updater";
import { UPDATE_PUBLIC_KEY_JWK } from "../../../../packages/core/src/update-signatures";
import { APP_VERSION } from "../../../../packages/core/src/health";

const DEFAULT_UPDATE_URL = "https://github.com/khiyarusa/pythonia/releases/latest/download/update.json";

function detectPlatform(): UpdatePlatform {
  try {
    const ua = (navigator.userAgent || "").toLowerCase();
    if (ua.includes("win")) return "windows";
    if (ua.includes("mac") || ua.includes("darwin")) return "macos";
  } catch { /* ignore */ }
  return "linux";
}

export function Settings({
  t,
  lang,
  theme,
  calm,
  palette,
  dyslexia,
  soundOn,
  onSetLang,
  onSetTheme,
  onSetCalm,
  onSetPalette,
  onSetDyslexia,
  onSetSound,
  mode,
  density = "comfortable",
  lowPower = false,
  onSetLowPower,
  onSetMode,
  onSetDensity,
  onReplayTour,
  onResetProjects,
}: {
  t: any;
  lang: Language;
  theme: "light" | "dark";
  calm: boolean;
  palette: "standard" | "deuteranopia" | "tritanopia";
  dyslexia: boolean;
  soundOn: boolean;
  mode: "beginner" | "advanced";
  density?: "comfortable" | "compact";
  lowPower?: boolean;
  onSetDensity?: (d: "comfortable" | "compact") => void;
  onSetLowPower?: (on: boolean) => void;
  onSetMode: (m: "beginner" | "advanced") => void;
  onSetLang: (l: Language) => void;
  onSetTheme: (th: "light" | "dark") => void;
  onSetCalm: (c: boolean) => void;
  onSetPalette: (p: "standard" | "deuteranopia" | "tritanopia") => void;
  onSetDyslexia: (on: boolean) => void;
  onSetSound: (on: boolean) => void;
  onReplayTour: () => void;
  onResetProjects: () => void;
}) {
  const [reset, setReset] = React.useState(false);
  const [manifestUrl, setManifestUrl] = useState(() => {
    try { return localStorage.getItem("pythonia.update.url") || DEFAULT_UPDATE_URL; } catch { return DEFAULT_UPDATE_URL; }
  });
  const [checking, setChecking] = useState(false);
  const [checkResult, setCheckResult] = useState<UpdateCheckResult | null>(null);
  const [checkError, setCheckError] = useState<"" | "network" | "invalid">("");
  const [invalidReason, setInvalidReason] = useState("");
  const [verifyState, setVerifyState] = useState<"idle" | "checking" | "ok" | "bad">("idle");
  const [advancedOpen, setAdvancedOpen] = useState(mode === "advanced");
  useEffect(() => { setAdvancedOpen(mode === "advanced"); }, [mode]);
  const [signatureState, setSignatureState] = useState<"none" | "verified" | "unsigned" | "invalid">("none");
  const verifyInputRef = useRef<HTMLInputElement>(null);

  const saveUrl = (value: string) => {
    setManifestUrl(value);
    try { localStorage.setItem("pythonia.update.url", value); } catch { /* ignore */ }
  };

  const checkUpdates = async () => {
    if (checking) return;
    setChecking(true);
    setCheckResult(null);
    setCheckError("");
    setInvalidReason("");
    setVerifyState("idle");
    setSignatureState("none");
    try {
      const r = await fetch(manifestUrl.trim(), { headers: { accept: "application/json" } });
      if (!r.ok) throw new Error("http_" + r.status);
      const json = await r.json();
      const parsed = parseUpdateManifest(json);
      if (!parsed.ok) {
        setCheckError("invalid");
        setInvalidReason(parsed.error);
        return;
      }
      if (parsed.manifest.signature) {
        const valid = await verifyUpdateManifestSignature(parsed.manifest, UPDATE_PUBLIC_KEY_JWK);
        setSignatureState(valid ? "verified" : "invalid");
        if (!valid) {
          setCheckError("invalid");
          setInvalidReason("bad_signature");
          return;
        }
      } else {
        setSignatureState("unsigned");
      }
      const result = checkForUpdate(APP_VERSION, parsed.manifest, detectPlatform());
      setCheckResult(result);
    } catch {
      setCheckError("network");
    } finally {
      setChecking(false);
    }
  };

  const verifyFile = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const asset = checkResult?.asset;
    if (!asset) return;
    setVerifyState("checking");
    try {
      const buf = new Uint8Array(await fileList[0].arrayBuffer());
      const ok = await verifyUpdateFile(buf, asset.sha256);
      setVerifyState(ok ? "ok" : "bad");
    } catch {
      setVerifyState("bad");
    }
  };

  return (
    <div className="page narrow">
      <div className="page-head">
        <h1>{t.settings.title}</h1>
      </div>
      <div className="settings-grid">
        <section className="setting-card clay wide mode-card" data-testid="mode-card">
          <h2>{t.simplify.modeTitle}</h2>
          <p className="muted small">{t.simplify.modeHint}</p>
          <div className="segmented" role="group" aria-label={t.simplify.modeTitle}>
            <button
              type="button"
              className={mode === "beginner" ? "active" : ""}
              onClick={() => onSetMode("beginner")}
              aria-pressed={mode === "beginner"}
              data-testid="mode-beginner"
            >
              🌱 {t.simplify.beginnerMode}
            </button>
            <button
              type="button"
              className={mode === "advanced" ? "active" : ""}
              onClick={() => onSetMode("advanced")}
              aria-pressed={mode === "advanced"}
              data-testid="mode-advanced"
            >
              🛠️ {t.simplify.advancedMode}
            </button>
          </div>
        </section>
        <section className="setting-card clay" data-testid="language-card">
          <h2>{t.settings.language}</h2>
          <h3>{t.settings.language}</h3>
          <div className="segmented">
            <button className={lang === "en" ? "active" : ""} onClick={() => onSetLang("en")}>English</button>
            <button className={lang === "fa" ? "active" : ""} onClick={() => onSetLang("fa")}>فارسی</button>
            <button className={lang === "es" ? "active" : ""} onClick={() => onSetLang("es")}>Español</button>
          </div>
        </section>
        <section className="setting-card clay wide look-card" data-testid="look-card">
          <h2>{t.settings.theme} · {t.settings.motion} · {t.settings.sound}</h2>
          <h3>{t.settings.theme}</h3>
          <div className="segmented">
            <button className={theme === "light" ? "active" : ""} onClick={() => onSetTheme("light")}>☀️ {t.settings.themeLight}</button>
            <button className={theme === "dark" ? "active" : ""} onClick={() => onSetTheme("dark")}>🌙 {t.settings.themeDark}</button>
          </div>
          <h3>{t.settings.motion}</h3>
          <div className="segmented">
            <button className={!calm ? "active" : ""} onClick={() => onSetCalm(false)}>🌸 {t.settings.motionFull}</button>
            <button className={calm ? "active" : ""} onClick={() => onSetCalm(true)}>🐢 {t.settings.motionCalm}</button>
          </div>
          <h3>{t.v4alive.quality}</h3>
          <div className="segmented">
            <button className={!lowPower ? "active" : ""} onClick={() => onSetLowPower?.(false)} data-testid="power-lively">✨ {t.v4alive.powerAuto}</button>
            <button className={lowPower ? "active" : ""} onClick={() => onSetLowPower?.(true)} data-testid="power-low">🍃 {t.v4alive.powerLow}</button>
          </div>
          <p className="muted small" data-testid="quality-hint">{t.v4alive.qualityHint}</p>
          <h3>{t.settings.sound}</h3>
          <div className="segmented">
            <button className={soundOn ? "active" : ""} onClick={() => onSetSound(true)} data-testid="sound-on">🔊 {t.settings.soundOn}</button>
            <button className={!soundOn ? "active" : ""} onClick={() => onSetSound(false)} data-testid="sound-off">🔇 {t.settings.soundOff}</button>
          </div>
        </section>
        <PrerequisitesPanel t={t} lang={lang} />
        <details
          className="advanced-settings clay"
          data-testid="advanced-settings"
          open={advancedOpen}
          onToggle={(e) => setAdvancedOpen((e.currentTarget as HTMLDetailsElement).open)}
        >
          <summary className="btn ghost small" data-testid="advanced-settings-toggle">⋯ {t.simplify.advancedSettings}</summary>
          <div className="advanced-settings-body settings-grid">
            {onSetDensity && (
              <section className="setting-card clay wide" data-testid="density-card">
                <h2>{t.settings.density}</h2>
                <p className="muted small">{t.settings.densityHint}</p>
                <div className="segmented" role="group" aria-label={t.settings.density}>
                  <button
                    type="button"
                    className={density === "comfortable" ? "active" : ""}
                    onClick={() => onSetDensity("comfortable")}
                    aria-pressed={density === "comfortable"}
                    data-testid="density-comfortable"
                  >
                    🌿 {t.settings.densityComfortable}
                  </button>
                  <button
                    type="button"
                    className={density === "compact" ? "active" : ""}
                    onClick={() => onSetDensity("compact")}
                    aria-pressed={density === "compact"}
                    data-testid="density-compact"
                  >
                    🗂 {t.settings.densityCompact}
                  </button>
                </div>
              </section>
            )}
            <section className="setting-card clay wide" data-testid="updates-card">
          <div className="updates-head">
            <h2>🔄 {t.updates.title} <GlossaryTip term="signature" lang={contentLang(lang)} /></h2>
            <span className="pill" data-testid="app-version">v{APP_VERSION}</span>
          </div>
          <p className="muted small">{t.updates.current.replace("{version}", APP_VERSION)}</p>
          <label className="field-label" htmlFor="update-url">{t.updates.manifestLabel} <GlossaryTip term="manifest" lang={contentLang(lang)} /></label>
          <div className="update-url-row">
            <input
              id="update-url"
              className="text-input"
              dir="ltr"
              value={manifestUrl}
              onChange={(e) => saveUrl(e.target.value)}
              data-testid="update-url"
            />
            <button
              type="button"
              className="btn primary small"
              onClick={checkUpdates}
              disabled={checking || manifestUrl.trim() === ""}
              data-testid="update-check"
            >
              {checking ? `⏳ ${t.updates.checking}` : `🔎 ${t.updates.check}`}
            </button>
          </div>
          <p className="field-hint">{t.updates.manifestHint}</p>

          {signatureState !== "none" && (
            <div
              className={`update-result ${signatureState === "verified" ? "ok" : signatureState === "unsigned" ? "warn" : "bad"}`}
              data-testid="update-signature-status"
              data-status={signatureState}
              role="status"
            >
              {signatureState === "verified"
                ? `🔏 ${t.updates.signedVerified}`
                : signatureState === "unsigned"
                  ? `⚠ ${t.updates.signedUnsigned}`
                  : `✕ ${t.updates.signedInvalid}`}
            </div>
          )}

          {checkError === "network" && (
            <div className="update-result bad" role="alert" data-testid="update-error">
              {t.updates.errorNetwork}
            </div>
          )}
          {checkError === "invalid" && (
            <div className="update-result bad" role="alert" data-testid="update-error">
              {t.updates.errorInvalid.replace("{reason}", invalidReason)}
            </div>
          )}

          {checkResult && !checkResult.available && (
            <div className="update-result ok" data-testid="update-uptodate">
              ✓ {t.updates.upToDate.replace("{version}", checkResult.current)}
            </div>
          )}

          {checkResult && checkResult.available && (
            <div className="update-available" data-testid="update-available">
              <div className="update-result ok">🎉 {t.updates.available.replace("{latest}", checkResult.latest)}</div>
              {checkResult.notes && (
                <div className="update-notes">
                  <strong>{t.updates.notesTitle}</strong>
                  <p dir="auto">{checkResult.notes[contentLang(lang)]}</p>
                </div>
              )}
              {checkResult.asset ? (
                <>
                  <div className="update-asset">
                    <a
                      className="btn primary small"
                      href={checkResult.asset.url}
                      target="_blank"
                      rel="noreferrer"
                      data-testid="update-download"
                    >
                      ⬇ {t.updates.download}{checkResult.asset.filename ? ` (${checkResult.asset.filename})` : ""}
                    </a>
                    <div className="update-sha">
                      <span className="muted small">{t.updates.shaLabel}: <GlossaryTip term="checksum" lang={contentLang(lang)} /></span>
                      <code dir="ltr" data-testid="update-sha">{checkResult.asset.sha256}</code>
                    </div>
                  </div>
                  <div className="update-verify">
                    <strong>{t.updates.verifyTitle}</strong>
                    <p className="muted small">{t.updates.verifyHint}</p>
                    <button
                      type="button"
                      className="btn ghost small"
                      onClick={() => verifyInputRef.current?.click()}
                      disabled={verifyState === "checking"}
                      data-testid="update-verify-button"
                    >
                      {verifyState === "checking" ? `⏳ ${t.updates.verifying}` : `🔐 ${t.updates.verifyButton}`}
                    </button>
                    <input
                      ref={verifyInputRef}
                      type="file"
                      className="visually-hidden"
                      data-testid="update-file-input"
                      onChange={(e) => verifyFile(e.target.files)}
                    />
                    {verifyState === "ok" && (
                      <p className="update-result ok" data-testid="update-verify-ok">✓ {t.updates.verified}</p>
                    )}
                    {verifyState === "bad" && (
                      <p className="update-result bad" role="alert" data-testid="update-verify-bad">✕ {t.updates.mismatch}</p>
                    )}
                  </div>
                </>
              ) : (
                <p className="muted small">{t.updates.noAsset}</p>
              )}
            </div>
          )}
        </section>
            <section className="setting-card clay wide" data-testid="a11y-card">
              <h2>♿ {t.settings.accessibility}</h2>
          <p className="muted small">{t.settings.paletteHint}</p>
          <div className="segmented a11y-seg" role="group" aria-label={t.settings.palette}>
            {(["standard", "deuteranopia", "tritanopia"] as const).map((id) => (
              <button
                key={id}
                type="button"
                className={palette === id ? "active" : ""}
                onClick={() => onSetPalette(id)}
                aria-pressed={palette === id}
                data-testid={`palette-option-${id}`}
              >
                {t.settings.palettes[id]}
              </button>
            ))}
          </div>
          <div className="palette-preview" aria-hidden="true" data-testid="palette-preview">
            {(["structure", "definitions", "flow", "data", "text", "io", "advanced", "raw"] as const).map((fam) => (
              <span key={fam} className="palette-swatch" style={{ background: `var(--fam-${fam})`, color: `var(--fam-${fam}-ink)` }}>
                {t.settings.paletteSample}
              </span>
            ))}
          </div>
          <div className="setting-row">
            <div>
              <strong>{t.settings.dyslexia}</strong>
              <p className="muted small">{t.settings.dyslexiaHint}</p>
            </div>
            <button
              type="button"
              className={`btn small ${dyslexia ? "primary" : "ghost"}`}
              onClick={() => onSetDyslexia(!dyslexia)}
              aria-pressed={dyslexia}
              data-testid="dyslexia-toggle"
            >
              {dyslexia ? `✓ ${t.settings.dyslexiaOn}` : `Aa ${t.settings.dyslexiaOff}`}
            </button>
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
        </details>
        <section className="setting-card clay about-card" data-testid="about-card">
          <h2>{t.settings.aboutTitle}</h2>
          <p className="muted small">{t.settings.aboutBody}</p>
          <p className="creator-corner" data-testid="creator-corner">
            <a href="https://t.me/mozrd" target="_blank" rel="noopener noreferrer" data-testid="creator-link">{t.creator.line}</a>
          </p>
        </section>
      </div>
    </div>
  );
}

import React, { useState } from "react";
import type { GuidedState } from "../guided";

export function GuidedPath({
  t,
  state,
  hasBlock,
  onAddBlock,
  onRun,
  onChangeMessage,
  onSkip,
  onFinish,
  onDismiss,
}: {
  t: any;
  state: GuidedState;
  hasBlock: boolean;
  onAddBlock: () => void;
  onRun: () => void;
  onChangeMessage: (text: string) => void;
  onSkip: () => void;
  onFinish: () => void;
  onDismiss: () => void;
}) {
  const [message, setMessage] = useState("Hello, world!");
  const step = state.step;
  const total = 4;

  if (state.status === "done") {
    return (
      <section className="guided-card clay done" data-testid="guided-done" role="status">
        <div className="guided-head">
          <h2>🎉 {t.guided.doneTitle}</h2>
        </div>
        <p>{t.guided.doneBody.replace("{seconds}", String(Math.max(1, Math.round(((state.completedAt ?? Date.now()) - state.startedAt) / 1000))))}</p>
        <div className="modal-actions">
          <button type="button" className="btn primary small" data-testid="guided-dismiss" onClick={onDismiss}>
            {t.guided.keepPlaying}
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className="guided-card clay" data-testid="guided-path" data-step={step} aria-live="polite">
      <div className="guided-head">
        <div>
          <span className="pill">{t.guided.stepOf.replace("{n}", String(step + 1)).replace("{total}", String(total))}</span>
          <h2>🧭 {t.guided.title}</h2>
        </div>
        <button type="button" className="link-btn" data-testid="guided-skip" onClick={onSkip}>
          {t.guided.skip}
        </button>
      </div>
      <div className="guided-dots" aria-hidden="true">
        {[0, 1, 2, 3].map((n) => <span key={n} className={`guided-dot ${n <= step ? "on" : ""}`} />)}
      </div>

      {step === 0 && (
        <div className="guided-body" data-testid="guided-step-build">
          <h3>{t.guided.buildTitle}</h3>
          <p>{hasBlock ? t.guided.buildAlready : t.guided.buildBody}</p>
          <button type="button" className="btn primary small" data-testid="guided-add-block" onClick={onAddBlock}>
            {hasBlock ? t.guided.buildContinue : t.guided.buildCta}
          </button>
        </div>
      )}

      {step === 1 && (
        <div className="guided-body" data-testid="guided-step-run">
          <h3>{t.guided.runTitle}</h3>
          <p>{t.guided.runBody}</p>
          <button type="button" className="btn primary small" data-testid="guided-run-button" onClick={onRun}>
            ▶ {t.guided.runCta}
          </button>
          <p className="muted small">{t.guided.runWaiting}</p>
        </div>
      )}

      {step === 2 && (
        <div className="guided-body" data-testid="guided-step-change">
          <h3>{t.guided.changeTitle}</h3>
          <p>{t.guided.changeBody}</p>
          <label className="field-label" htmlFor="guided-message">{t.guided.changeLabel}</label>
          <div className="row-gap">
            <input
              id="guided-message"
              className="text-input"
              data-testid="guided-message-input"
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              dir="auto"
            />
            <button
              type="button"
              className="btn primary small"
              data-testid="guided-change-apply"
              onClick={() => onChangeMessage(message.trim() || "Hello, world!")}
            >
              {t.guided.changeCta}
            </button>
          </div>
        </div>
      )}

      {step === 3 && (
        <div className="guided-body" data-testid="guided-step-save">
          <h3>{t.guided.saveTitle}</h3>
          <p>{t.guided.saveBody}</p>
          <button type="button" className="btn primary small" data-testid="guided-finish" onClick={onFinish}>
            🎉 {t.guided.saveCta}
          </button>
        </div>
      )}
    </section>
  );
}

import React from "react";
import { detectLanguage, dictionaries } from "../i18n";

interface ErrorBoundaryState {
  hasError: boolean;
}

/** Last-resort shell so a render error never leaves a blank studio. */
export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: unknown) {
    try {
      console.error("Pythonia UI error", error);
    } catch { /* ignore */ }
  }

  render() {
    if (!this.state.hasError) return this.props.children;
    let t = {
      title: "Something went wrong",
      body: "Don’t worry — your projects are saved on this device. Reload Pythonia to continue where you left off.",
      reload: "Reload Pythonia",
      home: "Open home",
    };
    try {
      t = (dictionaries[detectLanguage()] ?? dictionaries.en).errorBoundary;
    } catch { /* use English fallback */ }
    return (
      <div className="crash-screen" role="alert" data-testid="crash-screen">
        <div className="crash-card clay">
          <span className="crash-emoji" aria-hidden="true">🛠️</span>
          <h1>{t.title}</h1>
          <p>{t.body}</p>
          <div className="crash-actions">
            <button type="button" className="btn primary" onClick={() => location.reload()} data-testid="crash-reload">
              {t.reload}
            </button>
            <button
              type="button"
              className="btn ghost"
              onClick={() => { try { location.href = location.pathname; } catch { location.reload(); } }}
              data-testid="crash-home"
            >
              {t.home}
            </button>
          </div>
        </div>
      </div>
    );
  }
}

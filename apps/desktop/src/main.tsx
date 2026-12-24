import React from "react";
import { createRoot } from "react-dom/client";
import "./styles/tokens.css";
import { App } from "./App";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { detectLanguage, loadLanguageDictionary } from "./i18n";

async function boot() {
  // Load the initial language dictionary (Persian is a lazy chunk) before paint.
  await loadLanguageDictionary(detectLanguage());
  const root = document.getElementById("root");
  if (root) {
    createRoot(root).render(
      <ErrorBoundary>
        <App />
      </ErrorBoundary>,
    );
  }
}
void boot();

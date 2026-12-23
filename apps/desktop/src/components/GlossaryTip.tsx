import React, { useEffect, useState } from "react";
import { GLOSSARY, glossaryText, type GlossaryKey } from "../glossary";

export function GlossaryTip({ term, lang }: { term: GlossaryKey; lang: "en" | "fa" }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);
  const text = glossaryText(term, lang);
  const label = lang === "fa" ? `توضیح ساده: ${text.term}` : `Plain words: ${text.term}`;
  const closeLabel = lang === "fa" ? "فهمیدم" : "Got it";
  return (
    <span className="glossary-wrap">
      <button
        type="button"
        className="glossary-chip"
        aria-label={label}
        aria-expanded={open}
        title={label}
        onClick={() => setOpen((v) => !v)}
        data-testid="glossary-tip"
        data-term={term}
      >
        {text.term} ?
      </button>
      {open && (
        <span className="glossary-pop" role="tooltip" data-testid="glossary-pop" data-term={term}>
          <strong>{text.term}</strong>
          <span>{text.plain}</span>
          <button type="button" className="link-btn small" onClick={() => setOpen(false)}>{closeLabel}</button>
        </span>
      )}
    </span>
  );
}

export { GLOSSARY };

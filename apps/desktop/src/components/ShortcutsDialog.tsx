import React, { useMemo, useRef, useState } from "react";
import { useModalA11y } from "../a11y";
import type { Language } from "../i18n";

const SHORTCUTS: Array<{ keys: string; key: string }> = [
  { key: "search", keys: "Ctrl/Cmd + K" },
  { key: "undo", keys: "Ctrl/Cmd + Z" },
  { key: "redo", keys: "Ctrl/Cmd + Shift + Z" },
  { key: "duplicate", keys: "Ctrl/Cmd + D" },
  { key: "delete", keys: "Delete / Backspace" },
  { key: "run", keys: "Ctrl/Cmd + Enter" },
  { key: "save", keys: "Ctrl/Cmd + S" },
  { key: "pan", keys: "Space + drag" },
  { key: "zoom", keys: "Ctrl/Cmd + + / − / 0" },
  { key: "help", keys: "?" },
  { key: "escape", keys: "Esc" },
  { key: "tabs", keys: "Tab / Shift + Tab" },
  { key: "activate", keys: "Enter / Space" },
  { key: "drawers", keys: "Ctrl/Cmd + 1 / 2 / 3" },
];

export function ShortcutsDialog({ t, lang, onClose }: { t: any; lang: Language; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const [q, setQ] = useState("");
  useModalA11y(ref, onClose);
  const items = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return SHORTCUTS.filter((s) => {
      const label = `${t.shortcuts.items[s.key] ?? s.key} ${s.keys}`.toLowerCase();
      return !needle || label.includes(needle);
    });
  }, [q, t, lang]);
  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div ref={ref} className="modal clay shortcuts-modal" role="dialog" aria-modal="true" aria-labelledby="shortcuts-title" data-testid="shortcuts-dialog">
        <div className="modal-head">
          <div>
            <h2 id="shortcuts-title">⌨ {t.shortcuts.title}</h2>
            <p className="muted small">{t.shortcuts.subtitle}</p>
          </div>
          <button type="button" className="icon-btn" aria-label={t.common.close} onClick={onClose} data-testid="shortcuts-close">✕</button>
        </div>
        <input
          className="text-input"
          data-testid="shortcuts-search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={t.shortcuts.searchPlaceholder}
          aria-label={t.shortcuts.searchPlaceholder}
          dir="auto"
        />
        {items.length === 0 ? (
          <p className="muted small" data-testid="shortcuts-empty">{t.shortcuts.noResults}</p>
        ) : (
          <ul className="shortcuts-list" data-testid="shortcuts-list">
            {items.map((s) => (
              <li key={s.key} className="shortcut-row" data-testid={`shortcut-${s.key}`}>
                <span>{t.shortcuts.items[s.key] ?? s.key}</span>
                <kbd dir="ltr">{s.keys}</kbd>
              </li>
            ))}
          </ul>
        )}
        <p className="muted small">{t.shortcuts.rtlNote}</p>
      </div>
    </div>
  );
}

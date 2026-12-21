import React, { forwardRef, useEffect, useImperativeHandle, useMemo, useRef, useState } from "react";
import * as Blockly from "blockly/core";
import "blockly/blocks";
import * as EnMsg from "blockly/msg/en";
import * as FaMsg from "blockly/msg/fa";
import { buildTheme, buildToolbox, definePythoniaBlocks } from "../blockly/blocks";
import { blockMeta, familyMeta, type BlockLang } from "../blockly/messages";
import { loadFileIntoWorkspace, workspaceToStatements } from "../blockly/bridge";
import type { FileNode, Stmt } from "../../../../packages/core/src/ir";

let themeSeq = 0;

function Minimap({
  ws,
  label,
  version,
}: {
  ws: Blockly.WorkspaceSvg | null;
  label: string;
  version: number;
}) {
  const [state, setState] = useState<{
    boxes: Array<{ id: string; x: number; y: number; w: number; h: number }>;
    view: { x: number; y: number; w: number; h: number };
    bounds: { x: number; y: number; w: number; h: number };
  }>({ boxes: [], view: { x: 0, y: 0, w: 400, h: 400 }, bounds: { x: 0, y: 0, w: 400, h: 400 } });

  useEffect(() => {
    if (!ws) return;
    let raf = 0;
    const update = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        try {
          const metrics = ws.getMetrics();
          const tops = ws.getTopBlocks(false);
          const boxes = tops.map((b) => {
            const p = b.getRelativeToSurfaceXY();
            const s = b.getHeightWidth();
            return { id: b.id, x: p.x, y: p.y, w: s.width, h: s.height };
          });
          const view = {
            x: (metrics as any).viewLeft ?? 0,
            y: (metrics as any).viewTop ?? 0,
            w: (metrics as any).viewWidth ?? 400,
            h: (metrics as any).viewHeight ?? 400,
          };
          let minX = view.x, minY = view.y, maxX = view.x + view.w, maxY = view.y + view.h;
          for (const b of boxes) {
            minX = Math.min(minX, b.x);
            minY = Math.min(minY, b.y);
            maxX = Math.max(maxX, b.x + b.w);
            maxY = Math.max(maxY, b.y + b.h);
          }
          const pad = 60;
          setState({
            boxes,
            view,
            bounds: { x: minX - pad, y: minY - pad, w: Math.max(maxX - minX + pad * 2, 200), h: Math.max(maxY - minY + pad * 2, 200) },
          });
        } catch { /* workspace disposed */ }
      });
    };
    update();
    const listener = () => update();
    ws.addChangeListener(listener);
    const ro = new ResizeObserver(update);
    const el = document.querySelector(".blockly-workspace-container");
    if (el) ro.observe(el);
    return () => {
      cancelAnimationFrame(raf);
      ws.removeChangeListener(listener);
      ro.disconnect();
    };
  }, [ws, version]);

  const { boxes, view, bounds } = state;
  const mapX = (x: number) => ((x - bounds.x) / bounds.w) * 100;
  const mapY = (y: number) => ((y - bounds.y) / bounds.h) * 100;

  const jump = (e: React.MouseEvent<SVGSVGElement>) => {
    if (!ws) return;
    const svg = e.currentTarget;
    const rect = svg.getBoundingClientRect();
    const fx = (e.clientX - rect.left) / rect.width;
    const fy = (e.clientY - rect.top) / rect.height;
    const wx = bounds.x + fx * bounds.w;
    const wy = bounds.y + fy * bounds.h;
    let best: string | null = null;
    let bestDist = Infinity;
    for (const b of boxes) {
      const cx = b.x + b.w / 2;
      const cy = b.y + b.h / 2;
      const d = (cx - wx) ** 2 + (cy - wy) ** 2;
      if (d < bestDist) { bestDist = d; best = b.id; }
    }
    if (best) ws.centerOnBlock(best, false);
  };

  return (
    <div className="minimap clay" title={label}>
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" onClick={jump} role="img" aria-label={label} data-testid="minimap">
        <rect x="0" y="0" width="100" height="100" rx="4" fill="var(--surface-2)" />
        {boxes.map((b) => (
          <rect
            key={b.id}
            x={mapX(b.x)}
            y={mapY(b.y)}
            width={Math.max((b.w / bounds.w) * 100, 2)}
            height={Math.max((b.h / bounds.h) * 100, 2)}
            rx="1.2"
            fill="var(--brand)"
            opacity="0.55"
          />
        ))}
        <rect
          x={mapX(view.x)}
          y={mapY(view.y)}
          width={(view.w / bounds.w) * 100}
          height={(view.h / bounds.h) * 100}
          fill="none"
          stroke="var(--ink)"
          strokeWidth="1.4"
          rx="1"
        />
      </svg>
    </div>
  );
}

export interface BlockEditorHandle {
  highlightBlock: (id: string | null) => void;
  focusBlock: (id: string) => void;
  getWorkspace: () => Blockly.WorkspaceSvg | null;
}

export const BlockEditor = forwardRef<BlockEditorHandle, {
  t: any;
  lang: BlockLang;
  file: FileNode;
  onChangeBody: (body: Stmt[]) => void;
  onBlockHover?: (ids: string[]) => void;
  onBlockSelect?: (ids: string[]) => void;
}>(function BlockEditor({ t, lang, file, onChangeBody, onBlockHover, onBlockSelect }, ref) {
  const containerRef = useRef<HTMLDivElement>(null);
  const wsRef = useRef<Blockly.WorkspaceSvg | null>(null);
  const onChangeRef = useRef(onChangeBody);
  onChangeRef.current = onChangeBody;
  const onBlockHoverRef = useRef(onBlockHover);
  onBlockHoverRef.current = onBlockHover;
  const onBlockSelectRef = useRef(onBlockSelect);
  onBlockSelectRef.current = onBlockSelect;
  const fileRef = useRef(file);
  fileRef.current = file;
  const lastSyncedRef = useRef<string>("");
  const [ready, setReady] = useState(0);
  const [version, setVersion] = useState(0);
  const [query, setQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [showMinimap, setShowMinimap] = useState(true);
  const searchRef = useRef<HTMLInputElement>(null);

  useImperativeHandle(ref, () => ({
    highlightBlock(id: string | null) {
      const ws = wsRef.current;
      if (!ws) return;
      try {
        ws.highlightBlock(id && ws.getBlockById(id) ? id : null, true);
      } catch { /* block missing */ }
    },
    focusBlock(id: string) {
      const ws = wsRef.current;
      if (!ws) return;
      const block = ws.getBlockById(id);
      if (!block) return;
      try {
        ws.highlightBlock(id, true);
        ws.centerOnBlock(id, true);
      } catch { /* ignore */ }
    },
    getWorkspace() { return wsRef.current; },
  }), []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && (e.key === "k" || e.key === "K")) {
        if (document.querySelector(".modal-backdrop")) return;
        e.preventDefault();
        searchRef.current?.focus();
        searchRef.current?.select();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => { setActiveIndex(0); }, [query]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    Blockly.setLocale((lang === "fa" ? FaMsg : EnMsg) as any);
    definePythoniaBlocks(lang);
    const toolbox = buildToolbox(lang);
    const theme = buildTheme();
    // buildTheme uses a fixed registry name; calling it after a remount is fine
    // because Blockly returns/overwrites the theme definition.
    const ws = Blockly.inject(container, {
      renderer: "zelos",
      theme,
      toolbox,
      rtl: lang === "fa",
      sounds: false,
      trashcan: true,
      grid: { spacing: 24, length: 3, colour: lang === "fa" ? "#e7d9c8" : "#e7d9c8", snap: true },
      zoom: { controls: true, wheel: true, startScale: 0.95, maxScale: 1.8, minScale: 0.45, scaleSpeed: 1.1, pinch: true },
      move: { scrollbars: { horizontal: true, vertical: true }, drag: true, wheel: true },
      media: "media/",
    }) as Blockly.WorkspaceSvg;
    wsRef.current = ws;
    (globalThis as any).__pythoniaWorkspace = ws;
    (globalThis as any).__pythoniaBlockly = Blockly;

    loadFileIntoWorkspace(ws, fileRef.current);
    lastSyncedRef.current = JSON.stringify(fileRef.current.body);

    const ancestorsOf = (id: string): string[] => {
      const ids: string[] = [];
      let b = ws.getBlockById(id);
      while (b) {
        ids.push(b.id);
        b = b.getParent();
      }
      return ids;
    };

    let timer: ReturnType<typeof setTimeout> | null = null;
    const listener = (ev: any) => {
      if (ev.type === Blockly.Events.SELECTED) {
        const id = ev.newElementId as string | undefined;
        const ids = id && ws.getBlockById(id) ? ancestorsOf(id) : [];
        onBlockSelectRef.current?.(ids);
        return;
      }
      if (ev.isUiEvent) return;
      if (!["create", "delete", "change", "move"].includes(ev.type)) return;
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        if (!wsRef.current) return;
        const stmts = workspaceToStatements(wsRef.current);
        lastSyncedRef.current = JSON.stringify(stmts);
        onChangeRef.current(stmts);
        setVersion((v) => v + 1);
      }, 120);
    };
    const handleOver = (e: MouseEvent) => {
      const target = e.target as Element | null;
      const el = target && typeof target.closest === "function" ? target.closest("[data-id]") : null;
      const id = el?.getAttribute("data-id");
      if (id && ws.getBlockById(id)) onBlockHoverRef.current?.(ancestorsOf(id));
      else onBlockHoverRef.current?.([]);
    };
    const handleLeave = () => onBlockHoverRef.current?.([]);
    container.addEventListener("mouseover", handleOver);
    container.addEventListener("mouseleave", handleLeave);
    ws.addChangeListener(listener);
    setReady((n) => n + 1);
    setVersion((v) => v + 1);

    const ro = new ResizeObserver(() => {
      try { Blockly.svgResize(ws); } catch { /* disposed */ }
    });
    ro.observe(container);

    return () => {
      if (timer) clearTimeout(timer);
      ro.disconnect();
      container.removeEventListener("mouseover", handleOver);
      container.removeEventListener("mouseleave", handleLeave);
      ws.removeChangeListener(listener);
      if ((globalThis as any).__pythoniaWorkspace === ws) (globalThis as any).__pythoniaWorkspace = null;
      ws.dispose();
      wsRef.current = null;
    };
  }, [lang]);

  // Pick up external edits (validator fixes, importer, template changes) without
  // reloading the workspace for our own block edits.
  useEffect(() => {
    const ws = wsRef.current;
    if (!ws) return;
    const incoming = JSON.stringify(file.body);
    if (incoming === lastSyncedRef.current) return;
    loadFileIntoWorkspace(ws, file);
    lastSyncedRef.current = incoming;
    setVersion((v) => v + 1);
  }, [file.body, file]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    const fams = familyMeta(lang);
    return blockMeta(lang)
      .filter((b) => {
        const fam = fams.find((f) => f.id === b.family)?.name ?? "";
        return [b.name, b.desc, b.type, fam].some((s) => s.toLowerCase().includes(q));
      })
      .slice(0, 8);
  }, [query, lang]);

  const addBlock = (type: string) => {
    const ws = wsRef.current;
    if (!ws) return;
    const group = Blockly.utils.idGenerator.genUid();
    Blockly.Events.setGroup(group);
    try {
      const block = ws.newBlock(type);
      (block as any).initSvg();
      (block as any).render();
      ws.centerOnBlock(block.id, true);
    } finally {
      Blockly.Events.setGroup(false);
    }
    setQuery("");
    setSearchOpen(false);
    setVersion((v) => v + 1);
  };

  const undo = () => { try { wsRef.current?.undo(false); } catch { /* empty */ } };
  const redo = () => { try { wsRef.current?.undo(true); } catch { /* empty */ } };
  const zoomFit = () => { try { wsRef.current?.zoomToFit(); } catch { /* empty */ } };

  return (
    <section className="panel clay editor-panel" aria-labelledby="editor-title">
      <div className="panel-head editor-head">
        <div>
          <h2 id="editor-title">{t.editor.title}</h2>
          <p className="muted small">
            {t.editor.editingFile.replace("{name}", file.name + ".py")} · {t.editor.hint}
          </p>
        </div>
        <div className="editor-actions row-gap">
          <button className="tool-btn" onClick={undo} title={t.editor.undo} aria-label={t.editor.undo}>↶</button>
          <button className="tool-btn" onClick={redo} title={t.editor.redo} aria-label={t.editor.redo}>↷</button>
          <button className="tool-btn" onClick={zoomFit} title={t.editor.fit} aria-label={t.editor.fit}>⤢</button>
          <button
            className={`tool-btn ${showMinimap ? "active" : ""}`}
            onClick={() => setShowMinimap((v) => !v)}
            title={t.editor.minimap}
            aria-label={t.editor.minimap}
            aria-pressed={showMinimap}
            data-testid="toggle-minimap"
          >
            🗺
          </button>
        </div>
      </div>

      <div className="search-wrap">
        <span className="search-icon" aria-hidden="true">🔍</span>
        <input
          ref={searchRef}
          className="search-input"
          data-testid="block-search"
          value={query}
          placeholder={t.editor.searchPlaceholder}
          onChange={(e) => { setQuery(e.target.value); setSearchOpen(true); }}
          onFocus={() => setSearchOpen(true)}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown" && results.length) { e.preventDefault(); setActiveIndex((i) => (i + 1) % results.length); }
            else if (e.key === "ArrowUp" && results.length) { e.preventDefault(); setActiveIndex((i) => (i - 1 + results.length) % results.length); }
            else if (e.key === "Enter" && results.length) {
              e.preventDefault();
              const pick = results[Math.min(activeIndex, results.length - 1)];
              addBlock(pick.type);
            } else if (e.key === "Escape") { setSearchOpen(false); setQuery(""); }
          }}
          role="combobox"
          aria-expanded={searchOpen && query.trim() !== ""}
          aria-controls="block-search-results"
          aria-autocomplete="list"
          aria-activedescendant={searchOpen && results[activeIndex] ? `block-search-opt-${results[activeIndex].type}` : undefined}
          aria-keyshortcuts="Control+K"
          title={t.a11y.searchShortcut + " (Ctrl+K)"}
          aria-label={t.editor.searchPlaceholder}
        />
        <kbd className="search-kbd" aria-hidden="true" title={t.a11y.searchShortcut}>Ctrl K</kbd>
        {searchOpen && query.trim() !== "" && (
          <div className="search-results clay" id="block-search-results" role="listbox" data-testid="search-results">
            {results.length === 0 ? (
              <p className="search-empty">{t.editor.noResults}</p>
            ) : (
              results.map((r, idx) => {
                const fam = familyMeta(lang).find((f) => f.id === r.family);
                return (
                  <button
                    key={r.type}
                    id={`block-search-opt-${r.type}`}
                    type="button"
                    role="option"
                    aria-selected={idx === activeIndex}
                    className={`search-result ${idx === activeIndex ? "active" : ""}`}
                    data-testid="search-result"
                    data-type={r.type}
                    onMouseEnter={() => setActiveIndex(idx)}
                    onClick={() => addBlock(r.type)}
                  >
                    <span className="family-dot" style={{ background: fam?.colour }} />
                    <span className="search-result-text">
                      <strong>{r.name}</strong>
                      <span className="muted small">{r.desc}</span>
                      <code className="search-example" dir="ltr">{r.example}</code>
                    </span>
                    <span className="family-tag">{fam?.name}</span>
                  </button>
                );
              })
            )}
          </div>
        )}
      </div>

      <div className="blockly-shell">
        <div ref={containerRef} className="blockly-workspace-container" data-testid="blockly-container" />
        {showMinimap && (
          <Minimap ws={wsRef.current} label={t.editor.minimap} version={version + ready} />
        )}
      </div>
      <p className="muted small editor-foot" data-testid="editor-sync-note">{t.editor.syncNote}</p>
    </section>
  );
});

import React, { forwardRef, useEffect, useImperativeHandle, useMemo, useRef, useState } from "react";
import * as Blockly from "blockly/core";
import "blockly/blocks";
import * as EnMsg from "blockly/msg/en";
import * as FaMsg from "blockly/msg/fa";
import { buildTheme, buildToolbox, definePythoniaBlocks } from "../blockly/blocks";
import { blockMeta, familyMeta, type BlockLang } from "../blockly/messages";
import { loadFileIntoWorkspace, workspaceToStatements } from "../blockly/bridge";
import { searchBlocks } from "../blockly/search";
import { animateSpring } from "../motion";
import { playSound } from "../sound";
import type { FileNode, Stmt } from "../../../../packages/core/src/ir";
import type { PaletteId } from "../../../../packages/core/src/accessibility";
import { narrateFileSummary, narrateNodeById } from "../../../../packages/core/src/narration";
import type { UiMode } from "../simplify";
import { GlossaryTip } from "./GlossaryTip";
import { isNarrowViewport } from "../platform";

let themeSeq = 0;

// Stage 71: slim toolbox strip — decorate stock Blockly categories with an
// emoji icon + full tooltip/aria-label while the visual label is hidden by CSS.
function toolboxIcon(label: string): string {
  const l = label.toLowerCase();
  if (l.includes("data") || label.includes("داده")) return "📦";
  if (l.includes("class") || label.includes("کلاس")) return "🧩";
  if (l.includes("advanced") || label.includes("پیشرفته")) return "⚙️";
  if (l.includes("test") || label.includes("آزمون")) return "🧪";
  if (l.includes("module") || l.includes("import") || label.includes("ماژول")) return "🔌";
  if (l.includes("text") || label.includes("متن")) return "🔤";
  if (l.includes("flow") || label.includes("روال")) return "🔀";
  if (l.includes("input") || label.includes("ورودی")) return "⬇️";
  if (l.includes("pack") || label.includes("بسته")) return "🧰";
  if (l.includes("raw") || label.includes("خام")) return "📝";
  if (l.includes("more") || label.includes("بیشتر")) return "✨";
  return "▫️";
}

function toolboxShortLabel(label: string): string {
  const l = label.toLowerCase();
  const pairs: Array<[string, string, string]> = [
    ["data", "داده", "Data"],
    ["class", "کلاس", "Objects"],
    ["advanced", "پیشرفته", "Advanced"],
    ["test", "آزمون", "Tests"],
    ["module", "ماژول", "Imports"],
    ["text", "متن", "Text"],
    ["flow", "روال", "Flow"],
    ["input", "ورودی", "Input"],
    ["pack", "بسته", "Packs"],
    ["raw", "خام", "Raw"],
    ["more", "بیشتر", "More"],
  ];
  for (const [en, fa, short] of pairs) {
    if (l.includes(en) || label.includes(fa)) return label.includes(fa) || !l.includes(en) ? label.split(/\s+/)[0].slice(0, 7) : short;
  }
  return label.split(/\s+/)[0].slice(0, 7);
}

function decorateToolboxIcons(root: HTMLElement): void {
  try {
    for (const cat of root.querySelectorAll<HTMLElement>(".blocklyToolboxCategoryContainer")) {
      const label = (cat.querySelector(".blocklyToolboxCategoryLabel")?.textContent || cat.textContent || "").trim();
      if (!label) continue;
      cat.setAttribute("title", label);
      cat.setAttribute("aria-label", label);
      const row = cat.querySelector<HTMLElement>(".blocklyToolboxCategory");
      if (row && !row.querySelector(".v7-tb-icon")) {
        const icon = document.createElement("span");
        icon.className = "v7-tb-icon";
        icon.setAttribute("aria-hidden", "true");
        icon.textContent = toolboxIcon(label);
        row.prepend(icon);
      }
      if (row && !row.querySelector(".v7-tb-short")) {
        const short = document.createElement("span");
        short.className = "v7-tb-short";
        short.setAttribute("aria-hidden", "true");
        short.textContent = toolboxShortLabel(label);
        row.append(short);
      }
      if (!cat.hasAttribute("tabindex")) {
        cat.setAttribute("tabindex", "0");
        cat.setAttribute("role", "button");
        cat.addEventListener("keydown", (e) => {
          if (e.key !== "Enter" && e.key !== " ") return;
          e.preventDefault();
          const target = cat.querySelector<HTMLElement>(".blocklyToolboxCategory") || cat;
          const r = target.getBoundingClientRect();
          for (const t of ["pointerdown", "mousedown", "pointerup", "mouseup", "click"]) {
            target.dispatchEvent(t.startsWith("pointer")
              ? new PointerEvent(t, { bubbles: true, cancelable: true, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2, pointerId: 1, pointerType: "mouse", button: 0 })
              : new MouseEvent(t, { bubbles: true, cancelable: true, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2, button: 0 }));
          }
        });
      }
    }
  } catch { /* ignore */ }
}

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
  palette?: PaletteId;
  file: FileNode;
  onChangeBody: (body: Stmt[]) => void;
  onBlockHover?: (ids: string[]) => void;
  onBlockSelect?: (ids: string[]) => void;
  onStudioEvent?: (kind: "add" | "snap" | "delete") => void;
  inlineOutputs?: Record<string, string[]>;
  commentedBlocks?: Record<string, number>;
  mode?: UiMode;
}>(function BlockEditor({ t, lang, palette = "standard", file, onChangeBody, onBlockHover, onBlockSelect, onStudioEvent, inlineOutputs, commentedBlocks, mode = "advanced" }, ref) {
  const containerRef = useRef<HTMLDivElement>(null);
  const shellRef = useRef<HTMLDivElement>(null);
  const fxRef = useRef<HTMLDivElement>(null);
  const wsRef = useRef<Blockly.WorkspaceSvg | null>(null);
  const onChangeRef = useRef(onChangeBody);
  onChangeRef.current = onChangeBody;
  const onBlockHoverRef = useRef(onBlockHover);
  onBlockHoverRef.current = onBlockHover;
  const onBlockSelectRef = useRef(onBlockSelect);
  onBlockSelectRef.current = onBlockSelect;
  const onStudioEventRef = useRef(onStudioEvent);
  onStudioEventRef.current = onStudioEvent;
  const fileRef = useRef(file);
  fileRef.current = file;
  const lastSyncedRef = useRef<string>("");
  const [ready, setReady] = useState(0);
  const [version, setVersion] = useState(0);
  const [query, setQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [toolboxPinned, setToolboxPinned] = useState<boolean>(() => {
    try { return localStorage.getItem("pythonia.toolbox.pinned") === "1"; } catch { return false; }
  });
  const toolboxPinnedRef = useRef(toolboxPinned);
  const lastCategoryIdRef = useRef<string | null>(null);
  useEffect(() => { toolboxPinnedRef.current = toolboxPinned; }, [toolboxPinned]);
  const [activeIndex, setActiveIndex] = useState(0);
  const [showMinimap, setShowMinimap] = useState(true);
  const searchRef = useRef<HTMLInputElement>(null);
  const [bubbles, setBubbles] = useState<Array<{ id: string; lines: string[]; x: number; y: number }>>([]);
  const [commentBadges, setCommentBadges] = useState<Array<{ id: string; count: number; x: number; y: number }>>([]);
  const [narration, setNarration] = useState("");
  const [rejectHint, setRejectHint] = useState(false);
  const rejectCountRef = useRef(0);
  const rejectTimerRef = useRef<number | null>(null);
  const inlineOutputsRef = useRef(inlineOutputs);
  inlineOutputsRef.current = inlineOutputs;
  const commentedRef = useRef(commentedBlocks);
  commentedRef.current = commentedBlocks;
  const manualFxIdsRef = useRef<Set<string>>(new Set());
  const addingRef = useRef(false);
  const connSigRef = useRef<Map<string, string>>(new Map());
  const snapGuardRef = useRef<Map<string, number>>(new Map());
  const animCancelsRef = useRef<Array<() => void>>([]);
  const selectedBlockRef = useRef<string | null>(null);

  const triggerBlockFx = (blockId: string | null, kind: "add" | "snap" | "delete" | "reject" | "duplicate") => {
    const ws = wsRef.current;
    if (!ws) return;
    const shell = shellRef.current;
    if (shell) {
      shell.dataset.lastFx = kind;
      shell.dataset.fxCount = String(Number(shell.dataset.fxCount || "0") + 1);
    }
    if (blockId) {
      let root: any = null;
      try {
        root = (ws.getBlockById(blockId) as any)?.getSvgRoot?.() ?? null;
      } catch { root = null; }
      if (root) {
        const cancel = animateSpring({
          from: 0.84,
          to: 1,
          config: { stiffness: 420, damping: 15, mass: 1, restDelta: 0.002, restSpeed: 0.02 },
          onUpdate: (v) => { try { root.style.setProperty("scale", String(v)); } catch { /* ignore */ } },
          onComplete: () => { try { root.style.removeProperty("scale"); } catch { /* ignore */ } },
        });
        animCancelsRef.current.push(cancel);
        if (animCancelsRef.current.length > 24) animCancelsRef.current.splice(0, animCancelsRef.current.length - 24);
        const fx = fxRef.current;
        if (fx) {
          try {
            const rect = root.getBoundingClientRect();
            const host = fx.getBoundingClientRect();
            if (rect.width > 0 && rect.height > 0) {
              const ring = document.createElement("span");
              ring.className = `snap-ripple ${kind}`;
              ring.style.left = `${rect.left - host.left + rect.width / 2}px`;
              ring.style.top = `${rect.top - host.top + rect.height / 2}px`;
              fx.appendChild(ring);
              setTimeout(() => ring.remove(), 540);
            }
          } catch { /* ignore */ }
        }
      }
    }
    if (!blockId && shell && (kind === "reject" || kind === "delete")) {
      shell.classList.remove("reject-shake");
      void shell.offsetWidth;
      shell.classList.add("reject-shake");
      window.setTimeout(() => shell.classList.remove("reject-shake"), 220);
    }
    if (kind === "delete") playSound("delete");
    else if (kind === "snap") playSound("snap");
    else if (kind === "add" || kind === "duplicate") playSound("add");
    if (kind === "add" || kind === "snap" || kind === "delete") onStudioEventRef.current?.(kind);
  };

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
      if (document.querySelector(".modal-backdrop")) return;
      const target = e.target as HTMLElement | null;
      const inField = !!target && ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName);
      if ((e.ctrlKey || e.metaKey) && (e.key === "k" || e.key === "K")) {
        if (document.querySelector(".modal-backdrop")) return;
        e.preventDefault();
        searchRef.current?.focus();
        searchRef.current?.select();
      } else if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === "d" && !inField) {
        e.preventDefault();
        duplicateSelected();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => { setActiveIndex(0); }, [query]);

  useEffect(() => {
    try { setNarration(narrateFileSummary(file.body, file.name + ".py", lang)); } catch { /* ignore */ }
  }, [file.id, lang]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    Blockly.setLocale((lang === "fa" ? FaMsg : EnMsg) as any);
    definePythoniaBlocks(lang);
    const toolbox = buildToolbox(lang, mode);
    const theme = buildTheme(palette);
    // Stronger magnetic snap radius (default 28px) for a Scratch-like feel.
    try {
      const cfg = (Blockly as any).config;
      if (cfg) {
        cfg.snapRadius = 42;
        cfg.connectingSnapRadius = 42;
      }
    } catch { /* ignore */ }
    // buildTheme uses a fixed registry name; calling it after a remount is fine
    // because Blockly returns/overwrites the theme definition.
    const narrow = isNarrowViewport();
    const ws = Blockly.inject(container, {
      renderer: "zelos",
      theme,
      toolbox,
      rtl: lang === "fa",
      sounds: false,
      trashcan: true,
      grid: { spacing: 24, length: 3, colour: lang === "fa" ? "#e7d9c8" : "#e7d9c8", snap: true },
      zoom: { controls: true, wheel: true, startScale: narrow ? 0.72 : 0.95, maxScale: narrow ? 2.4 : 1.8, minScale: narrow ? 0.35 : 0.45, scaleSpeed: 1.1, pinch: true },
      move: { scrollbars: { horizontal: true, vertical: true }, drag: true, wheel: true },
      media: "media/",
    }) as Blockly.WorkspaceSvg;
    wsRef.current = ws;
    try {
      const checker: any = (ws as any).connectionChecker;
      if (checker && typeof checker.doTypeChecks === "function") {
        const original = checker.doTypeChecks.bind(checker);
        checker.doTypeChecks = (...args: any[]) => {
          const ok = original(...args);
          if (!ok) rejectCountRef.current += 1;
          return ok;
        };
      }
    } catch { /* Blockly API variation */ }
    (globalThis as any).__pythoniaWorkspace = ws;
    (globalThis as any).__pythoniaBlockly = Blockly;
    try {
      // We close the flyout ourselves after a pick unless the toolbox is pinned.
      const flyout: any = (ws as any).getFlyout?.();
      flyout?.setAutoClose?.(false);
    } catch { /* Blockly API variation */ }
    const onToolboxPointer = (e: Event) => {
      const tgt = e.target as Element | null;
      const cat = tgt?.closest?.(".blocklyToolboxCategoryContainer") as HTMLElement | null;
      if (cat?.id) lastCategoryIdRef.current = cat.id;
    };
    container.addEventListener("pointerdown", onToolboxPointer, true);
    container.addEventListener("mousedown", onToolboxPointer, true);
    const decorate = () => decorateToolboxIcons(container);
    decorate();
    window.setTimeout(decorate, 80);
    window.setTimeout(decorate, 420);
    const relayout = () => { try { if (container.isConnected) { ws.resize(); decorate(); } } catch { /* ignore */ } };
    if (typeof document !== "undefined" && document.fonts?.ready) {
      void document.fonts.ready.then(relayout).catch(() => {});
    }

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

    const connSig = (block: any): string => {
      if (!block) return "";
      const parent = typeof block.getParent === "function" ? block.getParent() : null;
      const prev = typeof block.getPreviousBlock === "function" ? block.getPreviousBlock() : null;
      const next = typeof block.getNextBlock === "function" ? block.getNextBlock() : null;
      const targets: string[] = [];
      for (const input of block.inputList ?? []) {
        const target = input?.connection?.targetConnection?.getSourceBlock?.();
        if (target) targets.push(`${input.name}:${target.id}`);
      }
      if (!parent && !prev && !next && targets.length === 0) return "";
      return `${parent?.id ?? ""}|${prev?.id ?? ""}|${next?.id ?? ""}|${targets.sort().join(",")}`;
    };
    const captureConnections = () => {
      const map = new Map<string, string>();
      try {
        for (const b of ws.getAllBlocks(false)) map.set(b.id, connSig(b));
      } catch { /* workspace disposed */ }
      return map;
    };
    connSigRef.current = captureConnections();

    let timer: ReturnType<typeof setTimeout> | null = null;
    const listener = (ev: any) => {
      if (ev.type === Blockly.Events.VIEWPORT_CHANGE) updateAmbience();
      if (ev.type === Blockly.Events.BLOCK_CREATE && !toolboxPinnedRef.current) {
        window.setTimeout(() => {
          try {
            const flyout: any = (ws as any).getFlyout?.();
            flyout?.setVisible?.(false);
            const toolbox: any = (ws as any).getToolbox?.();
            toolbox?.clearSelection?.();
          } catch { /* ignore */ }
        }, 0);
      }
      if (ev.type === Blockly.Events.SELECTED) {
        const id = ev.newElementId as string | undefined;
        selectedBlockRef.current = id && ws.getBlockById(id) ? id : null;
        const ids = id && ws.getBlockById(id) ? ancestorsOf(id) : [];
        onBlockSelectRef.current?.(ids);
        if (id && ws.getBlockById(id)) {
          try {
            const text = narrateNodeById(workspaceToStatements(ws), id, lang);
            if (text) setNarration(text);
          } catch { /* keep last narration */ }
        }
        return;
      }
      if (ev.type === Blockly.Events.BLOCK_DRAG && !ev.isStart) {
        const rejected = rejectCountRef.current;
        rejectCountRef.current = 0;
        if (rejected > 0) {
          triggerBlockFx((ev as any).blockId ?? null, "reject");
          setRejectHint(true);
          if (rejectTimerRef.current) window.clearTimeout(rejectTimerRef.current);
          rejectTimerRef.current = window.setTimeout(() => setRejectHint(false), 2400);
        }
      }
      if (ev.isUiEvent) return;
      if (ev.type === "create") {
        const ids = Array.isArray((ev as any).ids) ? (ev as any).ids : [];
        const bid = (ev as any).blockId ?? ids[0] ?? (ev as any).id;
        if (bid && ws.getBlockById(bid)) {
          if (addingRef.current) {
            manualFxIdsRef.current.add(bid);
            return;
          }
          if (manualFxIdsRef.current.has(bid)) {
            manualFxIdsRef.current.delete(bid);
            return;
          }
          setTimeout(() => triggerBlockFx(bid, "add"), 0);
        }
      }
      if (ev.type === "delete") {
        triggerBlockFx(null, "delete");
      }
      if (ev.type === "move") {
        const bid = (ev as any).blockId ?? (ev as any).block?.id;
        const block = bid ? ws.getBlockById(bid) : null;
        if (block) {
          const sig = connSig(block);
          const prevSig = connSigRef.current.get(bid) ?? "";
          const now = Date.now();
          const last = snapGuardRef.current.get(bid) ?? 0;
          const newParent = (ev as any).newParentId;
          const oldParent = (ev as any).oldParentId;
          const newlyConnected = !!newParent && newParent !== oldParent;
          if ((newlyConnected || (sig && sig !== prevSig)) && now - last > 320) {
            snapGuardRef.current.set(bid, now);
            setTimeout(() => triggerBlockFx(bid, "snap"), 0);
          }
          connSigRef.current.set(bid, sig);
        }
      }
      if (ev.type === "change" && (ev as any).element === "field") {
        connSigRef.current = captureConnections();
      }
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
    let ambRaf = 0;
    const updateAmbience = () => {
      if (ambRaf) return;
      ambRaf = requestAnimationFrame(() => {
        ambRaf = 0;
        try {
          const sx = Number((ws as any).scrollX ?? (ws as any).scroll?.x ?? 0) || 0;
          const sy = Number((ws as any).scrollY ?? (ws as any).scroll?.y ?? 0) || 0;
          const sh = shellRef.current;
          if (sh) {
            sh.style.setProperty("--amb-x", `${Math.round((sx % 180) * 0.35)}px`);
            sh.style.setProperty("--amb-y", `${Math.round((sy % 180) * 0.35)}px`);
          }
        } catch { /* disposed */ }
      });
    };
    container.addEventListener("wheel", updateAmbience, { passive: true });
    updateAmbience();
    ws.addChangeListener(listener);
    setReady((n) => n + 1);
    setVersion((v) => v + 1);

    let resizeTimer: ReturnType<typeof setTimeout> | null = null;
    const scheduleResize = () => {
      if (resizeTimer) clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        resizeTimer = null;
        try {
          Blockly.svgResize(ws);
          (ws as any).resize?.();
          decorate();
        } catch { /* disposed */ }
      }, 80);
    };
    const ro = new ResizeObserver(scheduleResize);
    ro.observe(container);
    window.addEventListener("resize", scheduleResize);
    window.visualViewport?.addEventListener("resize", scheduleResize);
    let dprQuery: MediaQueryList | null = null;
    const onDpr = () => { scheduleResize(); };
    try {
      if (typeof window.matchMedia === "function") dprQuery = window.matchMedia(`(resolution: ${window.devicePixelRatio || 1}dppx)`);
      dprQuery?.addEventListener?.("change", onDpr);
    } catch { /* ignore */ }

    return () => {
      if (timer) clearTimeout(timer);
      if (resizeTimer) clearTimeout(resizeTimer);
      window.removeEventListener("resize", scheduleResize);
      window.visualViewport?.removeEventListener("resize", scheduleResize);
      try { dprQuery?.removeEventListener?.("change", onDpr); } catch { /* ignore */ }
      for (const cancel of animCancelsRef.current.splice(0)) {
        try { cancel(); } catch { /* ignore */ }
      }
      ro.disconnect();
      container.removeEventListener("mouseover", handleOver);
      container.removeEventListener("mouseleave", handleLeave);
      container.removeEventListener("pointerdown", onToolboxPointer, true);
      container.removeEventListener("mousedown", onToolboxPointer, true);
      container.removeEventListener("wheel", updateAmbience);
      if (ambRaf) cancelAnimationFrame(ambRaf);
      ws.removeChangeListener(listener);
      if ((globalThis as any).__pythoniaWorkspace === ws) (globalThis as any).__pythoniaWorkspace = null;
      ws.dispose();
      wsRef.current = null;
    };
  }, [lang, mode]);

  // Pick up external edits (validator fixes, importer, template changes) without
  // reloading the workspace for our own block edits.
  useEffect(() => {
    const ws = wsRef.current;
    if (!ws) return;
    const incoming = JSON.stringify(file.body);
    if (incoming === lastSyncedRef.current) return;
    loadFileIntoWorkspace(ws, file);
    lastSyncedRef.current = incoming;
    try {
      const map = new Map<string, string>();
      for (const b of ws.getAllBlocks(false)) map.set(b.id, "");
      connSigRef.current = map;
    } catch { /* ignore */ }
    setVersion((v) => v + 1);
  }, [file.body, file]);

  // Inline output bubbles: place printed output next to the block that made it.
  useEffect(() => {
    const ws = wsRef.current;
    const shell = shellRef.current;
    if (!ws || !shell) return;
    let raf = 0;
    const update = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const map = inlineOutputsRef.current ?? {};
        const host = shell.getBoundingClientRect();
        const next: Array<{ id: string; lines: string[]; x: number; y: number }> = [];
        for (const [id, lines] of Object.entries(map)) {
          if (!lines || lines.length === 0) continue;
          let root: any = null;
          try { root = (ws.getBlockById(id) as any)?.getSvgRoot?.() ?? null; } catch { root = null; }
          if (!root) continue;
          try {
            const rect = root.getBoundingClientRect();
            if (rect.width <= 0 || rect.height <= 0) continue;
            next.push({
              id,
              lines: lines.slice(0, 6),
              x: Math.max(8, Math.min(host.width - 150, rect.right - host.left + 8)),
              y: Math.max(8, Math.min(host.height - 48, rect.top - host.top + 4)),
            });
          } catch { /* ignore */ }
        }
        setBubbles((prev) => JSON.stringify(prev) === JSON.stringify(next) ? prev : next);
      });
    };
    update();
    const listener = () => update();
    try { ws.addChangeListener(listener); } catch { /* disposed */ }
    window.addEventListener("resize", update);
    const ro = new ResizeObserver(update);
    ro.observe(shell);
    const interval = window.setInterval(update, 700);
    return () => {
      cancelAnimationFrame(raf);
      try { ws.removeChangeListener(listener); } catch { /* disposed */ }
      window.removeEventListener("resize", update);
      ro.disconnect();
      window.clearInterval(interval);
    };
  }, [inlineOutputs, version, ready, lang]);

  // Comment badges: show a small chip near blocks that have open comments.
  useEffect(() => {
    const ws = wsRef.current;
    const shell = shellRef.current;
    if (!ws || !shell) return;
    let raf = 0;
    const update = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const map = commentedRef.current ?? {};
        const host = shell.getBoundingClientRect();
        const next: Array<{ id: string; count: number; x: number; y: number }> = [];
        for (const [id, count] of Object.entries(map)) {
          if (!count) continue;
          let root: any = null;
          try { root = (ws.getBlockById(id) as any)?.getSvgRoot?.() ?? null; } catch { root = null; }
          if (!root) continue;
          try {
            const rect = root.getBoundingClientRect();
            if (rect.width <= 0 || rect.height <= 0) continue;
            next.push({
              id,
              count,
              x: Math.max(4, Math.min(host.width - 42, rect.left - host.left - 8)),
              y: Math.max(4, Math.min(host.height - 26, rect.top - host.top - 10)),
            });
          } catch { /* ignore */ }
        }
        setCommentBadges((prev) => JSON.stringify(prev) === JSON.stringify(next) ? prev : next);
      });
    };
    update();
    const listener = () => update();
    try { ws.addChangeListener(listener); } catch { /* disposed */ }
    window.addEventListener("resize", update);
    const ro = new ResizeObserver(update);
    ro.observe(shell);
    const interval = window.setInterval(update, 700);
    return () => {
      cancelAnimationFrame(raf);
      try { ws.removeChangeListener(listener); } catch { /* disposed */ }
      window.removeEventListener("resize", update);
      ro.disconnect();
      window.clearInterval(interval);
    };
  }, [commentedBlocks, version, ready, lang]);

  const results = useMemo(() => searchBlocks(query, lang, 8), [query, lang]);

  const addBlock = (type: string) => {
    const ws = wsRef.current;
    if (!ws) return;
    const group = Blockly.utils.idGenerator.genUid();
    Blockly.Events.setGroup(group);
    let createdId: string | null = null;
    addingRef.current = true;
    try {
      const block = ws.newBlock(type);
      (block as any).initSvg();
      (block as any).render();
      createdId = block.id;
      manualFxIdsRef.current.add(block.id);
      ws.centerOnBlock(block.id, true);
    } finally {
      addingRef.current = false;
      Blockly.Events.setGroup(false);
    }
    if (createdId) {
      triggerBlockFx(createdId, "add");
      const id = createdId;
      setTimeout(() => manualFxIdsRef.current.delete(id), 320);
    }
    setQuery("");
    setSearchOpen(false);
    setVersion((v) => v + 1);
  };

  const duplicateSelected = () => {
    const ws = wsRef.current;
    if (!ws) return;
    try {
      const block = ((ws as any).getSelected?.() ?? (selectedBlockRef.current ? ws.getBlockById(selectedBlockRef.current) : null));
      if (!block) return;
      const state = Blockly.serialization.blocks.save(block as any);
      if (!state) return;
      const pos = block.getRelativeToSurfaceXY();
      const created = Blockly.serialization.blocks.append(state, ws);
      if (created && typeof (created as any).moveBy === "function") {
        const newPos = created.getRelativeToSurfaceXY();
        (created as any).moveBy(pos.x - newPos.x + 40, 28);
      }
      if (created) {
        try { ws.centerOnBlock(created.id, true); } catch { /* ignore */ }
        triggerBlockFx(created.id, "duplicate");
      }
      setVersion((v) => v + 1);
    } catch { /* ignore */ }
  };
  const tidyBlocks = () => {
    const ws = wsRef.current;
    if (!ws) return;
    try {
      const tops = ws.getTopBlocks(true);
      let y = 24;
      for (const b of tops) {
        const pos = b.getRelativeToSurfaceXY();
        const size = b.getHeightWidth();
        (b as any).moveBy(24 - pos.x, y - pos.y);
        y += size.height + 28;
      }
      try { ws.centerOnBlock(tops[0]?.id ?? null, true); } catch { /* ignore */ }
      setVersion((v) => v + 1);
    } catch { /* ignore */ }
  };
  const undo = () => { try { wsRef.current?.undo(false); } catch { /* empty */ } };
  const redo = () => { try { wsRef.current?.undo(true); } catch { /* empty */ } };
  const zoomFit = () => { try { wsRef.current?.zoomToFit(); } catch { /* empty */ } };
  const zoomBy = (factor: number) => {
    const ws = wsRef.current;
    if (!ws) return;
    try { (ws as any).zoomCenter?.(factor >= 1 ? 1 : -1); return; } catch { /* fall through */ }
    try { (ws as any).setScale?.(ws.getScale() * factor); } catch { /* ignore */ }
  };
  const trashSelected = () => {
    const ws = wsRef.current;
    if (!ws) return;
    try {
      let sel: any = (ws as any).getSelected?.() ?? null;
      if (!sel && selectedBlockRef.current) sel = ws.getBlockById(selectedBlockRef.current);
      if (!sel) {
        try { sel = (ws as any).getAllBlocks?.(false).find((b: any) => b?.isSelected?.()) ?? null; } catch { sel = null; }
      }
      if (sel && sel.isDeletable?.() !== false) { sel.dispose(false); setVersion((v) => v + 1); }
    } catch { /* ignore */ }
  };
  const toggleToolboxPinned = () => {
    setToolboxPinned((v) => {
      const next = !v;
      try { localStorage.setItem("pythonia.toolbox.pinned", next ? "1" : "0"); } catch { /* ignore */ }
      return next;
    });
  };

  return (
    <section className="panel clay editor-panel" aria-label={t.editor.title} data-testid="editor-panel">
      <div className="v7-canvas-floating">
        <span className="v7-file-chip clay" data-testid="file-chip" dir="auto" title={file.name + ".py"}>
          📄 {file.name}.py
        </span>
        <div className="editor-actions row-gap v7-canvas-cluster" role="toolbar" aria-label={t.editor.title}>
          <button className="tool-btn" onClick={undo} title={t.editor.undo} aria-label={t.editor.undo}>↶</button>
          <button className="tool-btn" onClick={redo} title={t.editor.redo} aria-label={t.editor.redo}>↷</button>
          <button className="tool-btn" onClick={zoomFit} title={t.editor.fit} aria-label={t.editor.fit}>⤢</button>
          <button className="tool-btn" onClick={tidyBlocks} title={t.editor.tidy} aria-label={t.editor.tidy} data-testid="tidy-blocks">🧹</button>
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
          <button className="tool-btn" onClick={() => zoomBy(1.2)} title={t.editor.zoomIn} aria-label={t.editor.zoomIn} data-testid="zoom-in">＋</button>
          <button className="tool-btn" onClick={() => zoomBy(0.8)} title={t.editor.zoomOut} aria-label={t.editor.zoomOut} data-testid="zoom-out">－</button>
          <button className="tool-btn" onClick={trashSelected} title={t.editor.trashBlock} aria-label={t.editor.trashBlock} data-testid="trash-selected">🗑</button>
          <button
            className={`tool-btn v7-toolbox-pin ${toolboxPinned ? "active" : ""}`}
            onClick={toggleToolboxPinned}
            title={toolboxPinned ? t.editor.toolboxPinned : t.editor.pinToolbox}
            aria-label={toolboxPinned ? t.editor.toolboxPinned : t.editor.pinToolbox}
            aria-pressed={toolboxPinned}
            data-testid="toolbox-pin"
          >
            📌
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

      <div ref={shellRef} className="blockly-shell v7-canvas-ambience" data-last-fx="" data-fx-count="0">
        <div ref={containerRef} className="blockly-workspace-container" data-testid="blockly-container" />
        <div ref={fxRef} className="block-fx-layer" aria-hidden="true" data-testid="block-fx-layer" />
        <div className="block-bubbles-layer" data-testid="inline-output-layer" aria-live="polite">
          {commentBadges.map((b) => (
            <span
              key={`c-${b.id}`}
              className="block-comment-badge"
              data-testid="block-comment-badge"
              data-block={b.id}
              style={{ left: `${b.x}px`, top: `${b.y}px` }}
              title={t.comments.title}
            >
              💬 {b.count}
            </span>
          ))}
          {bubbles.map((b) => (
            <div
              key={b.id}
              className="block-output-bubble"
              data-testid="inline-output-bubble"
              data-block={b.id}
              style={{ left: `${b.x}px`, top: `${b.y}px` }}
              title={t.liveTools.inlineOutput}
            >
              {b.lines.map((line, i) => (
                <span key={i} dir="ltr" data-testid="inline-output-line">{line}</span>
              ))}
            </div>
          ))}
        </div>
        {showMinimap && (
          <Minimap ws={wsRef.current} label={t.editor.minimap} version={version + ready} />
        )}
      </div>
      <div className="sr-only" role="status" aria-live="polite" aria-atomic="true" data-testid="sr-block-narration">{narration}</div>
      <button
        type="button"
        className="fab"
        data-testid="block-search-fab"
        aria-label={t.editor.searchPlaceholder}
        title={t.editor.searchPlaceholder}
        onClick={() => {
          searchRef.current?.focus();
          searchRef.current?.select();
          setSearchOpen(true);
        }}
      >
        🔍
      </button>
      {rejectHint && (
        <p className="reject-hint clay" role="status" data-testid="reject-hint">{t.editor.incompatibleHint}</p>
      )}
      <p className="muted small editor-foot" data-testid="editor-sync-note">{t.editor.syncNote}</p>
    </section>
  );
});

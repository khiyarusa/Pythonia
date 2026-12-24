import React, { Suspense, lazy, useEffect, useMemo, useReducer, useRef, useState } from "react";
import { contentLang, type Language } from "../i18n";
import { formatInteger } from "../../../../packages/core/src/locale";
import {
  addTreeNode,
  deleteTreeNode,
  exportPreviewEntries,
  findSiblings,
  findTreeNode,
  parentIdOf,
  renameTreeNode,
  replaceInTree,
  type FileNode,
  type FolderNode,
  type NodeKind,
  type ProjectIR,
  type TreeNode,
} from "../../../../packages/core/src/ir";
import { BlockEditor, type BlockEditorHandle } from "./BlockEditor";



import { useModalA11y } from "../a11y";
import { loadV7Prefs, saveV7Prefs } from "../shell";
import { canvasShare, clampDrawerWidth } from "../../../../packages/core/src/layout";
import {
  DEFAULT_PANEL_WIDTHS_72,
  clampPanelWidth,
  initialPanelState,
  isPanelOpen,
  openPanelIds,
  panelMaxWidth,
  panelReducer,
  type PanelEvent,
  type PanelId,
} from "../../../../packages/core/src/panels";


import { LiveInspector } from "./LiveInspector";


import { contextualHints } from "../../../../packages/core/src/learning";
import { dependenciesOf } from "../../../../packages/core/src/packages";
import { useLearningProgress, recordQuestEvent } from "../progress";
import { applyFix, summarizeDiagnostics, validateProject, type Diagnostic } from "../../../../packages/core/src/validator";
import { diffChangeKind } from "../../../../packages/core/src/human-errors";
import { diagnosticText, fixLabel } from "../../../../packages/core/src/diagnostics-i18n";
import { validateNodeName, type NodeNameCheck } from "../../../../packages/core/src/identifiers";
import { Mascot } from "./Mascot";
import { playSound } from "../sound";
import type { MascotMood, ProjectSummary } from "../types";
import type { UiMode } from "../simplify";
import { GuidedPath } from "./GuidedPath";
import { advanceGuided, changeFirstPrintMessage, finishGuided, hasPrintStatement, loadGuided, makePrintStatement, skipGuided, type GuidedState } from "../guided";
import { clearRecoveryNotice, recoveryNotice, saveProjectIR } from "../irStore";
import { FLOW_STEPS, computeFlow, nextFlowHint, pushUndo } from "../../../../packages/core/src/flow";
import { applyAllFixes } from "../../../../packages/core/src/human-errors";
import { TutorialOverlay } from "./TutorialOverlay";
import { ShortcutsDialog } from "./ShortcutsDialog";
import { showToast } from "../toast";
import { isAndroidApp } from "../platform";
import { blockMeta } from "../blockly/messages";
import { selectTips, tipContextKey, type LocalizedText, type TipsContext } from "../../../../packages/core/src/tips";






import {
  buildProjectIndex,
  flattenTreeRows,
  indexProjectInBackground,
  moveTreeSelection,
  searchIndex,
  virtualWindow,
  type ProjectIndex,
} from "../../../../packages/core/src/scale";
import type { StatementCodeCache } from "../../../../packages/core/src/codegen";
import {
  commentCountsByBlock,
  type BlockComment,
  type ClassroomState,
  type ProjectSnapshot,
  type ShareBundle,
} from "../../../../packages/core/src/collab";
import {
  clearClassroom,
  loadClassroom,
  loadComments,
  loadSnapshots,
  saveClassroom,
  saveComments,
  saveSnapshots,
} from "../collabStore";

const ExportDialog = lazy(() => import("./ExportDialog").then((m) => ({ default: m.ExportDialog })));
const PackagesDialog = lazy(() => import("./PackagesDialog").then((m) => ({ default: m.PackagesDialog })));
const DebugDialog = lazy(() => import("./DebugDialog").then((m) => ({ default: m.DebugDialog })));
const TestsDialog = lazy(() => import("./TestsDialog").then((m) => ({ default: m.TestsDialog })));
const ReplDialog = lazy(() => import("./ReplDialog").then((m) => ({ default: m.ReplDialog })));
const ProfilerDialog = lazy(() => import("./ProfilerDialog").then((m) => ({ default: m.ProfilerDialog })));
const ShareDialog = lazy(() => import("./ShareDialog").then((m) => ({ default: m.ShareDialog })));
const CommentsDialog = lazy(() => import("./CommentsDialog").then((m) => ({ default: m.CommentsDialog })));
const HistoryDialog = lazy(() => import("./HistoryDialog").then((m) => ({ default: m.HistoryDialog })));
const ClassroomDialog = lazy(() => import("./ClassroomDialog").then((m) => ({ default: m.ClassroomDialog })));
const DataDialog = lazy(() => import("./DataDialog").then((m) => ({ default: m.DataDialog })));
const MarketplaceDialog = lazy(() => import("./MarketplaceDialog").then((m) => ({ default: m.MarketplaceDialog })));
const LiveCodePanel = lazy(() => import("./LiveCodePanel").then((m) => ({ default: m.LiveCodePanel })));
const RunConsole = lazy(() => import("./RunConsole").then((m) => ({ default: m.RunConsole })));

// Stage 72 choice: a pinned panel survives project switches within this app
// session but resets on app restart/reload (no surprise pinned drawer).
let sessionPinnedPanel: PanelId | null = null;
const TIPS_DISMISSED_KEY = "pythonia.tips.dismissed.v1";
function loadTipsDismissed(): Record<string, string[]> {
  try {
    const raw = localStorage.getItem(TIPS_DISMISSED_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    const out: Record<string, string[]> = {};
    for (const [k, v] of Object.entries(parsed)) {
      if (Array.isArray(v)) out[k] = v.filter((x): x is string => typeof x === "string").slice(-30);
    }
    return out;
  } catch { return {}; }
}
function saveTipsDismissed(next: Record<string, string[]>): void {
  try { localStorage.setItem(TIPS_DISMISSED_KEY, JSON.stringify(next)); } catch { /* ignore */ }
}

const KIND_ICON: Record<NodeKind, string> = { folder: "📁", package: "📦", file: "📄" };
const KIND_COLOR: Record<NodeKind, string> = {
  folder: "var(--fam-structure)",
  package: "var(--fam-advanced)",
  file: "var(--fam-definitions)",
};

interface DialogState {
  mode: "add" | "rename";
  kind: NodeKind;
  targetId?: string; // rename target
  parentId: string | null; // add parent
  initial: string;
}

function NameDialog({
  t,
  state,
  project,
  onClose,
  onApply,
}: {
  t: any;
  state: DialogState;
  project: ProjectIR;
  onClose: () => void;
  onApply: (name: string) => { ok: boolean; error?: NodeNameCheck };
}) {
  const [name, setName] = useState(state.initial);
  const [touched, setTouched] = useState(state.mode === "rename");
  const inputRef = useRef<HTMLInputElement>(null);
  const dialogRef = useRef<HTMLFormElement>(null);
  useModalA11y(dialogRef, onClose);
  useEffect(() => { inputRef.current?.focus(); inputRef.current?.select(); }, []);

  let siblings: string[] = [];
  if (state.mode === "rename" && state.targetId) {
    const found = findSiblings(project.tree, state.targetId);
    siblings = (found?.siblings ?? []).filter((n) => n.id !== state.targetId).map((n) => n.name);
  } else {
    siblings = state.parentId === null
      ? project.tree.map((n) => n.name)
      : ((findTreeNode(project.tree, state.parentId) as FolderNode | null)?.children ?? []).map((n) => n.name);
  }
  const check = validateNodeName(name, state.kind, siblings);
  const showError = touched && !check.ok;
  const suggestion = check.suggestion && check.suggestion !== check.value.trim() ? check.suggestion : null;

  const parentName = state.parentId
    ? findTreeNode(project.tree, state.parentId)?.name ?? ""
    : t.workspace.rootLabel;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setTouched(true);
    if (!check.ok) return;
    const res = onApply(check.value);
    if (!res.ok) setTouched(true);
  };

  const titleKey: Record<string, string> = {
    folder: state.mode === "add" ? "addFolderTitle" : "renameTitle",
    package: state.mode === "add" ? "addPackageTitle" : "renameTitle",
    file: state.mode === "add" ? "addFileTitle" : "renameTitle",
  };

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <form ref={dialogRef} className="modal clay name-dialog" onSubmit={submit} noValidate role="dialog" aria-modal="true" aria-labelledby="name-dialog-title" data-testid="tree-dialog">
        <div className="modal-head">
          <div className="row-gap">
            <span className="dialog-kind-icon" style={{ background: KIND_COLOR[state.kind] }}>{KIND_ICON[state.kind]}</span>
            <div>
              <h2 id="name-dialog-title">{t.workspace[titleKey[state.kind]]}</h2>
              {state.mode === "add" && (
                <p className="muted small">{t.workspace.addingInside.replace("{where}", parentName)}</p>
              )}
            </div>
          </div>
          <button type="button" className="icon-btn" aria-label={t.common.close} onClick={onClose}>✕</button>
        </div>
        <label className="field-label" htmlFor="tree-name-input">{t.workspace.nameLabel}</label>
        <input
          id="tree-name-input"
          ref={inputRef}
          data-testid="tree-name-input"
          className={`text-input ${showError ? "invalid" : ""}`}
          value={name}
          placeholder={state.kind === "file" ? "main" : state.kind === "package" ? "helpers" : "app"}
          onChange={(e) => setName(e.target.value)}
          onBlur={() => setTouched(true)}
          aria-invalid={showError}
          dir="ltr"
        />
        {showError ? (
          <div className="field-error" role="alert" data-testid="tree-error">
            <span>{t.workspace.nameErrors[check.code!]}</span>
            {suggestion && (
              <button type="button" className="suggestion-btn" data-testid="tree-suggestion" onClick={() => { setName(suggestion); setTouched(true); }}>
                {t.workspace.useSuggestion.replace("{name}", suggestion)}
              </button>
            )}
          </div>
        ) : (
          <p className="field-hint">{t.workspace.nameHint}</p>
        )}
        <div className="modal-actions">
          <button type="button" className="btn ghost" onClick={onClose}>{t.common.cancel}</button>
          <button type="submit" className="btn primary" data-testid="tree-confirm">
            {state.mode === "add" ? t.workspace.add : t.common.save}
          </button>
        </div>
      </form>
    </div>
  );
}

function TreeNodeRow({
  node,
  depth,
  selectedId,
  collapsed,
  onSelect,
  onToggle,
}: {
  node: TreeNode;
  depth: number;
  selectedId: string | null;
  collapsed: Set<string>;
  onSelect: (id: string) => void;
  onToggle: (id: string) => void;
}) {
  const hasChildren = node.kind !== "file" && node.children.length > 0;
  const isCollapsed = collapsed.has(node.id);
  return (
    <div className="tree-branch" role="treeitem" aria-expanded={node.kind !== "file" ? !isCollapsed : undefined} aria-selected={selectedId === node.id}>
      <div
        className={`tree-node ${selectedId === node.id ? "selected" : ""} kind-${node.kind}`}
        style={{ marginInlineStart: `${depth * 20}px`, ["--node-color" as any]: KIND_COLOR[node.kind] }}
        data-testid="tree-node"
        data-kind={node.kind}
        data-name={node.name}
        data-node-id={node.id}
        onClick={() => onSelect(node.id)}
        onDoubleClick={() => (node.kind !== "file" ? onToggle(node.id) : onSelect(node.id))}
      >
        {node.kind !== "file" ? (
          <button
            type="button"
            className="tree-caret"
            aria-label={isCollapsed ? "Expand" : "Collapse"}
            onClick={(e) => { e.stopPropagation(); onToggle(node.id); }}
          >
            {isCollapsed ? "▸" : "▾"}
          </button>
        ) : (
          <span className="tree-caret-spacer" aria-hidden="true" />
        )}
        <span className="tree-icon" aria-hidden="true">{KIND_ICON[node.kind]}</span>
        <span className="tree-name" dir="auto">{node.name}{node.kind === "file" ? ".py" : ""}</span>
        {node.kind === "package" && <span className="tree-tag">pkg</span>}
        {node.kind !== "file" && !hasChildren && <span className="tree-empty-hint">∅</span>}
      </div>
      {node.kind !== "file" && !isCollapsed && node.children.length > 0 && (
        <div className="tree-children" role="group">
          {node.children.map((child) => (
            <TreeNodeRow
              key={child.id}
              node={child}
              depth={depth + 1}
              selectedId={selectedId}
              collapsed={collapsed}
              onSelect={onSelect}
              onToggle={onToggle}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function allFiles(tree: TreeNode[]): FileNode[] {
  const out: FileNode[] = [];
  const walk = (nodes: TreeNode[]) => {
    for (const n of nodes) {
      if (n.kind === "file") out.push(n);
      else walk(n.children);
    }
  };
  walk(tree);
  return out;
}

export function Workspace({
  t,
  lang,
  palette,
  mode = "beginner",
  projectSummary,
  project,
  onChange,
  onBackHome,
  onImportShared,
}: {
  t: any;
  lang: Language;
  palette: "standard" | "deuteranopia" | "tritanopia";
  mode?: UiMode;
  projectSummary: ProjectSummary;
  project: ProjectIR;
  onChange: (next: ProjectIR) => void;
  onBackHome: () => void;
  onImportShared?: (project: ProjectIR, meta: ShareBundle) => void;
}) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const [dialog, setDialog] = useState<DialogState | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [savedAt, setSavedAt] = useState<string>("");
  const [saveError, setSaveError] = useState(false);
  const [activeFileId, setActiveFileId] = useState<string | null>(() => allFiles(project.tree)[0]?.id ?? null);
  const [flowHintHidden, setFlowHintHidden] = useState(false);
  const [fixNotice, setFixNotice] = useState<string>("");
  const [undoFixProject, setUndoFixProject] = useState<ProjectIR | null>(null);
  const [lastChange, setLastChange] = useState<{ kind: "same" | "added" | "removed" | "changed"; file: string } | null>(null);
  const [exportOpen, setExportOpen] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [running, setRunning] = useState(false);
  const [packagesOpen, setPackagesOpen] = useState(false);
  const [debugOpen, setDebugOpen] = useState(false);
  const [testsOpen, setTestsOpen] = useState(false);
  const [replOpen, setReplOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [inlineOutputs, setInlineOutputs] = useState<Record<string, string[]>>({});
  const [shareOpen, setShareOpen] = useState(false);
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [classroomOpen, setClassroomOpen] = useState(false);
  const [dataOpen, setDataOpen] = useState(false);
  const [marketplaceOpen, setMarketplaceOpen] = useState(false);
  const [treeQuery, setTreeQuery] = useState("");
  const [treeIndex, setTreeIndex] = useState<ProjectIndex | null>(null);
  const [indexProgress, setIndexProgress] = useState<{ done: number; total: number } | null>(null);
  const [treeScrollTop, setTreeScrollTop] = useState(0);
  const initialV7 = loadV7Prefs();
  const [panels, dispatchPanel] = useReducer(panelReducer, undefined, () => {
    let base = initialPanelState({
      panelWidths: initialV7.panelWidths,
      fullscreen: initialV7.fullscreen,
    });
    const legacyOpen = initialV7.openPanel;
    if (legacyOpen === "files" || legacyOpen === "code" || legacyOpen === "console") {
      base = panelReducer(base, { type: "open", panel: legacyOpen });
    }
    if (sessionPinnedPanel) {
      base = { ...base, pinned: sessionPinnedPanel, focus: { kind: "panel", panel: sessionPinnedPanel } };
    }
    return base;
  });
  const openPanels = openPanelIds(panels);
  const drawer = openPanels.find((id): id is "files" | "code" | "console" => id === "files" || id === "code" || id === "console") ?? null;
  const drawerWidth = drawer ? panels.widths[drawer] : panels.widths.files;
  const canvasFull = panels.fullscreen;
  const setCanvasFull = (next: boolean | ((v: boolean) => boolean)) => {
    const value = typeof next === "function" ? next(panels.fullscreen) : next;
    dispatchPanel({ type: "setFullscreen", fullscreen: value });
  };
  const [canvasPercent, setCanvasPercent] = useState(75);
  const [recovered, setRecovered] = useState(() => recoveryNotice(project.id));
  const [tutorialOpen, setTutorialOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const undoPastRef = useRef<ProjectIR[]>([]);
  const undoFutureRef = useRef<ProjectIR[]>([]);
  const prevProjectRef = useRef(project);
  const skipHistoryRef = useRef(false);
  const [undoCount, setUndoCount] = useState(0);
  const [redoCount, setRedoCount] = useState(0);
  const canvasRef = useRef<HTMLDivElement>(null);
  const drawerRef = useRef<HTMLDivElement>(null);
  const resizeRef = useRef<{ startX: number; startW: number } | null>(null);
  const lastFocusRef = useRef<HTMLElement | null>(null);
  const codegenCacheRef = useRef<StatementCodeCache>(new Map());
  const [comments, setComments] = useState<BlockComment[]>(() => loadComments());
  const [snapshots, setSnapshots] = useState<ProjectSnapshot[]>(() => loadSnapshots());
  const [classroom, setClassroom] = useState<ClassroomState | null>(() => loadClassroom());
  const lastProjectIdRef = useRef(projectSummary.id);
  const [guided, setGuided] = useState<GuidedState | null>(() => {
    const g = loadGuided();
    return g.status === "active" ? g : null;
  });

  const guidedAddBlock = () => {
    if (!activeFile || !guided) return;
    if (!hasPrintStatement(activeFile.body)) {
      const body = [...activeFile.body, makePrintStatement("Hello!")];
      onChange({
        ...project,
        tree: replaceInTree(project.tree, activeFile.id, { ...activeFile, body }),
        updatedAt: new Date().toISOString(),
      });
      recordQuestEvent("add-block");
      react("happy", "mascotBlockAdded", 2200);
    }
    setGuided(advanceGuided(guided, 1));
  };

  const guidedChangeMessage = (text: string) => {
    if (!activeFile || !guided) return;
    const body = changeFirstPrintMessage(activeFile.body, text);
    onChange({
      ...project,
      tree: replaceInTree(project.tree, activeFile.id, { ...activeFile, body }),
      updatedAt: new Date().toISOString(),
    });
    recordQuestEvent("edit-blocks");
    setGuided(advanceGuided(guided, 3));
  };

  const guidedSkip = () => {
    if (!guided) return;
    skipGuided(guided);
    setGuided(null);
  };

  const guidedFinish = () => {
    if (!guided) return;
    const done = finishGuided(guided);
    setGuided(done);
    playSound("success");
    celebrate();
  };

  const updateComments = (next: BlockComment[]) => {
    setComments(next);
    saveComments(next);
  };
  const updateSnapshots = (next: ProjectSnapshot[]) => {
    setSnapshots(next);
    saveSnapshots(next);
  };
  const updateClassroom = (next: ClassroomState | null) => {
    setClassroom(next);
    if (next) saveClassroom(next);
    else clearClassroom();
  };
  const shippedCommentCounts = useMemo(() => commentCountsByBlock(comments, project.id), [comments, project.id]);
  const toggleClassroomTask = (task: string) => {
    if (!classroom) return;
    const done = classroom.doneTasks.includes(task)
      ? classroom.doneTasks.filter((x) => x !== task)
      : [...classroom.doneTasks, task];
    updateClassroom({ ...classroom, doneTasks: done });
  };
  const [hintIndex, setHintIndex] = useState(0);
  const [hintHidden, setHintHidden] = useState(false);
  const [dismissedTips, setDismissedTips] = useState<Record<string, string[]>>(() => loadTipsDismissed());
  const [reaction, setReaction] = useState<{ mood: MascotMood; key: string | null }>({ mood: "happy", key: null });
  const reactionTimerRef = useRef<number | null>(null);
  const [confettiKey, setConfettiKey] = useState(0);
  const confettiTimerRef = useRef<number | null>(null);
  const learning = useLearningProgress();
  const editorRef = useRef<BlockEditorHandle>(null);
  const [blockHover, setBlockHover] = useState<string[]>([]);
  const [blockSelect, setBlockSelect] = useState<string[]>([]);
  const [codeHoverOwner, setCodeHoverOwner] = useState<string | null>(null);
  const activeBlockIds = codeHoverOwner ? [codeHoverOwner] : blockHover.length ? blockHover : blockSelect;

  useEffect(() => {
    // Skip the initial mount: state initializers already match the project.
    // Only reset when switching to a different project while mounted, so a
    // very fast first click is never cleared by a post-mount effect.
    if (lastProjectIdRef.current === projectSummary.id) return;
    lastProjectIdRef.current = projectSummary.id;
    setSelectedId(null);
    setCollapsed(new Set());
    setConfirmDelete(false);
    setDialog(null);
    setActiveFileId(allFiles(project.tree)[0]?.id ?? null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectSummary.id]);

  useEffect(() => {
    return () => {
      if (reactionTimerRef.current) window.clearTimeout(reactionTimerRef.current);
      if (confettiTimerRef.current) window.clearTimeout(confettiTimerRef.current);
    };
  }, []);

  // Stage 72: remember per-panel widths and fullscreen; pinned survives only
  // project switches inside this session (module variable above).
  useEffect(() => {
    sessionPinnedPanel = panels.pinned;
  }, [panels.pinned]);

  // Prefetch panel chunks after the shell mounts (keeps entry bundle light,
  // but first open is instant once the workspace has settled).
  useEffect(() => {
    void import("./LiveCodePanel");
    void import("./RunConsole");
  }, []);

  useEffect(() => {
    saveV7Prefs({ panelWidths: panels.widths, openPanel: drawer, fullscreen: panels.fullscreen });
  }, [panels.widths, drawer, panels.fullscreen]);

  useEffect(() => {
    const onResize = () => dispatchPanel({ type: "viewportResize", viewportWidth: window.innerWidth, phone: window.innerWidth <= 760 });
    onResize();
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  // Stage 42: workspace-level undo/redo history for whole-project changes.
  useEffect(() => {
    const prev = prevProjectRef.current;
    if (skipHistoryRef.current) {
      skipHistoryRef.current = false;
      prevProjectRef.current = project;
      return;
    }
    if (prev && prev.id === project.id && prev !== project) {
      undoPastRef.current = pushUndo(undoPastRef.current, prev);
      undoFutureRef.current = [];
      setUndoCount(undoPastRef.current.length);
      setRedoCount(0);
    }
    prevProjectRef.current = project;
  }, [project]);

  const undoProject = () => {
    const prev = undoPastRef.current[undoPastRef.current.length - 1];
    if (!prev) return;
    undoPastRef.current = undoPastRef.current.slice(0, -1);
    undoFutureRef.current = [...undoFutureRef.current, project];
    skipHistoryRef.current = true;
    prevProjectRef.current = prev;
    setUndoCount(undoPastRef.current.length);
    setRedoCount(undoFutureRef.current.length);
    onChange(prev);
  };
  const redoProject = () => {
    const next = undoFutureRef.current[undoFutureRef.current.length - 1];
    if (!next) return;
    undoFutureRef.current = undoFutureRef.current.slice(0, -1);
    undoPastRef.current = [...undoPastRef.current, project];
    skipHistoryRef.current = true;
    prevProjectRef.current = next;
    setUndoCount(undoPastRef.current.length);
    setRedoCount(undoFutureRef.current.length);
    onChange(next);
  };

  useEffect(() => {
    const measure = () => {
      const el = canvasRef.current;
      if (!el) return;
      // Honest metric: measure the Blockly SVG surface (docs/120 §4), never a wrapper.
      const surface = el.querySelector(".blocklySvg") as HTMLElement | null;
      const target = surface ?? el;
      const r = target.getBoundingClientRect();
      const share = canvasShare({ width: r.width, height: r.height }, { width: window.innerWidth, height: window.innerHeight });
      setCanvasPercent(Math.round(share * 100));
    };
    measure();
    const ro = new ResizeObserver(measure);
    if (canvasRef.current) ro.observe(canvasRef.current);
    const firstSvg = canvasRef.current?.querySelector(".blocklySvg");
    if (firstSvg) ro.observe(firstSvg);
    const t = window.setTimeout(measure, 350);
    window.addEventListener("resize", measure);
    return () => { window.clearTimeout(t); ro.disconnect(); window.removeEventListener("resize", measure); };
  }, [drawer, panels.pinned, panels.unpinned, canvasFull, projectSummary.id]);

  const setDrawer = (next: "files" | "code" | "console" | null, mode: "open" | "toggle" = "open") => {
    if (next === null) {
      if (panels.unpinned) dispatchPanel({ type: "canvasClick" });
      else if (panels.pinned) dispatchPanel({ type: "close" });
      return;
    }
    if (mode === "toggle") {
      if (!isPanelOpen(panels, next) && next === "code") recordQuestEvent("open-code-drawer");
      dispatchPanel({ type: "toggle", panel: next });
    } else {
      dispatchPanel({ type: "open", panel: next });
    }
  };
  const toggleDrawer = (next: "files" | "code" | "console") => {
    if (!isPanelOpen(panels, next) && next === "code") recordQuestEvent("open-code-drawer");
    dispatchPanel({ type: "toggle", panel: next });
  };
  const togglePanel = (id: PanelId) => {
    if (!isPanelOpen(panels, id) && id === "code") recordQuestEvent("open-code-drawer");
    dispatchPanel({ type: "toggle", panel: id });
  };
  const closePanel = (id: PanelId) => {
    if (isPanelOpen(panels, id)) dispatchPanel({ type: "toggle", panel: id });
  };
  const panelCloseAll = () => {
    dispatchPanel({ type: "canvasClick" });
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (document.querySelector(".modal-backdrop")) return;
      const target = e.target as HTMLElement | null;
      const inField = !!target && ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName);
      if (e.key === "Escape" && !inField) {
        if (panels.unpinned || panels.pinned || panels.fullscreen) {
          e.preventDefault();
          dispatchPanel({ type: "escape" });
          return;
        }
      }
      if ((e.ctrlKey || e.metaKey) && !e.altKey && !inField && ["1", "2", "3"].includes(e.key)) {
        e.preventDefault();
        toggleDrawer(e.key === "1" ? "files" : e.key === "2" ? "code" : "console");
      } else if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === "f") {
        e.preventDefault();
        setCanvasFull((v) => !v);
      } else if (e.key === "?" && !inField) {
        e.preventDefault();
        setShortcutsOpen(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [drawer, panels.unpinned, panels.pinned, panels.fullscreen, canvasFull]);

  useEffect(() => {
    const focus = panels.focus;
    if (focus.kind === "rail" && focus.panel) {
      const id = focus.panel;
      const el = document.querySelector<HTMLButtonElement>(`[data-testid="rail-${id}"]`);
      if (el && el.getClientRects().length > 0) el.focus({ preventScroll: true });
      else document.querySelector<HTMLButtonElement>('[data-testid="more-tools-toggle"]')?.focus({ preventScroll: true });
      return;
    }
    if (focus.kind !== "panel" || !focus.panel) return;
    const panelId = focus.panel;
    const host = document.querySelector<HTMLElement>(`[data-panel-host="${panelId}"]`);
    if (!host) return;
    const tmr = window.setTimeout(() => {
      if (!document.contains(host)) return;
      if (host.contains(document.activeElement)) return;
      const first = host.querySelector<HTMLElement>("button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex='-1'])");
      (first ?? host).focus({ preventScroll: true });
    }, 30);
    let onTrap: ((e: KeyboardEvent) => void) | null = null;
    if (panels.unpinned === panelId) {
      onTrap = (e: KeyboardEvent) => {
        if (e.key !== "Tab") return;
        if (!host.contains(document.activeElement)) return;
        const list = Array.from(host.querySelectorAll<HTMLElement>("button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex='-1'])"))
          .filter((n) => n.offsetParent !== null || n.getClientRects().length > 0);
        if (!list.length) { e.preventDefault(); host.focus(); return; }
        const idx = list.indexOf(document.activeElement as HTMLElement);
        if (e.shiftKey && idx <= 0) { e.preventDefault(); list[list.length - 1].focus(); }
        else if (!e.shiftKey && (idx === -1 || idx === list.length - 1)) { e.preventDefault(); list[0].focus(); }
      };
      document.addEventListener("keydown", onTrap, true);
    }
    return () => {
      window.clearTimeout(tmr);
      if (onTrap) document.removeEventListener("keydown", onTrap, true);
    };
  }, [panels.focus.kind, panels.focus.panel, panels.unpinned]);

  const inputPanelWidth = (viewportWidth = window.innerWidth) => viewportWidth <= 760;
  const resizePanelTo = (id: PanelId, width: number) => {
    dispatchPanel({ type: "resize", panel: id, width, viewportWidth: window.innerWidth, phone: inputPanelWidth() });
  };
  const resetPanelWidth = (id: PanelId) => resizePanelTo(id, DEFAULT_PANEL_WIDTHS_72[id]);
  const onPanelSeparatorKey = (id: PanelId, e: React.KeyboardEvent) => {
    const cur = panels.widths[id];
    const step = e.shiftKey ? 48 : 16;
    const max = Math.max(240, panelMaxWidth(window.innerWidth, inputPanelWidth()));
    if (e.key === "ArrowLeft") { e.preventDefault(); resizePanelTo(id, Math.min(max, cur + step)); }
    else if (e.key === "ArrowRight") { e.preventDefault(); resizePanelTo(id, Math.max(240, cur - step)); }
    else if (e.key === "Home") { e.preventDefault(); resizePanelTo(id, 240); }
    else if (e.key === "End") { e.preventDefault(); resizePanelTo(id, max); }
  };
  const startDrawerResize = (id: PanelId, e: React.PointerEvent) => {
    e.preventDefault();
    const startW = panels.widths[id];
    resizeRef.current = { startX: e.clientX, startW };
    const onMove = (ev: PointerEvent) => {
      const s = resizeRef.current;
      if (!s) return;
      // Panels are anchored to the physical right rail in both directions:
      // dragging the left separator left grows the panel.
      const delta = s.startX - ev.clientX;
      resizePanelTo(id, clampPanelWidth(s.startW + delta, window.innerWidth, inputPanelWidth()));
    };
    const onUp = () => {
      resizeRef.current = null;
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  };

  const react = (mood: MascotMood, key: string | null, ms = 2400) => {
    if (reactionTimerRef.current) {
      window.clearTimeout(reactionTimerRef.current);
      reactionTimerRef.current = null;
    }
    setReaction({ mood, key });
    if (ms > 0) {
      reactionTimerRef.current = window.setTimeout(() => {
        setReaction({ mood: "happy", key: null });
        reactionTimerRef.current = null;
      }, ms);
    }
  };

  const celebrate = () => {
    setConfettiKey((k) => k + 1);
    if (confettiTimerRef.current) window.clearTimeout(confettiTimerRef.current);
    confettiTimerRef.current = window.setTimeout(() => {
      setConfettiKey(0);
      confettiTimerRef.current = null;
    }, 1250);
  };

  const activeFile = useMemo(() => {
    if (activeFileId) {
      const found = findTreeNode(project.tree, activeFileId);
      if (found && found.kind === "file") return found;
    }
    return allFiles(project.tree)[0] ?? null;
  }, [project.tree, activeFileId]);

  // autosave whenever the IR changes
  useEffect(() => {
    const ok = saveProjectIR(project);
    if (ok) {
      setSavedAt(new Date().toISOString());
      setSaveError(false);
    } else {
      setSaveError(true);
    }
  }, [project]);

  // Background indexing keeps huge projects responsive while enabling search.
  useEffect(() => {
    let cancelTimer: number | null = null;
    let handle: ReturnType<typeof indexProjectInBackground> | null = null;
    cancelTimer = window.setTimeout(() => {
      setIndexProgress({ done: 0, total: 0 });
      handle = indexProjectInBackground(project, {
        chunkSize: 400,
        onProgress: (done, total) => setIndexProgress({ done, total }),
      });
      handle.promise
        .then((idx) => { setTreeIndex(idx); setIndexProgress(null); })
        .catch(() => { /* cancelled or replaced */ });
    }, 140);
    return () => {
      if (cancelTimer !== null) window.clearTimeout(cancelTimer);
      handle?.cancel();
    };
  }, [project]);

  const treeRows = useMemo(() => flattenTreeRows(project.tree, collapsed), [project.tree, collapsed]);
  const virtualizeTree = treeRows.length > 60;
  const treeWindow = useMemo(
    () => (virtualizeTree ? virtualWindow(treeRows.length, treeScrollTop, 420, 44, 6) : { start: 0, end: treeRows.length, topPad: 0, bottomPad: 0, total: treeRows.length }),
    [virtualizeTree, treeRows.length, treeScrollTop],
  );
  const searchHits = useMemo(
    () => (treeIndex && treeQuery.trim() ? searchIndex(treeIndex, treeQuery, 40) : []),
    [treeIndex, treeQuery],
  );
  const openSearchHit = (hit: { id: string; fileId: string }) => {
    const fileNode = findTreeNode(project.tree, hit.fileId);
    if (fileNode && fileNode.kind === "file") {
      setActiveFileId(hit.fileId);
      setSelectedId(hit.fileId);
    }
    setBlockSelect([hit.id]);
    window.setTimeout(() => editorRef.current?.focusBlock(hit.id), 320);
  };
  const onTreeKeyDown = (e: React.KeyboardEvent) => {
    if (treeRows.length === 0) return;
    if (["ArrowDown", "ArrowUp", "Home", "End"].includes(e.key)) {
      e.preventDefault();
      const next = moveTreeSelection(treeRows, selectedId, e.key as any);
      if (next) {
        setSelectedId(next);
        setConfirmDelete(false);
        const n = findTreeNode(project.tree, next);
        if (n && n.kind === "file") setActiveFileId(next);
      }
    } else if (e.key === "ArrowRight" && selectedId) {
      const n = findTreeNode(project.tree, selectedId);
      if (n && n.kind !== "file" && collapsed.has(n.id)) { e.preventDefault(); setCollapsed((prev) => { const nx = new Set(prev); nx.delete(n.id); return nx; }); }
    } else if (e.key === "ArrowLeft" && selectedId) {
      const n = findTreeNode(project.tree, selectedId);
      if (n && n.kind !== "file" && !collapsed.has(n.id)) { e.preventDefault(); setCollapsed((prev) => { const nx = new Set(prev); nx.add(n.id); return nx; }); }
      else if (parentId) { e.preventDefault(); setSelectedId(parentId); }
    } else if (e.key === "F2" && selected) {
      e.preventDefault(); openRename();
    } else if (e.key === "Delete" && selected) {
      e.preventDefault(); setConfirmDelete(true);
    }
  };

  const selected = selectedId ? findTreeNode(project.tree, selectedId) : null;
  const parentId = selectedId ? (parentIdOf(project.tree, selectedId) ?? null) : null;
  // Where a new node goes: inside selected folder/package, or beside a file, or root.
  const addParentId: string | null = selected
    ? selected.kind === "file"
      ? parentId
      : selected.id
    : null;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || !e.altKey) return;
      if (document.querySelector(".modal-backdrop")) return;
      const target = e.target as HTMLElement | null;
      if (target && ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)) return;
      const key = e.key.toLowerCase();
      if (key === "f") { e.preventDefault(); setDialog({ mode: "add", kind: "file", parentId: addParentId, initial: "" }); }
      else if (key === "d") { e.preventDefault(); setDialog({ mode: "add", kind: "folder", parentId: addParentId, initial: "" }); }
      else if (key === "p") { e.preventDefault(); setDialog({ mode: "add", kind: "package", parentId: addParentId, initial: "" }); }
      else if (key === "r" && selected) { e.preventDefault(); setDialog({ mode: "rename", kind: selected.kind, targetId: selected.id, parentId: null, initial: selected.name }); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [addParentId, selected]);


  const diagnostics = useMemo(() => validateProject(project), [project]);
  const diagSummary = useMemo(() => summarizeDiagnostics(diagnostics), [diagnostics]);
  const hasProblems = diagnostics.length > 0;

  useEffect(() => {
    if (hasProblems && !isPanelOpen(panels, "problems")) {
      dispatchPanel({ type: "open", panel: "problems" });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [diagnostics.length]);

  useEffect(() => {
    setBlockHover([]);
    setBlockSelect([]);
    setCodeHoverOwner(null);
    setInlineOutputs({});
  }, [activeFile?.id]);

  useEffect(() => {
    setHintIndex(0);
    setHintHidden(false);
  }, [projectSummary.id]);

  useEffect(() => {
    const onPanel = (ev: Event) => {
      const detail = (ev as CustomEvent).detail;
      if (detail === "export") setExportOpen(true);
      else if (detail === "packages") setPackagesOpen(true);
      else if (detail === "data") setDataOpen(true);
      else if (detail === "marketplace") setMarketplaceOpen(true);
    };
    window.addEventListener("pythonia-open-panel", onPanel);
    return () => window.removeEventListener("pythonia-open-panel", onPanel);
  }, []);

  const focusDiagnostic = (d: Diagnostic) => {
    if (d.fileId && findTreeNode(project.tree, d.fileId)?.kind === "file") {
      setActiveFileId(d.fileId);
      setSelectedId(d.fileId);
      return;
    }
    if (d.nodeId && findTreeNode(project.tree, d.nodeId)) {
      setSelectedId(d.nodeId);
      const n = findTreeNode(project.tree, d.nodeId)!;
      if (n.kind === "file") setActiveFileId(n.id);
    }
  };

  const handleFix = (d: Diagnostic) => {
    const res = applyFix(project, d);
    if (res.ok) {
      setUndoFixProject(project);
      onChange(res.project);
      setLastChange({ kind: "changed", file: d.path ?? "project" });
      recordQuestEvent("fix-problem");
      react("happy", "mascotFixed", 2200);
      playSound("snap");
      const txt = diagnosticText(d, contentLang(lang));
      setFixNotice(`${t.problems.fixed}: ${txt.title}`);
      setTimeout(() => setFixNotice(""), 6000);
    } else {
      setFixNotice(t.problems.fixFailed);
      setTimeout(() => setFixNotice(""), 2600);
    }
  };

  const handleFixAll = () => {
    const res = applyAllFixes(project);
    if (!res.ok) return;
    setUndoFixProject(project);
    onChange(res.project);
    recordQuestEvent("fix-problem");
    react("happy", "mascotFixed", 2200);
    playSound("snap");
    setFixNotice(t.v4flow.fixAllDone.replace("{count}", String(res.fixed)));
    setTimeout(() => setFixNotice(""), 6000);
  };

  const undoLastFix = () => {
    if (!undoFixProject) return;
    onChange(undoFixProject);
    setUndoFixProject(null);
    setFixNotice("");
    setLastChange({ kind: "changed", file: "project" });
  };

  const problemWords = (() => {
    if (lang === "en") {
      const e = `${diagSummary.errors} ${diagSummary.errors === 1 ? t.problems.error : t.problems.errors}`;
      const w = `${diagSummary.warnings} ${diagSummary.warnings === 1 ? t.problems.warning : t.problems.warnings}`;
      return diagSummary.warnings ? `${e} · ${w}` : e;
    }
    return `${diagSummary.errors} ${t.problems.errors} · ${diagSummary.warnings} ${t.problems.warnings}`;
  })();

  const preview = useMemo(() => exportPreviewEntries(project.tree), [project.tree]);
  const counts = useMemo(() => {
    const c = { folder: 0, package: 0, file: 0 };
    const walk = (nodes: TreeNode[]) => {
      for (const n of nodes) {
        c[n.kind] += 1;
        if (n.kind !== "file") walk(n.children);
      }
    };
    walk(project.tree);
    return c;
  }, [project.tree]);

  const hintList = useMemo(() => contextualHints({
    fileCount: counts.file,
    diagnosticsErrors: diagSummary.errors,
    diagnosticsWarnings: diagSummary.warnings,
    hasRun: !!learning.events["run-program"],
    hasExported: !!learning.events["export-project"],
    hasDeps: dependenciesOf(project).length > 0,
    selectedKind: selected?.kind ?? null,
  }, contentLang(lang)), [counts.file, diagSummary.errors, diagSummary.warnings, learning.events, project, selected?.kind, lang]);

  const tipLang = contentLang(lang);
  const selectedTipBlockId = blockSelect[0] ?? blockHover[0] ?? null;
  const selectedTipBlockType = useMemo(() => {
    if (!selectedTipBlockId) return null;
    try {
      const ws = (globalThis as any).__pythoniaWorkspace;
      return ws?.getBlockById?.(selectedTipBlockId)?.type ?? null;
    } catch { return null; }
  }, [selectedTipBlockId, activeFile?.id, project]);
  const availableTipBlockTypes = useMemo(() => {
    try {
      const ws = (globalThis as any).__pythoniaWorkspace;
      const arr: any[] = ws?.getAllBlocks?.(false) ?? [];
      const types = arr.map((b) => b.type).filter((x): x is string => typeof x === "string");
      if (selectedTipBlockType) types.push(selectedTipBlockType);
      return [...new Set(types)];
    } catch {
      return selectedTipBlockType ? [selectedTipBlockType] : [];
    }
  }, [project, activeFile?.id, selectedTipBlockType]);
  const tipSelection = useMemo(() => {
    if (!selectedTipBlockType) return null;
    const en = blockMeta("en").find((m) => m.type === selectedTipBlockType);
    const fa = blockMeta("fa").find((m) => m.type === selectedTipBlockType);
    if (!en || !fa) return null;
    return {
      blockType: selectedTipBlockType,
      name: { en: en.name, fa: fa.name },
      desc: { en: en.desc, fa: fa.desc },
      example: { en: en.example, fa: fa.example },
    };
  }, [selectedTipBlockType]);
  const firstDiagnostic = diagnostics[0] ?? null;
  const tipError = useMemo(() => {
    if (!firstDiagnostic) return null;
    const en = diagnosticText(firstDiagnostic, "en");
    const fa = diagnosticText(firstDiagnostic, "fa");
    return { id: firstDiagnostic.id, title: { en: en.title, fa: fa.title }, detail: { en: en.detail, fa: fa.detail }, fixable: !!firstDiagnostic.fix };
  }, [firstDiagnostic]);
  const tipsBase = useMemo<TipsContext>(() => ({
    language: tipLang,
    selection: tipSelection,
    error: tipError,
    tutorial: guided && guided.status === "active" ? { step: guided.step, active: true } : null,
    canvasEmpty: !activeFile || activeFile.body.length === 0,
    hasFile: counts.file > 0,
    hasRun: !!learning.events["run-program"],
    android: isAndroidApp(),
    availableBlockTypes: availableTipBlockTypes,
  }), [tipLang, tipSelection, tipError, guided, activeFile, counts.file, learning.events, availableTipBlockTypes]);
  const tipsKey = tipContextKey(tipsBase);
  const tipsResult = useMemo(() => selectTips({ ...tipsBase, dismissed: dismissedTips[tipsKey] ?? [] }), [tipsBase, tipsKey, dismissedTips]);
  const tips = tipsResult.tips;

  const flow = useMemo(() => computeFlow({
    hasProject: true,
    hasBlocks: !!activeFile && activeFile.body.length > 0,
    hasRun: !!learning.events["run-program"],
    hasExported: !!learning.events["export-project"],
  }), [activeFile, learning.events]);

  const openAdd = (kind: NodeKind) => setDialog({ mode: "add", kind, parentId: addParentId, initial: "" });
  const openRename = () => {
    if (!selected) return;
    setDialog({ mode: "rename", kind: selected.kind, targetId: selected.id, parentId: null, initial: selected.name });
  };

  const applyDialog = (name: string): { ok: boolean; error?: NodeNameCheck } => {
    if (!dialog) return { ok: false };
    const res = dialog.mode === "add"
      ? addTreeNode(project, dialog.parentId, dialog.kind, name)
      : renameTreeNode(project, dialog.targetId!, name);
    if (!res.ok) return { ok: false, error: res.error };
    onChange(res.project);
    if (dialog.mode === "add" && res.node) {
      setSelectedId(res.node.id);
      recordQuestEvent("add-block");
      if (res.node.kind === "file") {
        setActiveFileId(res.node.id);
        recordQuestEvent("add-file");
      }
      if (dialog.parentId) {
        setCollapsed((prev) => { const next = new Set(prev); next.delete(dialog.parentId!); return next; });
      }
    }
    setDialog(null);
    return { ok: true };
  };

  const removeSelected = () => {
    if (!selected) return;
    const previous = project;
    const removedName = selected.name;
    const res = deleteTreeNode(project, selected.id);
    if (res.ok) {
      onChange(res.project);
      setSelectedId(null);
      const remaining = allFiles(res.project.tree);
      if (!remaining.some((f) => f.id === activeFileId)) {
        setActiveFileId(remaining[0]?.id ?? null);
      }
      showToast({
        message: (t.toast?.nodeRemoved ?? "{name} removed.").replace("{name}", removedName),
        actionLabel: t.toast?.undo ?? t.v4flow?.undoProject ?? "Undo",
        onAction: () => onChange(previous),
        durationMs: 5000,
      });
    }
    setConfirmDelete(false);
  };

  const savedLabel = saveError ? t.workspace.saveFailedTitle : savedAt ? t.workspace.saved : t.workspace.saving;
  const retrySave = () => {
    const ok = saveProjectIR(project);
    if (ok) {
      setSavedAt(new Date().toISOString());
      setSaveError(false);
    } else {
      setSaveError(true);
    }
  };
  const runFromTopbar = () => {
    dispatchPanel({ type: "open", panel: "console" });
    // Android has no local Python runner; show its computer-run guide instead.
    if (!isAndroidApp()) {
      window.setTimeout(() => window.dispatchEvent(new CustomEvent("pythonia-guided-run")), 320);
    }
  };
  const focusBlockSearch = () => {
    const input = document.querySelector<HTMLInputElement>("[data-testid=block-search]");
    if (input) {
      input.focus();
      input.select?.();
    }
  };
  const problemsOpen = isPanelOpen(panels, "problems");
  const openRailPanel = (id: PanelId | "settings") => {
    if (id === "settings") {
      window.dispatchEvent(new CustomEvent("pythonia-navigate", { detail: "settings" }));
      return;
    }
    togglePanel(id);
  };
  const pinPanel = (id: PanelId) => {
    if (panels.pinned === id) dispatchPanel({ type: "unpin", panel: id });
    else dispatchPanel({ type: "pin", panel: id });
  };
  const dismissTip = (id: string) => {
    setDismissedTips((prev) => {
      const key = tipsResult.contextKey;
      const list = prev[key] ?? [];
      if (list.includes(id)) return prev;
      const next = { ...prev, [key]: [...list, id].slice(-30) };
      saveTipsDismissed(next);
      return next;
    });
  };
  const runTipsAction = (actionId: string) => {
    if (actionId === "add-first-block") {
      if (!activeFile) { dispatchPanel({ type: "open", panel: "files" }); return; }
      if (!hasPrintStatement(activeFile.body)) {
        const body = [...activeFile.body, makePrintStatement("Hello!")];
        onChange({ ...project, tree: replaceInTree(project.tree, activeFile.id, { ...activeFile, body }), updatedAt: new Date().toISOString() });
        recordQuestEvent("add-block");
        react("happy", "mascotBlockAdded", 2200);
        playSound("snap");
      }
      if (guided && guided.status === "active" && guided.step === 0) setGuided(advanceGuided(guided, 1));
      return;
    }
    if (actionId === "run") { runFromTopbar(); return; }
    if (actionId === "open-files") { dispatchPanel({ type: "open", panel: "files" }); return; }
    if (actionId === "open-export") { setExportOpen(true); return; }
    if (actionId === "fix-error") {
      if (firstDiagnostic?.fix) handleFix(firstDiagnostic);
      else if (diagnostics.length) handleFixAll();
      return;
    }
    if (actionId === "focus-guide") {
      const input = document.querySelector<HTMLInputElement>("[data-testid=guided-message-input]");
      input?.scrollIntoView({ block: "nearest" });
      input?.focus();
      return;
    }
    if (actionId === "skip-guide") { guidedSkip(); return; }
    if (actionId === "finish-guide") { if (guided && guided.status === "active") guidedFinish(); return; }
  };
  const tipText = (text: LocalizedText) => text[tipLang as "en" | "fa"];
  const onCanvasPointerDown = (e: React.PointerEvent) => {
    const tgt = e.target as HTMLElement | null;
    if (!tgt) return;
    if (tgt.closest(".drawer-panel, .v7-float-panel, .problems-panel, .canvas-toolbar, .v7-canvas-floating, .search-wrap, .flow-strip, .guided-card, [data-testid=drawer-scrim], .v7-rail, .v7-topbar")) return;
    dispatchPanel({ type: "canvasClick" });
  };
  const panelRightStyle = (id: PanelId): React.CSSProperties => {
    const otherPinned = panels.unpinned === id && panels.pinned && panels.pinned !== id
      ? panels.widths[panels.pinned]
      : 0;
    return { ["--v7-panel-right" as any]: otherPinned ? `calc(64px + ${otherPinned}px)` : "60px" };
  };

  return (
    <div className="workspace v4-canvas-first" data-testid="workspace" data-platform={isAndroidApp() ? "android" : "web"} data-drawer={drawer ?? "none"} data-open-panels={openPanels.join(",")} data-pinned-panel={panels.pinned ?? ""} data-show-problems={problemsOpen && hasProblems ? "1" : "0"} data-fullscreen={canvasFull ? "1" : "0"} data-guided-step={guided && guided.status === "active" ? guided.step : undefined} data-lang-dir={lang === "fa" ? "rtl" : "ltr"}>
      {confettiKey > 0 && (
        <div className="confetti workspace-confetti" key={confettiKey} aria-hidden="true" data-testid="studio-confetti" onClick={() => setConfettiKey(0)}>
          {Array.from({ length: 18 }, (_, i) => (
            <span
              key={i}
              style={{
                left: `${4 + i * 5.3}%`,
                background: ["var(--brand)", "var(--mint)", "var(--sun)", "var(--fam-flow)", "var(--fam-io)"][i % 5],
                animationDelay: `${(i % 6) * 80}ms`,
                animationDuration: `${900 + (i % 4) * 90}ms`,
              }}
            />
          ))}
        </div>
      )}
      <div className="workspace-head clay v7-topbar" data-testid="v7-topbar">
        <div className="v7-topbar-start">
          <button className="btn ghost small v7-topbar-back" onClick={onBackHome} data-testid="workspace-home" title={t.workspace.backHome} aria-label={t.workspace.backHome}>
            <span aria-hidden="true">←</span><span className="v7-topbar-label">{t.workspace.backHome}</span>
          </button>
          <div className="v7-title-wrap">
            <h1 className="workspace-title" dir="auto" title={project.name}>{project.name}</h1>
            {projectSummary.remixOfTitle && (
              <span className="meta-pill" data-testid="remix-pill">🍴 {t.gallery.remixOf.replace("{name}", projectSummary.remixOfTitle)}</span>
            )}
          </div>
        </div>
        <div className="v7-topbar-actions">
          <button className={`btn primary small v7-run-btn ${running ? "running" : ""}`} data-testid="topbar-run" data-running={running ? "1" : "0"} onClick={runFromTopbar} title={`${t.runner.run} (${t.a11y.runShortcut})`} aria-keyshortcuts="Control+Enter">
            <span aria-hidden="true">▶</span><span className="v7-topbar-label">{t.runner.run}</span>
          </button>
          <button className={`btn soft small v7-export-btn ${exporting ? "exporting" : ""}`} data-testid="export-open" data-exporting={exporting ? "1" : "0"} onClick={() => setExportOpen(true)} title={t.export.open}>
            <span aria-hidden="true">⬇</span><span className="v7-topbar-label">{t.export.open}</span>
          </button>
          <button className="btn ghost small v7-icon-btn v7-search-btn" data-testid="topbar-search" onClick={focusBlockSearch} title={t.editor.searchPlaceholder} aria-label={t.editor.searchPlaceholder}>
            <span aria-hidden="true">🔍</span>
          </button>
          <span className="saved-badge" key={savedAt || "saving"} data-fresh={savedAt ? "1" : undefined} data-testid="saved-badge" title={t.workspace.autoSaveHint}>
            ✓ <span className="v7-saved-text">{savedLabel}</span>
          </span>
          <details className="more-tools" data-testid="more-tools">
            <summary className="btn ghost small" data-testid="more-tools-toggle">⋯ {t.simplify.moreTools}</summary>
            <div
              className="more-tools-panel clay"
              onClick={(e) => {
                const tgt = e.target as HTMLElement | null;
                if (tgt?.closest("button")) {
                  const d = tgt.closest("details") as HTMLDetailsElement | null;
                  if (d) d.open = false;
                }
              }}
            >
              <div className="row-gap more-panels" data-testid="more-panels">
                {([
                  ["tips", "💡", t.v4shell.tips],
                  ["files", "📁", t.v4shell.files],
                  ["code", "🐍", t.v4shell.code],
                  ["console", "▶", t.v4shell.console],
                  ["problems", "⚠", t.problems.title],
                  ["learn", "🎓", t.v4shell.learn],
                ] as Array<[PanelId, string, string]>).map(([id, icon, label]) => (
                  <button key={id} type="button" className="btn ghost small" data-testid={`more-panel-${id}`} onClick={() => openRailPanel(id)}>
                    {icon} {label}
                  </button>
                ))}
              </div>
              <p className="muted small">{t.simplify.toolsHint}</p>
              <div className="more-tools-grid">
                <button className="btn ghost small" data-testid="repl-open" onClick={() => setReplOpen(true)}>
                  🧪 {t.repl.open}
                </button>
                <button className="btn ghost small" data-testid="tests-open" onClick={() => setTestsOpen(true)}>
                  ✅ {t.testingPanel.open}
                </button>
                <button className="btn ghost small" data-testid="debug-open" onClick={() => setDebugOpen(true)}>
                  🐞 {t.debugger.open}
                </button>
                <button className="btn ghost small" data-testid="profile-open" onClick={() => setProfileOpen(true)}>
                  🔥 {t.profiler.open}
                </button>
                <button className="btn ghost small" data-testid="packages-open" onClick={() => setPackagesOpen(true)}>
                  📦 {t.packages.open}
                </button>
                <button className="btn ghost small" data-testid="marketplace-open" onClick={() => setMarketplaceOpen(true)}>
                  🛡️ {t.marketplace.open}
                </button>
                <button className="btn ghost small" data-testid="data-open" onClick={() => setDataOpen(true)}>
                  🗄️ {t.data.open}
                </button>
                <button className="btn ghost small" data-testid="share-open" onClick={() => setShareOpen(true)}>
                  🔗 {t.share.open}
                </button>
                <button className="btn ghost small" data-testid="comments-open" onClick={() => setCommentsOpen(true)}>
                  💬 {t.comments.open}{Object.keys(shippedCommentCounts).length > 0 ? ` (${Object.values(shippedCommentCounts).reduce((a, b) => a + b, 0)})` : ""}
                </button>
                <button className="btn ghost small" data-testid="history-open" onClick={() => setHistoryOpen(true)}>
                  🕰️ {t.history.open}
                </button>
                <button className="btn ghost small" data-testid="shortcuts-open" onClick={() => setShortcutsOpen(true)}>
                  ⌨ {t.shortcuts.title}
                </button>
                <button className="btn ghost small" data-testid="tutorial-open" onClick={() => setTutorialOpen(true)}>
                  🎓 {t.v4tutorial.open}
                </button>
                <button className="btn ghost small" data-testid="classroom-open" onClick={() => setClassroomOpen(true)}>
                  🏫 {t.classroom.open}
                </button>
              </div>
            </div>
          </details>
        </div>
      </div>

      <nav
        className="v7-rail clay"
        aria-label={t.v4shell.rail}
        data-testid="v7-rail"
        role="toolbar"
        onKeyDown={(e) => {
          if (!["ArrowUp", "ArrowDown", "Home", "End"].includes(e.key)) return;
          const buttons = Array.from(e.currentTarget.querySelectorAll<HTMLButtonElement>("button"));
          const idx = buttons.indexOf(document.activeElement as HTMLButtonElement);
          if (idx < 0 || !buttons.length) return;
          e.preventDefault();
          const next = e.key === "Home" ? 0 : e.key === "End" ? buttons.length - 1 : (idx + (e.key === "ArrowDown" ? 1 : -1) + buttons.length) % buttons.length;
          buttons[next]?.focus();
        }}
      >
        <button type="button" className={`v7-rail-btn ${isPanelOpen(panels, "tips") ? "active" : ""} ${panels.pinned === "tips" ? "pinned" : ""}`} data-testid="rail-tips" onClick={() => openRailPanel("tips")} aria-pressed={isPanelOpen(panels, "tips")} aria-label={t.v4shell.tips} title={t.v4shell.tips}>
          <span aria-hidden="true">💡</span>
          {tips.length > 0 && !isPanelOpen(panels, "tips") && <span className="v7-rail-dot" data-testid="tips-dot" aria-hidden="true" />}
        </button>
        <button type="button" className={`v7-rail-btn ${isPanelOpen(panels, "files") ? "active" : ""} ${panels.pinned === "files" ? "pinned" : ""}`} data-testid="rail-files" onClick={() => openRailPanel("files")} aria-pressed={isPanelOpen(panels, "files")} aria-label={t.v4shell.files} title={t.v4shell.files}>
          <span aria-hidden="true">📁</span>
        </button>
        <button type="button" className={`v7-rail-btn ${isPanelOpen(panels, "code") ? "active" : ""} ${panels.pinned === "code" ? "pinned" : ""}`} data-testid="rail-code" onClick={() => openRailPanel("code")} aria-pressed={isPanelOpen(panels, "code")} aria-label={t.v4shell.code} title={t.v4shell.code}>
          <span aria-hidden="true">🐍</span>
        </button>
        <button type="button" className={`v7-rail-btn ${isPanelOpen(panels, "console") ? "active" : ""} ${panels.pinned === "console" ? "pinned" : ""}`} data-testid="rail-console" onClick={() => openRailPanel("console")} aria-pressed={isPanelOpen(panels, "console")} aria-label={t.v4shell.console} title={t.v4shell.console}>
          <span aria-hidden="true">▶</span>
        </button>
        <button type="button" className={`v7-rail-btn ${problemsOpen ? "active" : ""} ${panels.pinned === "problems" ? "pinned" : ""}`} data-testid="rail-problems" onClick={() => openRailPanel("problems")} aria-pressed={problemsOpen} aria-label={hasProblems ? `${t.problems.title} (${problemWords})` : t.problems.none} title={hasProblems ? `${t.problems.title} · ${problemWords}` : t.problems.none}>
          <span aria-hidden="true">{hasProblems ? "⚠" : "✓"}</span>
          {hasProblems && <span className="v7-rail-badge" key={diagSummary.errors ? `e${diagSummary.errors}` : `w${diagSummary.warnings}`} data-testid="problems-badge">{diagSummary.errors ? diagSummary.errors : diagSummary.warnings}</span>}
        </button>
        <button type="button" className={`v7-rail-btn ${isPanelOpen(panels, "learn") ? "active" : ""} ${panels.pinned === "learn" ? "pinned" : ""}`} data-testid="rail-learn" onClick={() => openRailPanel("learn")} aria-pressed={isPanelOpen(panels, "learn")} aria-label={t.v4shell.learn} title={`${t.v4shell.learn} — ${t.v4shell.railLearnHint}`}>
          <span aria-hidden="true">🎓</span>
        </button>
        <button type="button" className="v7-rail-btn" data-testid="rail-settings" onClick={() => openRailPanel("settings")} aria-label={t.v4shell.settings} title={`${t.v4shell.settings} — ${t.v4shell.railSettingsHint}`}>
          <span aria-hidden="true">⚙</span>
        </button>
      </nav>

      {guided && (guided.projectId === undefined || guided.projectId === project.id) && (
        <GuidedPath
          t={t}
          state={guided}
          hasBlock={!!activeFile && hasPrintStatement(activeFile.body)}
          onAddBlock={guidedAddBlock}
          onRun={() => {
            if (isAndroidApp()) {
              setDrawer("console");
              setGuided((g) => (g && g.status === "active" && g.step === 1 ? advanceGuided(g, 2) : g));
            } else {
              dispatchPanel({ type: "open", panel: "console" });
              window.setTimeout(() => window.dispatchEvent(new CustomEvent("pythonia-guided-run")), 320);
            }
          }}
          onChangeMessage={guidedChangeMessage}
          onSkip={guidedSkip}
          onFinish={guidedFinish}
          onDismiss={() => setGuided(null)}
        />
      )}

      {recovered && (
        <div className="fix-notice recovery-banner clay" role="status" data-testid="recovery-banner">
          <span>🛟 <strong>{t.v4flow.recoveryTitle}</strong> {t.v4flow.recoveryBody}</span>
          <button type="button" className="btn ghost small" data-testid="recovery-dismiss" onClick={() => { setRecovered(false); clearRecoveryNotice(project.id); }}>{t.v4flow.recoveryDismiss}</button>
        </div>
      )}

      {saveError && (
        <div className="save-error-banner clay" role="alert" data-testid="save-error-banner">
          <div>
            <strong>⚠️ {t.workspace.saveFailedTitle}</strong>
            <p className="muted small">{t.workspace.saveFailedBody}</p>
          </div>
          <div className="row-gap">
            <button type="button" className="btn primary small" data-testid="save-retry" onClick={retrySave}>{t.workspace.retrySave}</button>
            <button type="button" className="btn ghost small" data-testid="save-export-now" onClick={() => setExportOpen(true)}>{t.workspace.exportNow}</button>
          </div>
        </div>
      )}

      {fixNotice && (
        <div className="fix-notice clay" role="status" data-testid="fix-notice">
          <span>✨ {fixNotice}</span>
          {undoFixProject && (
            <button type="button" className="btn ghost small" data-testid="undo-fix" onClick={undoLastFix}>
              ↶ {t.editor.undo}
            </button>
          )}
        </div>
      )}

      {classroom?.active && (
        <section className="classroom-banner clay" data-testid="classroom-banner">
          <div className="classroom-banner-head">
            <div>
              <h2>🏫 {t.classroom.bannerTitle.replace("{name}", classroom.kit.className)}</h2>
              <p className="muted small">
                {t.classroom.bannerTeacher.replace("{teacher}", classroom.kit.teacher)} ·{" "}
                {t.classroom.bannerDone.replace("{done}", String(classroom.kit.tasks.filter((task) => classroom.doneTasks.includes(task)).length)).replace("{total}", String(classroom.kit.tasks.length))}
              </p>
            </div>
            <button type="button" className="btn ghost small" data-testid="classroom-exit" onClick={() => updateClassroom({ ...classroom, active: false })}>
              ✕ {t.classroom.bannerExit}
            </button>
          </div>
          {classroom.kit.instructions && (
            <p className="classroom-instructions" dir="auto" data-testid="classroom-instructions">{classroom.kit.instructions}</p>
          )}
          {classroom.kit.tasks.length > 0 && (
            <div className="classroom-tasks">
              <strong>{t.classroom.bannerTasks}:</strong>
              <ul>
                {classroom.kit.tasks.map((task) => {
                  const done = classroom.doneTasks.includes(task);
                  return (
                    <li key={task} className={done ? "done" : ""}>
                      <label>
                        <input type="checkbox" checked={done} onChange={() => toggleClassroomTask(task)} data-testid="classroom-task" data-task={task} />
                        <span dir="auto">{task}</span>
                      </label>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </section>
      )}

      {problemsOpen && (
        <section className={`v7-float-panel problems-panel clay ${panels.pinned === "problems" ? "pinned" : ""}`} data-panel-host="problems" aria-labelledby="problems-title" data-testid="problems-panel" style={{ width: panels.widths.problems, ...panelRightStyle("problems") }}>
          <div className="problems-head">
            <div>
              <h2 id="problems-title">{t.problems.title}</h2>
              <p className="muted small">{t.problems.hint}</p>
            </div>
            <div className="row-gap">
              <span className="pill" data-testid="problems-count">{problemWords}</span>
              <button type="button" className={`icon-btn small v7-pin-btn ${panels.pinned === "problems" ? "active" : ""}`} data-testid="pin-problems" aria-pressed={panels.pinned === "problems"} aria-label={panels.pinned === "problems" ? t.v4shell.unpin : t.v4shell.pin} title={panels.pinned === "problems" ? t.v4shell.unpin : t.v4shell.pin} onClick={() => pinPanel("problems")}>📌</button>
              <button type="button" className="icon-btn small" data-testid="problems-close" aria-label={t.v4shell.closeDrawer} onClick={() => closePanel("problems")}>✕</button>
              {diagnostics.some((d) => !!d.fix) && (
                <button type="button" className="btn primary small" data-testid="fix-all" onClick={handleFixAll}>✨ {t.v4flow.fixAll}</button>
              )}
            </div>
          </div>
          {diagnostics.length === 0 && <p className="muted small" data-testid="problems-empty">{t.problems.none}</p>}
          <ul className="diagnostics-list">
            {diagnostics.map((d) => {
              const text = diagnosticText(d, contentLang(lang));
              const label = fixLabel(d, contentLang(lang));
              const isTree = !!(d.nodeId && findTreeNode(project.tree, d.nodeId));
              return (
                <li key={d.id} className={`diagnostic ${d.severity}`} data-testid={`diagnostic-${d.code}`} data-severity={d.severity}>
                  <span className="diag-icon" aria-hidden="true">{d.severity === "error" ? "⛔" : "⚠️"}</span>
                  <div className="diag-body">
                    <p className="diag-title">{text.title}</p>
                    <p className="diag-detail">{text.detail}</p>
                    <div className="diag-meta">
                      {d.path && <code dir="ltr">{d.path}</code>}
                      {(d.fileId || isTree) && (
                        <button className="link-btn small" onClick={() => focusDiagnostic(d)}>{t.problems.openInEditor}</button>
                      )}
                    </div>
                  </div>
                  {d.fix && label && (
                    <button
                      className="btn primary small fix-btn"
                      data-testid="apply-fix"
                      onClick={() => handleFix(d)}
                    >
                      ✨ {label}
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
          <div className="drawer-resize v7-panel-resize" role="separator" aria-orientation="vertical" tabIndex={0} aria-label={t.v4shell.resizeDrawer} aria-valuemin={240} aria-valuemax={Math.max(240, panelMaxWidth(typeof window !== "undefined" ? window.innerWidth : 1366, false))} aria-valuenow={panels.widths.problems} data-testid="resize-problems" onPointerDown={(e) => startDrawerResize("problems", e)} onKeyDown={(e) => onPanelSeparatorKey("problems", e)} onDoubleClick={() => resetPanelWidth("problems")} />
        </section>
      )}

      {!hintHidden && hintList.length > 0 && (
        <div className="hint-bar clay" role="note" data-testid="hint-bar">
          <span className="hint-icon" aria-hidden="true">💡</span>
          <p>{hintList[hintIndex % hintList.length]}</p>
          <div className="row-gap hint-actions">
            {hintList.length > 1 && (
              <button type="button" className="btn ghost small" onClick={() => setHintIndex((i) => i + 1)} data-testid="hint-next">
                🔄 {t.learn.hintNext}
              </button>
            )}
            <button type="button" className="icon-btn small" aria-label={t.learn.hintHide} onClick={() => setHintHidden(true)} data-testid="hint-dismiss">✕</button>
          </div>
        </div>
      )}

      {isPanelOpen(panels, "tips") && (
        <aside className={`v7-float-panel tips-panel clay ${panels.pinned === "tips" ? "pinned" : ""}`} role="dialog" aria-label={t.v4shell.railTipsTitle} data-testid="tips-panel" data-panel-host="tips" style={{ width: panels.widths.tips, ...panelRightStyle("tips") }}>
          <div className="drawer-head">
            <strong>💡 {t.v4shell.railTipsTitle}</strong>
            <div className="row-gap">
              <button type="button" className={`icon-btn small v7-pin-btn ${panels.pinned === "tips" ? "active" : ""}`} data-testid="pin-tips" aria-pressed={panels.pinned === "tips"} aria-label={panels.pinned === "tips" ? t.v4shell.unpin : t.v4shell.pin} title={panels.pinned === "tips" ? t.v4shell.unpin : t.v4shell.pin} onClick={() => pinPanel("tips")}>📌</button>
              <button type="button" className="icon-btn small" data-testid="tips-close" aria-label={t.v4shell.closeDrawer} onClick={() => closePanel("tips")}>✕</button>
            </div>
          </div>
          <p className="muted small">{t.v4shell.railTipsHint}</p>
          {tips.length === 0 ? (
            <p className="tips-current" data-testid="tips-empty">{t.v4shell.railTipsHint}</p>
          ) : (
            <div className="tips-list" data-testid="tips-list">
              {tips.map((tip) => (
                <article key={tip.id} className={`tip-card tip-${tip.kind}`} data-testid={`tip-card-${tip.id}`} data-kind={tip.kind}>
                  <div className="tip-head">
                    <strong>{tipText(tip.title)}</strong>
                    <button type="button" className="icon-btn small" data-testid={`tip-dismiss-${tip.id}`} aria-label={t.learn.hintHide} title={t.learn.hintHide} onClick={() => dismissTip(tip.id)}>✕</button>
                  </div>
                  <p className="tips-current">{tipText(tip.body)}</p>
                  {tip.example && (
                    <div className="tip-example-wrap">
                      <code className="tip-example" dir="ltr" data-testid="tip-example">{tip.example.code}</code>
                    </div>
                  )}
                  {tip.actions.length > 0 && (
                    <div className="row-gap tip-actions">
                      {tip.actions.map((action) => (
                        <button
                          key={action.id}
                          type="button"
                          className={`btn ${tip.kind === "error" ? "primary" : "soft"} small`}
                          data-testid={`tip-action-${action.id}`}
                          onClick={() => runTipsAction(action.id)}
                        >
                          {tipText(action.label)}
                        </button>
                      ))}
                    </div>
                  )}
                </article>
              ))}
            </div>
          )}
          <div className="drawer-resize v7-panel-resize" role="separator" aria-orientation="vertical" tabIndex={0} aria-label={t.v4shell.resizeDrawer} aria-valuemin={240} aria-valuemax={Math.max(240, panelMaxWidth(typeof window !== "undefined" ? window.innerWidth : 1366, false))} aria-valuenow={panels.widths.tips} data-testid="resize-tips" onPointerDown={(e) => startDrawerResize("tips", e)} onKeyDown={(e) => onPanelSeparatorKey("tips", e)} onDoubleClick={() => resetPanelWidth("tips")} />
        </aside>
      )}

      {isPanelOpen(panels, "learn") && (
        <aside className={`v7-float-panel learn-panel clay ${panels.pinned === "learn" ? "pinned" : ""}`} role="dialog" aria-label={t.v4shell.learn} data-testid="learn-panel" data-panel-host="learn" style={{ width: panels.widths.learn, ...panelRightStyle("learn") }}>
          <div className="drawer-head">
            <strong>🎓 {t.v4shell.learn}</strong>
            <div className="row-gap">
              <button type="button" className={`icon-btn small v7-pin-btn ${panels.pinned === "learn" ? "active" : ""}`} data-testid="pin-learn" aria-pressed={panels.pinned === "learn"} aria-label={panels.pinned === "learn" ? t.v4shell.unpin : t.v4shell.pin} title={panels.pinned === "learn" ? t.v4shell.unpin : t.v4shell.pin} onClick={() => pinPanel("learn")}>📌</button>
              <button type="button" className="icon-btn small" data-testid="learn-close" aria-label={t.v4shell.closeDrawer} onClick={() => closePanel("learn")}>✕</button>
            </div>
          </div>
          <p className="muted small">{t.v4shell.railLearnHint}</p>
          <div className="row-gap">
            <button type="button" className="btn soft small" data-testid="learn-open" onClick={() => window.dispatchEvent(new CustomEvent("pythonia-navigate", { detail: "learn" }))}>🎓 {t.nav.learn}</button>
          </div>
          <div className="drawer-resize v7-panel-resize" role="separator" aria-orientation="vertical" tabIndex={0} aria-label={t.v4shell.resizeDrawer} aria-valuemin={240} aria-valuemax={Math.max(240, panelMaxWidth(typeof window !== "undefined" ? window.innerWidth : 1366, false))} aria-valuenow={panels.widths.learn} data-testid="resize-learn" onPointerDown={(e) => startDrawerResize("learn", e)} onKeyDown={(e) => onPanelSeparatorKey("learn", e)} onDoubleClick={() => resetPanelWidth("learn")} />
        </aside>
      )}

      <div className="studio-buddy clay" data-testid="studio-buddy" data-mood={reaction.mood}>
        <Mascot
          mood={reaction.mood}
          size={72}
          message={reaction.key ? (t.studio?.[reaction.key] ?? reaction.key) : t.studio.mascotIdle}
        />
        <span className="buddy-chip">🧲 {t.studio.snapHint}</span>
      </div>

      <div className="workspace-grid" ref={canvasRef} data-testid="workspace-grid" onPointerDown={onCanvasPointerDown}>
        {panels.unpinned && (
          <button
            type="button"
            className="drawer-scrim"
            data-testid="drawer-scrim"
            aria-label={t.v4shell.closeDrawer}
            onClick={() => { panelCloseAll(); }}
          />
        )}
        <div className="canvas-toolbar clay" role="toolbar" aria-label={t.v4shell.toolbar} data-testid="canvas-toolbar">
          <button type="button" className={`btn ghost small tool-drawer-btn ${isPanelOpen(panels, "files") ? "active" : ""}`} data-testid="drawer-files" aria-pressed={isPanelOpen(panels, "files")} aria-keyshortcuts="Control+1" onClick={() => toggleDrawer("files")}>📁 {t.v4shell.files}</button>
          <button type="button" className={`btn ghost small tool-drawer-btn ${isPanelOpen(panels, "code") ? "active" : ""}`} data-testid="drawer-code" aria-pressed={isPanelOpen(panels, "code")} aria-keyshortcuts="Control+2" onClick={() => toggleDrawer("code")}>🐍 {t.v4shell.code}</button>
          <button type="button" className={`btn ghost small tool-drawer-btn ${isPanelOpen(panels, "console") ? "active" : ""}`} data-testid="drawer-console" aria-pressed={isPanelOpen(panels, "console")} aria-keyshortcuts="Control+3" onClick={() => toggleDrawer("console")}>▶ {t.v4shell.console}</button>
          <button type="button" className={`btn ghost small tool-drawer-btn ${canvasFull ? "active" : ""}`} data-testid="canvas-fullscreen" aria-pressed={canvasFull} aria-keyshortcuts="Control+Shift+F" title={t.v4shell.shortcutFullscreen} onClick={() => setCanvasFull((v) => !v)}>⛶ {canvasFull ? t.v4shell.exitFullscreen : t.v4shell.fullscreen}</button>
          <button type="button" className="btn ghost small tool-drawer-btn" data-testid="undo-project" disabled={undoCount === 0} title={t.v4flow.undoProject} aria-label={t.v4flow.undoProject} onClick={undoProject}>↶</button>
          <button type="button" className="btn ghost small tool-drawer-btn" data-testid="redo-project" disabled={redoCount === 0} title={t.v4flow.redoProject} aria-label={t.v4flow.redoProject} onClick={redoProject}>↷</button>
          <span className="canvas-share-badge" data-testid="canvas-share" data-share={canvasPercent} title={`${t.v4shell.shortcutFiles} · ${t.v4shell.shortcutCode} · ${t.v4shell.shortcutConsole}`}>{t.v4shell.canvasShare.replace("{percent}", String(canvasPercent))}</span>
        </div>
        {!flowHintHidden && (
        <details className="flow-strip clay" data-testid="flow-strip" data-step={flow.step}>
          <summary className="flow-summary" aria-label={t.v4flow.flowTitle} title={t.v4flow.flowTitle}>
            <span className="flow-hint" data-testid="flow-hint">{nextFlowHint(flow, lang === "fa" ? "fa" : "en")}</span>
          </summary>
          <nav className="flow-pop" aria-label={t.v4flow.flowTitle}>
            {FLOW_STEPS.map((step, i) => (
              <button
                key={step.id}
                type="button"
                className={`flow-step ${flow.done[step.id] ? "done" : ""} ${flow.step === step.id ? "current" : ""}`}
                data-testid={`flow-step-${step.id}`}
                title={lang === "fa" ? step.hintFa : step.hintEn}
                onClick={() => {
                  if (step.id === "run") setDrawer("console");
                  else if (step.id === "share") setExportOpen(true);
                  else if (step.id === "build") setDrawer("files");
                }}
              >
                <span className="flow-num">{flow.done[step.id] ? "✓" : i + 1}</span>
                {lang === "fa" ? step.fa : step.en}
              </button>
            ))}
            <button type="button" className="flow-dismiss" data-testid="flow-hint-dismiss" aria-label={t.learn.hintHide} onClick={() => setFlowHintHidden(true)}>✕</button>
          </nav>
        </details>
        )}
        <div className={`workspace-side drawer-panel files-drawer ${isPanelOpen(panels, "files") ? "open" : ""} ${panels.pinned === "files" ? "pinned" : ""}`} data-drawer-panel="files" data-panel-host="files" data-open={isPanelOpen(panels, "files") ? "1" : "0"} aria-hidden={!isPanelOpen(panels, "files")} tabIndex={-1} style={{ width: panels.widths.files, ...panelRightStyle("files") }}>
          <div className="drawer-head">
            <strong>📁 {t.v4shell.files}</strong>
            <div className="row-gap">
              <span className="muted small">{t.v4shell.drawers}</span>
              <button type="button" className={`icon-btn small v7-pin-btn ${panels.pinned === "files" ? "active" : ""}`} data-testid="pin-files" aria-pressed={panels.pinned === "files"} aria-label={panels.pinned === "files" ? t.v4shell.unpin : t.v4shell.pin} title={panels.pinned === "files" ? t.v4shell.unpin : t.v4shell.pin} onClick={() => pinPanel("files")}>📌</button>
              <button type="button" className="icon-btn small" data-testid="drawer-close" aria-label={t.v4shell.closeDrawer} onClick={() => closePanel("files")}>✕</button>
            </div>
          </div>
          <p className="muted small files-counts" data-testid="workspace-counts">
            {contentLang(lang) === "en"
              ? `${formatInteger(counts.folder, lang)} ${t.workspace.kinds.folder}${counts.folder === 1 ? "" : "s"} · ${formatInteger(counts.package, lang)} ${t.workspace.kinds.package}${counts.package === 1 ? "" : "s"} · ${formatInteger(counts.file, lang)} ${t.workspace.kinds.file}${counts.file === 1 ? "" : "s"}`
              : t.workspace.nodeCount
                  .replace("{folders}", formatInteger(counts.folder, lang))
                  .replace("{packages}", formatInteger(counts.package, lang))
                  .replace("{files}", formatInteger(counts.file, lang))}
          </p>
        {/* Block tree canvas */}
        <section className="panel clay tree-panel" aria-labelledby="tree-title">
          <div className="panel-head">
            <div>
              <h2 id="tree-title">{t.workspace.treeTitle}</h2>
              <p className="muted small">{t.workspace.treeHint}</p>
            </div>
          </div>
          <div className="add-row">
            <button className="add-btn folder" data-testid="add-folder" aria-keyshortcuts="Control+Alt+D" onClick={() => openAdd("folder")}>＋ {t.workspace.addFolder}</button>
            <button className="add-btn package" data-testid="add-package" aria-keyshortcuts="Control+Alt+P" onClick={() => openAdd("package")}>＋ {t.workspace.addPackage}</button>
            <button className="add-btn file" data-testid="add-file" aria-keyshortcuts="Control+Alt+F" onClick={() => openAdd("file")}>＋ {t.workspace.addFile}</button>
          </div>
          <p className="muted small add-context">
            {t.workspace.addingTo.replace("{where}", addParentId ? findTreeNode(project.tree, addParentId)?.name ?? "" : t.workspace.rootLabel)}
          </p>
          <p className="muted small keyboard-hint" data-testid="keyboard-hint">⌨ {t.a11y.keyboardHint}</p>

          {project.tree.length > 0 && (
            <div className="tree-tools">
              <input
                className="text-input tree-search"
                value={treeQuery}
                onChange={(e) => setTreeQuery(e.target.value)}
                placeholder={t.scale.searchPlaceholder}
                aria-label={t.scale.searchPlaceholder}
                data-testid="tree-search"
              />
              <span className="index-badge" data-testid="tree-index-status" data-block-count={treeIndex?.blockCount ?? 0}>
                {indexProgress
                  ? t.scale.indexing.replace("{done}", String(indexProgress.done)).replace("{total}", String(indexProgress.total || 0))
                  : treeIndex
                    ? t.scale.indexed.replace("{count}", String(treeIndex.blockCount)).replace("{ms}", String(Math.round(treeIndex.durationMs)))
                    : t.scale.indexPending}
              </span>
            </div>
          )}
          {treeQuery.trim() && treeIndex && (
            <ul className="tree-search-results" data-testid="tree-search-results" aria-label={t.scale.searchResults}>
              {searchHits.length === 0 ? (
                <li className="muted small" data-testid="tree-search-empty">{t.scale.noResults}</li>
              ) : searchHits.map((hit) => (
                <li key={hit.id}>
                  <button type="button" className="tree-search-hit" data-testid="tree-search-result" data-block-id={hit.id} onClick={() => openSearchHit(hit)}>
                    <span className="hit-path" dir="ltr">{hit.path}</span>
                    <span className="hit-preview" dir="ltr">{hit.preview}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          {project.tree.length === 0 ? (
            <div className="tree-empty" data-testid="tree-empty">
              <Mascot mood="think" size={130} message={t.workspace.emptyTreeBody} />
              <h3>{t.workspace.emptyTreeTitle}</h3>
              <button className="btn primary" onClick={() => openAdd("file")}>{t.workspace.emptyTreeCta}</button>
            </div>
          ) : virtualizeTree ? (
            <div
              className="tree-canvas virtual-tree"
              role="tree"
              aria-label={t.workspace.treeTitle}
              tabIndex={0}
              data-testid="tree-canvas"
              data-virtualized="true"
              data-total-rows={treeRows.length}
              data-rendered-rows={treeWindow.end - treeWindow.start}
              onKeyDown={onTreeKeyDown}
              onScroll={(e) => setTreeScrollTop(e.currentTarget.scrollTop)}
            >
              <div style={{ height: treeWindow.topPad }} aria-hidden="true" />
              {treeRows.slice(treeWindow.start, treeWindow.end).map((row) => {
                const node = row.node;
                const hasChildren = row.hasChildren;
                const isCollapsed = collapsed.has(node.id);
                return (
                  <div
                    key={node.id}
                    className={`tree-node ${selectedId === node.id ? "selected" : ""} kind-${node.kind}`}
                    style={{ marginInlineStart: `${row.depth * 20}px`, ["--node-color" as any]: KIND_COLOR[node.kind], height: 40 }}
                    role="treeitem"
                    aria-selected={selectedId === node.id}
                    aria-expanded={node.kind !== "file" ? !isCollapsed : undefined}
                    data-testid="tree-node"
                    data-kind={node.kind}
                    data-name={node.name}
                    data-node-id={node.id}
                    onClick={() => {
                      setSelectedId(node.id);
                      setConfirmDelete(false);
                      if (node.kind === "file") setActiveFileId(node.id);
                    }}
                  >
                    {node.kind !== "file" ? (
                      <button type="button" className="tree-caret" tabIndex={-1} aria-label={isCollapsed ? t.a11y.expand : t.a11y.collapse} onClick={(e) => { e.stopPropagation(); setCollapsed((prev) => { const nx = new Set(prev); if (nx.has(node.id)) nx.delete(node.id); else nx.add(node.id); return nx; }); }}>
                        {isCollapsed ? "▸" : "▾"}
                      </button>
                    ) : <span className="tree-caret-spacer" aria-hidden="true" />}
                    <span className="tree-icon" aria-hidden="true">{KIND_ICON[node.kind]}</span>
                    <span className="tree-name" dir="auto">{node.name}{node.kind === "file" ? ".py" : ""}</span>
                    {node.kind === "package" && <span className="tree-tag">pkg</span>}
                    {node.kind !== "file" && !hasChildren && <span className="tree-empty-hint">∅</span>}
                  </div>
                );
              })}
              <div style={{ height: treeWindow.bottomPad }} aria-hidden="true" />
            </div>
          ) : (
            <div className="tree-canvas" role="tree" aria-label={t.workspace.treeTitle} tabIndex={0} data-testid="tree-canvas" data-virtualized="false" onKeyDown={onTreeKeyDown}>
              {project.tree.map((node) => (
                <TreeNodeRow
                  key={node.id}
                  node={node}
                  depth={0}
                  selectedId={selectedId}
                  collapsed={collapsed}
                  onSelect={(id) => {
                    setSelectedId(id);
                    setConfirmDelete(false);
                    const n = findTreeNode(project.tree, id);
                    if (n && n.kind === "file") setActiveFileId(id);
                  }}
                  onToggle={(id) =>
                    setCollapsed((prev) => {
                      const next = new Set(prev);
                      if (next.has(id)) next.delete(id); else next.add(id);
                      return next;
                    })
                  }
                />
              ))}
            </div>
          )}

          {selected && (
            <div className="selected-bar" data-testid="selected-bar">
              <div className="selected-info">
                <span className="selected-icon" style={{ background: KIND_COLOR[selected.kind] }}>{KIND_ICON[selected.kind]}</span>
                <span dir="auto">
                  <strong>{selected.name}{selected.kind === "file" ? ".py" : ""}</strong>
                  <span className="muted small"> · {t.workspace.kinds[selected.kind]}</span>
                </span>
              </div>
              {!confirmDelete ? (
                <div className="row-gap">
                  <button className="btn ghost small" data-testid="rename-selected" onClick={openRename}>✏️ {t.workspace.rename}</button>
                  <button className="btn danger-ghost small" data-testid="delete-selected" onClick={() => setConfirmDelete(true)}>🗑️ {t.workspace.delete}</button>
                </div>
              ) : (
                <div className="row-gap delete-confirm">
                  <span className="small">{t.workspace.deleteConfirm.replace("{name}", selected.name)}</span>
                  <button className="btn danger small" data-testid="confirm-delete-node" onClick={removeSelected}>{t.common.confirm}</button>
                  <button className="btn ghost small" onClick={() => setConfirmDelete(false)}>{t.common.cancel}</button>
                </div>
              )}
            </div>
          )}
        </section>

        {/* Live file-tree preview — collapsed behind a disclosure to reduce clutter */}
        <details className="preview-disclosure" data-testid="preview-disclosure">
          <summary className="btn ghost small" data-testid="preview-toggle">
            📁 {t.simplify.morePreview}
          </summary>
        <section className="panel clay preview-panel" aria-labelledby="preview-title">
          <div className="panel-head">
            <div>
              <h2 id="preview-title">{t.workspace.previewTitle}</h2>
              <p className="muted small">{t.workspace.previewHint}</p>
            </div>
            <span className="pill">{t.workspace.previewBadge}</span>
          </div>
          {preview.length === 0 ? (
            <p className="muted preview-empty">{t.workspace.previewEmpty}</p>
          ) : (
            <pre className="file-tree-preview" data-testid="file-tree-preview" dir="ltr">
              {preview.map((entry) => (
                <div
                  key={entry.path}
                  className={`preview-row type-${entry.type} ${entry.virtual ? "virtual" : ""}`}
                  style={{ paddingInlineStart: `${entry.depth * 20 + 6}px` }}
                >
                  <span className="preview-icon" aria-hidden="true">{KIND_ICON[entry.type]}</span>
                  <span className="preview-name">{entry.name}</span>
                  {entry.virtual && <span className="preview-note">{t.workspace.packageInitNote}</span>}
                </div>
              ))}
            </pre>
          )}
          <div className="preview-foot">
            <p className="muted small">{t.workspace.previewTip}</p>
          </div>
        </section>
        </details>
          <div className="drawer-resize v7-panel-resize" role="separator" aria-orientation="vertical" tabIndex={0} aria-label={t.v4shell.resizeDrawer} aria-valuemin={240} aria-valuemax={Math.max(240, panelMaxWidth(typeof window !== "undefined" ? window.innerWidth : 1366, false))} aria-valuenow={panels.widths.files} data-testid="resize-files" onPointerDown={(e) => startDrawerResize("files", e)} onKeyDown={(e) => onPanelSeparatorKey("files", e)} onDoubleClick={() => resetPanelWidth("files")} />
        </div>

        {activeFile ? (
          <>
            <BlockEditor
              key={`${project.id}:${activeFile.id}:${contentLang(lang)}:${palette}:${mode}`}
              ref={editorRef}
              t={t}
              lang={contentLang(lang)}
              palette={palette}
              mode={mode}
              file={activeFile}
              onBlockHover={setBlockHover}
              onBlockSelect={setBlockSelect}
              onStudioEvent={(kind) => {
                if (kind === "add") react("happy", "mascotBlockAdded", 2200);
                else if (kind === "snap") react("happy", "mascotSnap", 2200);
                else if (kind === "delete") react("think", "mascotDeleted", 1800);
              }}
              inlineOutputs={inlineOutputs}
              commentedBlocks={shippedCommentCounts}
              onChangeBody={(body) => {
                recordQuestEvent("edit-blocks");
                setLastChange({ kind: diffChangeKind(activeFile.body, body), file: `${activeFile.name}.py` });
                const updated: FileNode = { ...activeFile, body };
                onChange({
                  ...project,
                  tree: replaceInTree(project.tree, activeFile.id, updated),
                  updatedAt: new Date().toISOString(),
                });
              }}
            />
            <div className="workspace-right" data-drawer={drawer ?? "none"}>
              <div className={`drawer-panel code-drawer ${isPanelOpen(panels, "code") ? "open" : ""} ${panels.pinned === "code" ? "pinned" : ""}`} data-drawer-panel="code" data-panel-host="code" data-open={isPanelOpen(panels, "code") ? "1" : "0"} aria-hidden={!isPanelOpen(panels, "code")} tabIndex={-1} style={{ width: panels.widths.code, ...panelRightStyle("code") }}>
              <div className="drawer-head">
                <strong>🐍 {t.v4shell.code}</strong>
                <div className="row-gap">
                  <button type="button" className={`icon-btn small v7-pin-btn ${panels.pinned === "code" ? "active" : ""}`} data-testid="pin-code" aria-pressed={panels.pinned === "code"} aria-label={panels.pinned === "code" ? t.v4shell.unpin : t.v4shell.pin} title={panels.pinned === "code" ? t.v4shell.unpin : t.v4shell.pin} onClick={() => pinPanel("code")}>📌</button>
                  <button type="button" className="icon-btn small" data-testid="drawer-code-close" aria-label={t.v4shell.closeDrawer} onClick={() => closePanel("code")}>✕</button>
                </div>
              </div>
              {isPanelOpen(panels, "code") && (
                <Suspense fallback={<div className="loading-panel">{t.common.loading}</div>}>
                  <LiveCodePanel
                    t={t}
                    file={activeFile}
                    cache={codegenCacheRef.current}
                    activeBlockIds={activeBlockIds}
                    onHoverOwner={(owner) => {
                      setCodeHoverOwner(owner);
                      editorRef.current?.highlightBlock(owner);
                    }}
                    onLeaveCode={() => {
                      setCodeHoverOwner(null);
                      editorRef.current?.highlightBlock(null);
                    }}
                    onFocusOwner={(owner) => {
                      editorRef.current?.focusBlock(owner);
                      setBlockSelect([owner]);
                    }}
                  />
                </Suspense>
              )}
              <div className="drawer-resize v7-panel-resize" role="separator" aria-orientation="vertical" tabIndex={0} aria-label={t.v4shell.resizeDrawer} aria-valuemin={240} aria-valuemax={Math.max(240, panelMaxWidth(typeof window !== "undefined" ? window.innerWidth : 1366, false))} aria-valuenow={panels.widths.code} data-testid="resize-code" onPointerDown={(e) => startDrawerResize("code", e)} onKeyDown={(e) => onPanelSeparatorKey("code", e)} onDoubleClick={() => resetPanelWidth("code")} />
              </div>
              <div className={`drawer-panel console-drawer ${isPanelOpen(panels, "console") ? "open" : ""} ${panels.pinned === "console" ? "pinned" : ""}`} data-drawer-panel="console" data-panel-host="console" data-open={isPanelOpen(panels, "console") ? "1" : "0"} aria-hidden={!isPanelOpen(panels, "console")} tabIndex={-1} style={{ width: panels.widths.console, ...panelRightStyle("console") }}>
              <div className="drawer-head">
                <strong>▶ {t.v4shell.console}</strong>
                <div className="row-gap">
                  <button type="button" className={`icon-btn small v7-pin-btn ${panels.pinned === "console" ? "active" : ""}`} data-testid="pin-console" aria-pressed={panels.pinned === "console"} aria-label={panels.pinned === "console" ? t.v4shell.unpin : t.v4shell.pin} title={panels.pinned === "console" ? t.v4shell.unpin : t.v4shell.pin} onClick={() => pinPanel("console")}>📌</button>
                  <button type="button" className="icon-btn small" data-testid="drawer-console-close" aria-label={t.v4shell.closeDrawer} onClick={() => closePanel("console")}>✕</button>
                </div>
              </div>
              {isPanelOpen(panels, "console") && (
              <Suspense fallback={<div className="loading-panel">{t.common.loading}</div>}>
              <RunConsole
                t={t}
                lang={lang}
                project={project}
                activeFile={activeFile}
                whatChanged={lastChange}
                onOpenPackages={() => setPackagesOpen(true)}
                onOpenSettings={() => window.dispatchEvent(new CustomEvent("pythonia-navigate", { detail: "settings" }))}
                onOpenExport={() => { closePanel("console"); setExportOpen(true); }}
                onOpenShare={() => { closePanel("console"); setShareOpen(true); }}
                onRunEvent={(ev) => {
                  setRunning(ev.status === "started");
                  if (ev.status === "started") {
                    react("think", "mascotRunning", 0);
                  } else if (ev.status === "exited" && ev.exitCode === 0) {
                    react("celebrate", "mascotSuccess", 3600);
                    playSound("success");
                    celebrate();
                    setGuided((g) => (g && g.status === "active" && g.step === 1 ? advanceGuided(g, 2) : g));
                  } else if (ev.status === "stopped") {
                    react("wave", "mascotIdle", 2000);
                  } else if (ev.status === "failed" || ev.status === "timeout" || ev.status === "exited") {
                    react("think", "mascotError", 3200);
                    playSound("error");
                  }
                }}
                onFocusFrame={(frame) => {
                  if (frame.fileId && findTreeNode(project.tree, frame.fileId)?.kind === "file") {
                    setActiveFileId(frame.fileId);
                    setSelectedId(frame.fileId);
                  }
                  if (frame.nodeId) {
                    setBlockSelect([frame.nodeId]);
                    setTimeout(() => editorRef.current?.focusBlock(frame.nodeId!), 260);
                  }
                }}
                onInlineOutputs={setInlineOutputs}
              />
              </Suspense>
              )}
              <div className="drawer-resize v7-panel-resize" role="separator" aria-orientation="vertical" tabIndex={0} aria-label={t.v4shell.resizeDrawer} aria-valuemin={240} aria-valuemax={Math.max(240, panelMaxWidth(typeof window !== "undefined" ? window.innerWidth : 1366, false))} aria-valuenow={panels.widths.console} data-testid="resize-console" onPointerDown={(e) => startDrawerResize("console", e)} onKeyDown={(e) => onPanelSeparatorKey("console", e)} onDoubleClick={() => resetPanelWidth("console")} />
              </div>
              <div className="advanced-only">
                <LiveInspector
                  t={t}
                  lang={lang}
                  project={project}
                  activeFile={activeFile}
                  onFocusBlock={(nodeId) => {
                    setBlockSelect([nodeId]);
                    editorRef.current?.focusBlock(nodeId);
                  }}
                />
              </div>
            </div>
          </>
        ) : (
          <section className="panel clay editor-panel editor-empty" data-testid="editor-empty">
            <Mascot mood="think" size={150} />
            <h2>{t.editor.noFileTitle}</h2>
            <p className="muted">{t.editor.noFileBody}</p>
            <button className="btn primary" onClick={() => openAdd("file")}>＋ {t.workspace.addFile}</button>
          </section>
        )}
      </div>

      {tutorialOpen && <TutorialOverlay t={t} lang={lang} onClose={() => setTutorialOpen(false)} />}
      {shortcutsOpen && <ShortcutsDialog t={t} lang={lang} onClose={() => setShortcutsOpen(false)} />}

      <Suspense fallback={null}>
      {shareOpen && (
        <ShareDialog
          t={t}
          lang={lang}
          project={project}
          onClose={() => setShareOpen(false)}
          onImportProject={(shared, meta) => {
            setShareOpen(false);
            onImportShared?.(shared, meta);
          }}
        />
      )}

      {commentsOpen && (
        <CommentsDialog
          t={t}
          lang={lang}
          projectId={project.id}
          selectedBlockId={blockSelect[0] ?? null}
          comments={comments}
          onCommentsChange={updateComments}
          onShowBlock={(blockId) => {
            setBlockSelect([blockId]);
            editorRef.current?.focusBlock(blockId);
          }}
          onClose={() => setCommentsOpen(false)}
        />
      )}

      {historyOpen && (
        <HistoryDialog
          t={t}
          lang={lang}
          project={project}
          snapshots={snapshots}
          onSnapshotsChange={updateSnapshots}
          onRestore={(restored) => {
            onChange(restored);
            setInlineOutputs({});
            setHistoryOpen(false);
          }}
          onClose={() => setHistoryOpen(false)}
        />
      )}

      {marketplaceOpen && (
        <MarketplaceDialog
          t={t}
          lang={lang}
          project={project}
          onChangeProject={onChange}
          onClose={() => setMarketplaceOpen(false)}
        />
      )}

      {dataOpen && (
        <DataDialog
          t={t}
          lang={lang}
          project={project}
          onApplyProject={(next) => onChange(next)}
          onClose={() => setDataOpen(false)}
        />
      )}

      {classroomOpen && (
        <ClassroomDialog
          t={t}
          lang={lang}
          project={project}
          classroom={classroom}
          onClassroomChange={updateClassroom}
          onClose={() => setClassroomOpen(false)}
        />
      )}

      {replOpen && (
        <ReplDialog t={t} lang={lang} onClose={() => setReplOpen(false)} />
      )}

      {profileOpen && (
        <ProfilerDialog
          t={t}
          lang={lang}
          project={project}
          activeFile={activeFile}
          onClose={() => setProfileOpen(false)}
          onFocusBlock={(nodeId) => {
            setBlockSelect([nodeId]);
            editorRef.current?.focusBlock(nodeId);
            setProfileOpen(false);
          }}
        />
      )}

      {debugOpen && (
        <DebugDialog
          t={t}
          lang={lang}
          project={project}
          activeFile={activeFile}
          onClose={() => setDebugOpen(false)}
          onFocusBlock={(nodeId) => {
            setBlockSelect([nodeId]);
            editorRef.current?.focusBlock(nodeId);
          }}
        />
      )}

      {testsOpen && (
        <TestsDialog
          t={t}
          lang={lang}
          project={project}
          onChange={onChange}
          onClose={() => setTestsOpen(false)}
          onFocusBlock={(nodeId) => {
            setBlockSelect([nodeId]);
            editorRef.current?.focusBlock(nodeId);
          }}
        />
      )}

      {packagesOpen && (
        <PackagesDialog
          t={t}
          lang={lang}
          project={project}
          onChange={onChange}
          onClose={() => setPackagesOpen(false)}
        />
      )}

      {exportOpen && (
        <ExportDialog
          t={t}
          lang={lang}
          project={project}
          activeFile={activeFile}
          onBusyChange={setExporting}
          onClose={() => setExportOpen(false)}
        />
      )}

      {dialog && (
        <NameDialog
          t={t}
          state={dialog}
          project={project}
          onClose={() => setDialog(null)}
          onApply={applyDialog}
        />
      )}
      </Suspense>
    </div>
  );
}

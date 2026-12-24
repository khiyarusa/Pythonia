// Stage 62 animation coverage catalog. Each entry must point to a real marker
// in styles/app.css or a real component/testid hook; the automated test scans
// the sources and fails if an interaction loses its motion evidence.

export interface MotionCatalogEntry {
  id: string;
  title: string;
  /** CSS selector / class / data attribute that implements this motion. */
  marker: string;
  /** What happens in Calm / prefers-reduced-motion. */
  calm: "fade" | "off" | "instant";
  where: "css" | "tsx";
}

export const INTERACTION_CATALOG: readonly MotionCatalogEntry[] = [
  { id: "button-primary", title: "Primary button", marker: ".btn:active", calm: "fade", where: "css" },
  { id: "button-secondary", title: "Secondary button", marker: ".btn.ghost:active", calm: "fade", where: "css" },
  { id: "fab", title: "Floating action button", marker: ".fab", calm: "fade", where: "css" },
  { id: "panel-block", title: "Block panel (drawer)", marker: ".drawer-panel", calm: "fade", where: "css" },
  { id: "panel-code", title: "Code panel", marker: ".code-drawer", calm: "fade", where: "css" },
  { id: "panel-run", title: "Run panel", marker: ".console-drawer", calm: "fade", where: "css" },
  { id: "menu-more", title: "More menu / dropdown", marker: ".more-tools-panel", calm: "fade", where: "css" },
  { id: "tabs", title: "Tabs with sliding indicator", marker: "tab-indicator", calm: "instant", where: "tsx" },
  { id: "chip", title: "Category chip", marker: ".filter-chip", calm: "fade", where: "css" },
  { id: "switch", title: "Settings switch", marker: ".segmented button", calm: "fade", where: "css" },
  { id: "slider", title: "Slider", marker: "input[type=\"range\"]", calm: "instant", where: "css" },
  { id: "pickup", title: "Pick up block", marker: "triggerBlockFx", calm: "off", where: "tsx" },
  { id: "drag", title: "Drag block shadow/compat glow", marker: "blocklyDraggable", calm: "off", where: "css" },
  { id: "snap", title: "Snap connect", marker: ".snap-ripple.snap", calm: "off", where: "css" },
  { id: "reject", title: "Rejected connect", marker: ".snap-ripple.reject", calm: "fade", where: "css" },
  { id: "delete", title: "Delete block + undo toast", marker: ".snap-ripple.delete", calm: "off", where: "css" },
  { id: "duplicate", title: "Duplicate block", marker: ".snap-ripple.duplicate", calm: "off", where: "css" },
  { id: "collapse", title: "Collapse/expand group", marker: ".accordion-in", calm: "instant", where: "css" },
  { id: "zoom", title: "Canvas zoom", marker: ".blocklyZoom", calm: "instant", where: "css" },
  { id: "pan", title: "Canvas pan", marker: "scrollbars: { horizontal: true, vertical: true }", calm: "instant", where: "tsx" },
  { id: "toast", title: "Toast", marker: "toast-viewport", calm: "fade", where: "tsx" },
  { id: "modal", title: "Modal / bottom sheet", marker: "modal-backdrop", calm: "fade", where: "tsx" },
  { id: "sheet", title: "Bottom sheet", marker: "sheet-up", calm: "fade", where: "css" },
  { id: "celebration", title: "Success celebration", marker: "workspace-confetti", calm: "off", where: "tsx" },
  { id: "field-error", title: "Field error shake", marker: ".field-error", calm: "fade", where: "css" },
  { id: "loading", title: "Loading / skeleton", marker: "skeleton-shimmer", calm: "off", where: "css" },
  { id: "page-switch", title: "Screen switch", marker: "view-in", calm: "fade", where: "css" },
  { id: "mascot", title: "Mascot Pip states", marker: "mood-sad", calm: "off", where: "css" },
  { id: "living-bg", title: "Living background", marker: "orb-drift", calm: "off", where: "css" },
  { id: "cards", title: "Project/template/lesson/install/highlight motion", marker: "card-stagger-in", calm: "fade", where: "css" },
] as const;

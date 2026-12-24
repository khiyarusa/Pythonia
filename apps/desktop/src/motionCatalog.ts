// Stage 62 + Stage 77 animation coverage catalog. Each entry points to a real
// marker in styles/app.css or a real component/testid hook; every entry
// declares duration, transform/opacity properties, reduced-motion and
// low-power fallbacks (docs/121 §9). The automated test validates all fields
// and scans the sources so an interaction cannot lose its motion evidence.

export type MotionPropertyName = "transform" | "opacity";
export type MotionFallback = "off" | "fade" | "instant";

export interface MotionCatalogEntry {
  id: string;
  title: string;
  /** CSS selector / class / data attribute that implements this motion. */
  marker: string;
  /** What happens in Calm / prefers-reduced-motion. */
  calm: "fade" | "off" | "instant";
  where: "css" | "tsx";
  durationMs: number;
  properties: MotionPropertyName[];
  reducedMotion: MotionFallback;
  lowPower: MotionFallback;
  celebration?: boolean;
}

export const INTERACTION_CATALOG: readonly MotionCatalogEntry[] = [
  { id: "button-primary", title: "Primary button", marker: ".btn:active", calm: "fade", where: "css", durationMs: 120, properties: ["transform", "opacity"], reducedMotion: "fade", lowPower: "fade" },
  { id: "button-secondary", title: "Secondary button", marker: ".btn.ghost:active", calm: "fade", where: "css", durationMs: 120, properties: ["transform", "opacity"], reducedMotion: "fade", lowPower: "fade" },
  { id: "fab", title: "Floating action button", marker: ".fab", calm: "fade", where: "css", durationMs: 180, properties: ["transform", "opacity"], reducedMotion: "fade", lowPower: "off" },
  { id: "panel-block", title: "Block panel (drawer)", marker: ".drawer-panel", calm: "fade", where: "css", durationMs: 240, properties: ["transform", "opacity"], reducedMotion: "fade", lowPower: "fade" },
  { id: "panel-code", title: "Code panel", marker: ".code-drawer", calm: "fade", where: "css", durationMs: 240, properties: ["transform", "opacity"], reducedMotion: "fade", lowPower: "fade" },
  { id: "panel-run", title: "Run panel", marker: ".console-drawer", calm: "fade", where: "css", durationMs: 240, properties: ["transform", "opacity"], reducedMotion: "fade", lowPower: "fade" },
  { id: "menu-more", title: "More menu / dropdown", marker: ".more-tools-panel", calm: "fade", where: "css", durationMs: 180, properties: ["transform", "opacity"], reducedMotion: "fade", lowPower: "fade" },
  { id: "tabs", title: "Tabs with sliding indicator", marker: "tab-indicator", calm: "instant", where: "tsx", durationMs: 180, properties: ["transform"], reducedMotion: "instant", lowPower: "instant" },
  { id: "chip", title: "Category chip", marker: ".filter-chip", calm: "fade", where: "css", durationMs: 120, properties: ["transform", "opacity"], reducedMotion: "fade", lowPower: "fade" },
  { id: "switch", title: "Settings switch", marker: ".segmented button", calm: "fade", where: "css", durationMs: 120, properties: ["transform", "opacity"], reducedMotion: "fade", lowPower: "fade" },
  { id: "slider", title: "Slider", marker: "input[type=\"range\"]", calm: "instant", where: "css", durationMs: 80, properties: ["opacity"], reducedMotion: "instant", lowPower: "instant" },
  { id: "pickup", title: "Pick up block", marker: "triggerBlockFx", calm: "off", where: "tsx", durationMs: 260, properties: ["transform", "opacity"], reducedMotion: "off", lowPower: "off" },
  { id: "drag", title: "Drag block shadow/compat glow", marker: "blocklyDraggable", calm: "off", where: "css", durationMs: 120, properties: ["transform", "opacity"], reducedMotion: "off", lowPower: "off" },
  { id: "snap", title: "Snap connect", marker: ".snap-ripple.snap", calm: "off", where: "css", durationMs: 300, properties: ["transform", "opacity"], reducedMotion: "off", lowPower: "off" },
  { id: "reject", title: "Rejected connect", marker: ".snap-ripple.reject", calm: "fade", where: "css", durationMs: 260, properties: ["transform", "opacity"], reducedMotion: "fade", lowPower: "fade" },
  { id: "delete", title: "Delete block + undo toast", marker: ".snap-ripple.delete", calm: "off", where: "css", durationMs: 300, properties: ["transform", "opacity"], reducedMotion: "off", lowPower: "off" },
  { id: "duplicate", title: "Duplicate block", marker: ".snap-ripple.duplicate", calm: "off", where: "css", durationMs: 300, properties: ["transform", "opacity"], reducedMotion: "off", lowPower: "off" },
  { id: "collapse", title: "Collapse/expand group", marker: ".accordion-in", calm: "instant", where: "css", durationMs: 180, properties: ["transform", "opacity"], reducedMotion: "instant", lowPower: "instant" },
  { id: "zoom", title: "Canvas zoom", marker: ".blocklyZoom", calm: "instant", where: "css", durationMs: 180, properties: ["transform", "opacity"], reducedMotion: "instant", lowPower: "instant" },
  { id: "pan", title: "Canvas pan", marker: "scrollbars: { horizontal: true, vertical: true }", calm: "instant", where: "tsx", durationMs: 80, properties: ["transform"], reducedMotion: "instant", lowPower: "instant" },
  { id: "toast", title: "Toast", marker: "toast-viewport", calm: "fade", where: "tsx", durationMs: 240, properties: ["transform", "opacity"], reducedMotion: "fade", lowPower: "fade" },
  { id: "modal", title: "Modal / bottom sheet", marker: "modal-backdrop", calm: "fade", where: "tsx", durationMs: 180, properties: ["transform", "opacity"], reducedMotion: "fade", lowPower: "fade" },
  { id: "sheet", title: "Bottom sheet", marker: "sheet-up", calm: "fade", where: "css", durationMs: 240, properties: ["transform", "opacity"], reducedMotion: "fade", lowPower: "fade" },
  { id: "celebration", title: "Success celebration", marker: "workspace-confetti", calm: "off", where: "tsx", durationMs: 1200, properties: ["transform", "opacity"], reducedMotion: "off", lowPower: "off", celebration: true },
  { id: "field-error", title: "Field error shake", marker: ".field-error", calm: "fade", where: "css", durationMs: 260, properties: ["transform", "opacity"], reducedMotion: "fade", lowPower: "fade" },
  { id: "loading", title: "Loading / skeleton", marker: "skeleton-shimmer", calm: "off", where: "css", durationMs: 300, properties: ["opacity"], reducedMotion: "off", lowPower: "off" },
  { id: "page-switch", title: "Screen switch", marker: "view-in", calm: "fade", where: "css", durationMs: 260, properties: ["transform", "opacity"], reducedMotion: "fade", lowPower: "fade" },
  // durationMs is the interruptible feedback slice, not an ambient loop's
  // period (the mood/background animations repeat until their state changes).
  { id: "mascot", title: "Mascot Pip states", marker: "mood-sad", calm: "off", where: "css", durationMs: 300, properties: ["transform"], reducedMotion: "off", lowPower: "off" },
  { id: "living-bg", title: "Living background", marker: "orb-drift", calm: "off", where: "css", durationMs: 300, properties: ["transform"], reducedMotion: "off", lowPower: "off" },
  { id: "cards", title: "Project/template/lesson/install/highlight motion", marker: "card-stagger-in", calm: "fade", where: "css", durationMs: 260, properties: ["transform", "opacity"], reducedMotion: "fade", lowPower: "fade" },
  // Stage 77 v7 shell evolved motion
  { id: "rail-reaction", title: "Right rail icon press/active", marker: ".v7-rail-btn:active", calm: "fade", where: "css", durationMs: 120, properties: ["transform", "opacity"], reducedMotion: "fade", lowPower: "fade" },
  { id: "rail-badge-pop", title: "Problems/count badge pop", marker: ".v7-rail-badge", calm: "fade", where: "css", durationMs: 180, properties: ["transform", "opacity"], reducedMotion: "fade", lowPower: "off" },
  { id: "panel-spring", title: "Floating panel spring open", marker: ".v7-float-panel", calm: "fade", where: "css", durationMs: 240, properties: ["transform", "opacity"], reducedMotion: "fade", lowPower: "fade" },
  { id: "pin-bounce", title: "Panel pin bounce", marker: ".v7-pin-btn.active", calm: "fade", where: "css", durationMs: 180, properties: ["transform", "opacity"], reducedMotion: "fade", lowPower: "off" },
  { id: "tip-slide", title: "Tip card slide from rail", marker: ".tip-card", calm: "fade", where: "css", durationMs: 180, properties: ["transform", "opacity"], reducedMotion: "fade", lowPower: "fade" },
  { id: "saved-tick", title: "Saved indicator tick", marker: ".saved-badge[data-fresh=\"1\"]", calm: "fade", where: "css", durationMs: 280, properties: ["transform", "opacity"], reducedMotion: "fade", lowPower: "off" },
  { id: "empty-invite", title: "Empty-canvas invitation", marker: ".editor-empty", calm: "fade", where: "css", durationMs: 260, properties: ["transform", "opacity"], reducedMotion: "fade", lowPower: "fade" },
  { id: "canvas-ambience", title: "Canvas ambience reacts to pan/zoom", marker: ".v7-canvas-ambience", calm: "off", where: "css", durationMs: 200, properties: ["transform", "opacity"], reducedMotion: "off", lowPower: "off" },
  { id: "search-palette", title: "Ctrl+K search palette", marker: ".search-wrap", calm: "fade", where: "css", durationMs: 120, properties: ["transform", "opacity"], reducedMotion: "fade", lowPower: "fade" },
  { id: "toolbox-pin-pop", title: "Toolbox pin toggle", marker: ".v7-toolbox-pin.active", calm: "fade", where: "tsx", durationMs: 120, properties: ["transform", "opacity"], reducedMotion: "fade", lowPower: "fade" },
  { id: "run-breathe", title: "Run button breathing while running", marker: ".v7-run-btn.running", calm: "off", where: "css", durationMs: 300, properties: ["transform", "opacity"], reducedMotion: "off", lowPower: "off" },
  { id: "export-ring", title: "Export progress ring during real save", marker: ".export-progress.busy", calm: "fade", where: "css", durationMs: 240, properties: ["transform", "opacity"], reducedMotion: "fade", lowPower: "fade" },
] as const;

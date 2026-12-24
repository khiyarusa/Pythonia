// Stage 62 — real toast queue with enter/exit presence and Undo actions.
export interface ToastItem {
  id: number;
  message: string;
  actionLabel?: string;
  onAction?: () => void;
  durationMs: number;
  closing?: boolean;
}

type Listener = (items: ToastItem[]) => void;
let items: ToastItem[] = [];
const listeners = new Set<Listener>();
let seq = 0;
const timers = new Map<number, ReturnType<typeof setTimeout>>();

function emit() {
  const snapshot = items.map((t) => ({ ...t }));
  for (const l of listeners) l(snapshot);
}

export function subscribeToasts(listener: Listener): () => void {
  listeners.add(listener);
  listener(items.map((t) => ({ ...t })));
  return () => listeners.delete(listener);
}

export function toastItems(): ToastItem[] {
  return items.map((t) => ({ ...t }));
}

export function dismissToast(id: number, immediate = false): void {
  const item = items.find((t) => t.id === id);
  if (!item) return;
  const timer = timers.get(id);
  if (timer) {
    clearTimeout(timer);
    timers.delete(id);
  }
  if (immediate) {
    items = items.filter((t) => t.id !== id);
    emit();
    return;
  }
  if (item.closing) return;
  items = items.map((t) => (t.id === id ? { ...t, closing: true } : t));
  emit();
  const exitTimer = setTimeout(() => {
    items = items.filter((t) => t.id !== id);
    timers.delete(id);
    emit();
  }, 90);
  timers.set(id, exitTimer);
}

export function showToast(input: {
  message: string;
  actionLabel?: string;
  onAction?: () => void;
  durationMs?: number;
}): number {
  // Keep at most 3 toasts visible so the primary action is never covered.
  if (items.filter((t) => !t.closing).length >= 3) {
    const oldest = items.find((t) => !t.closing);
    if (oldest) dismissToast(oldest.id, true);
  }
  const id = ++seq;
  const item: ToastItem = {
    id,
    message: input.message,
    actionLabel: input.actionLabel,
    onAction: input.onAction,
    durationMs: Math.max(1500, input.durationMs ?? 5000),
  };
  items = [...items, item];
  emit();
  const timer = setTimeout(() => dismissToast(id), item.durationMs);
  timers.set(id, timer);
  return id;
}

export function clearToasts(): void {
  for (const timer of timers.values()) clearTimeout(timer);
  timers.clear();
  items = [];
  emit();
}

try {
  if (typeof window !== "undefined") {
    (window as any).__pythoniaShowToast = showToast;
    (window as any).__pythoniaToastItems = toastItems;
  }
} catch { /* ignore */ }

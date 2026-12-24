import React, { useEffect, useState } from "react";
import { tabIndicatorOffset } from "../motionEngine";
import { dismissToast, subscribeToasts, type ToastItem } from "../toast";

/** Pressable wrapper: adds the shared scale(0.97) press feedback. */
export function Pressable({
  className = "",
  children,
  ...rest
}: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button type="button" className={`pressable ${className}`} {...rest}>
      {children}
    </button>
  );
}

/** Sliding-indicator tabs; the indicator mirrors automatically in RTL. */
export function Tabs({
  items,
  activeId,
  onChange,
  ariaLabel,
  rtl = false,
}: {
  items: Array<{ id: string; label: React.ReactNode; testId?: string }>;
  activeId: string;
  onChange: (id: string) => void;
  ariaLabel: string;
  rtl?: boolean;
}) {
  const index = Math.max(0, items.findIndex((it) => it.id === activeId));
  const width = items.length ? 100 / items.length : 100;
  return (
    <div className="tabs" role="tablist" aria-label={ariaLabel} data-rtl={rtl ? "1" : "0"}>
      <span
        className="tab-indicator"
        aria-hidden="true"
        style={{
          width: `${width}%`,
          transform: `translateX(${tabIndicatorOffset(index, rtl)}%)`,
        }}
      />
      {items.map((it) => (
        <button
          key={it.id}
          type="button"
          role="tab"
          aria-selected={activeId === it.id}
          className={`tab-btn ${activeId === it.id ? "active" : ""}`}
          data-testid={it.testId}
          onClick={() => onChange(it.id)}
        >
          {it.label}
        </button>
      ))}
    </div>
  );
}

/** Content-shaped skeleton used while lazy views load (never a lone spinner). */
export function Skeleton({ lines = 3 }: { lines?: number }) {
  return (
    <div className="skeleton" data-testid="skeleton" aria-hidden="true">
      <span className="skeleton-line skeleton-title" />
      {Array.from({ length: lines }, (_, i) => (
        <span key={i} className="skeleton-line" style={{ width: `${92 - (i % 3) * 14}%` }} />
      ))}
    </div>
  );
}

/** Bottom-corner toast stack with auto-dismiss bar, Undo action and exit fade. */
export function ToastViewport({ t }: { t: any }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  useEffect(() => subscribeToasts(setItems), []);
  if (!items.length) return null;
  return (
    <div className="toast-viewport" data-testid="toast-viewport" aria-live="polite" aria-atomic="false">
      {items.map((item) => (
        <div
          key={item.id}
          className={`toast clay ${item.closing ? "closing" : ""}`}
          role="status"
          data-testid="toast"
          data-closing={item.closing ? "1" : "0"}
        >
          <span className="toast-message" dir="auto">{item.message}</span>
          {item.actionLabel && (
            <Pressable
              className="btn soft small toast-action"
              data-testid="toast-action"
              onClick={() => {
                item.onAction?.();
                dismissToast(item.id);
              }}
            >
              {item.actionLabel}
            </Pressable>
          )}
          <button
            type="button"
            className="icon-btn small toast-dismiss"
            aria-label={t.toast?.dismiss ?? "Dismiss"}
            data-testid="toast-dismiss"
            onClick={() => dismissToast(item.id)}
          >
            ✕
          </button>
          <span
            className="toast-timer"
            aria-hidden="true"
            style={{ animationDuration: `${item.durationMs}ms` }}
          />
        </div>
      ))}
    </div>
  );
}

import { useEffect, useRef, type RefObject } from "react";

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Accessible modal behavior: moves focus inside the dialog, traps Tab/Shift+Tab,
 * closes on Escape and restores focus to the trigger when unmounted.
 */
export function useModalA11y<T extends HTMLElement>(
  ref: RefObject<T | null>,
  onClose: () => void,
  active = true,
): void {
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    if (!active) return;
    const el = ref.current;
    if (!el) return;
    const previous = document.activeElement as HTMLElement | null;
    if (!el.hasAttribute("tabindex")) el.setAttribute("tabindex", "-1");
    const getFocusables = () =>
      Array.from(el.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
        (n) => !n.hasAttribute("disabled") && (n.offsetParent !== null || n === document.activeElement) && n.getAttribute("aria-hidden") !== "true",
      );
    const focusTimer = setTimeout(() => {
      const list = getFocusables();
      const preferred =
        list.find((n) => n.tagName === "INPUT" && (n as HTMLInputElement).type !== "file" && (n as HTMLInputElement).type !== "hidden") ??
        list.find((n) => n.tagName === "TEXTAREA") ??
        list.find((n) => n.tagName === "SELECT") ??
        list[0] ??
        el;
      preferred.focus({ preventScroll: true });
    }, 10);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        closeRef.current?.();
        return;
      }
      if (e.key === "Tab") {
        const list = getFocusables();
        if (list.length === 0) {
          e.preventDefault();
          el.focus();
          return;
        }
        const activeEl = document.activeElement as HTMLElement | null;
        const idx = activeEl ? list.indexOf(activeEl) : -1;
        if (e.shiftKey) {
          if (idx <= 0) {
            e.preventDefault();
            list[list.length - 1].focus();
          }
        } else if (idx === -1 || idx === list.length - 1) {
          e.preventDefault();
          list[0].focus();
        }
      }
    };
    document.addEventListener("keydown", onKeyDown, true);
    return () => {
      clearTimeout(focusTimer);
      document.removeEventListener("keydown", onKeyDown, true);
      if (previous && typeof previous.focus === "function" && document.contains(previous)) {
        setTimeout(() => previous.focus({ preventScroll: true }), 0);
      }
    };
  }, [active]);
}

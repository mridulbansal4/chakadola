/** WCAG 2.2 AA (SC 2.4.3 / 2.4.11) Tab / Shift+Tab focus wrap helper for aria-modal dialogs. */

const FOCUSABLE_SELECTOR = [
  "a[href]",
  "button:not(:disabled):not([aria-disabled='true'])",
  "input:not(:disabled):not([type='hidden'])",
  "select:not(:disabled)",
  "textarea:not(:disabled)",
  "[tabindex]:not([tabindex='-1'])",
].join(", ");

export function getFocusableElements(container: HTMLElement | null): HTMLElement[] {
  if (!container) return [];
  return Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter((el) => {
    if (el.closest("[inert]") || el.getAttribute("aria-hidden") === "true") return false;
    const style = window.getComputedStyle(el);
    return style.display !== "none" && style.visibility !== "hidden";
  });
}

export function trapModalTabKey(e: KeyboardEvent, container: HTMLElement | null): void {
  if (e.key !== "Tab" || !container) return;
  const focusables = getFocusableElements(container);
  if (focusables.length === 0) {
    e.preventDefault();
    container.focus({ preventScroll: true });
    return;
  }
  const first = focusables[0]!;
  const last = focusables[focusables.length - 1]!;
  const active = document.activeElement instanceof HTMLElement ? document.activeElement : null;

  if (e.shiftKey) {
    if (!active || !container.contains(active) || active === first || active === container) {
      e.preventDefault();
      last.focus({ preventScroll: true });
    }
  } else if (!active || !container.contains(active) || active === last) {
    e.preventDefault();
    first.focus({ preventScroll: true });
  }
}

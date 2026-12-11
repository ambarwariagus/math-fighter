const FOCUSABLE_SELECTOR = [
  'button:not([disabled]):not([tabindex="-1"])',
  'a[href]:not([tabindex="-1"])',
  'input:not([disabled]):not([type="hidden"]):not([tabindex="-1"])',
  'select:not([disabled]):not([tabindex="-1"])',
  'textarea:not([disabled]):not([tabindex="-1"])',
  '[tabindex]:not([tabindex="-1"]):not([disabled])',
].join(', ');

export interface DialogFocusOptions {
  initialFocus?: HTMLElement | null;
  onEscape?: () => void;
  restoreFocus?: boolean;
}

function getFocusableElements(root: HTMLElement): HTMLElement[] {
  return Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
    (el) => !el.hasAttribute('hidden') && el.getAttribute('aria-hidden') !== 'true'
  );
}

/**
 * Traps keyboard Tab navigation inside an active dialog/overlay, focuses the initial control on open,
 * optionally handles Escape for dismissible dialogs, and restores previous focus on close.
 */
export function activateDialogFocus(
  dialogRoot: HTMLElement,
  options: DialogFocusOptions = {}
): () => void {
  const activeBeforeOpen = document.activeElement;
  const previousFocus =
    activeBeforeOpen instanceof HTMLElement &&
    activeBeforeOpen !== document.body &&
    !dialogRoot.contains(activeBeforeOpen)
      ? activeBeforeOpen
      : null;

  const focusables = getFocusableElements(dialogRoot);
  const initialTarget =
    options.initialFocus && !options.initialFocus.hasAttribute('disabled')
      ? options.initialFocus
      : focusables[0] ?? dialogRoot;

  if (initialTarget === dialogRoot && !dialogRoot.hasAttribute('tabindex')) {
    dialogRoot.setAttribute('tabindex', '-1');
  }

  // Defer one frame so newly mounted DOM is layout-ready before focusing
  const rafId = window.requestAnimationFrame(() => {
    if (dialogRoot.isConnected) {
      initialTarget.focus({ preventScroll: true });
    }
  });

  const onKeyDown = (e: KeyboardEvent): void => {
    if (e.key === 'Escape' && options.onEscape) {
      e.preventDefault();
      e.stopPropagation();
      options.onEscape();
      return;
    }

    if (e.key !== 'Tab') return;

    const currentFocusables = getFocusableElements(dialogRoot);
    if (currentFocusables.length === 0) {
      e.preventDefault();
      dialogRoot.focus({ preventScroll: true });
      return;
    }

    const first = currentFocusables[0];
    const last = currentFocusables[currentFocusables.length - 1];
    const active = document.activeElement;

    if (e.shiftKey) {
      if (active === first || active === dialogRoot || !dialogRoot.contains(active)) {
        e.preventDefault();
        last.focus();
      }
    } else if (active === last || !dialogRoot.contains(active)) {
      e.preventDefault();
      first.focus();
    }
  };

  window.addEventListener('keydown', onKeyDown, true);

  return () => {
    window.cancelAnimationFrame(rafId);
    window.removeEventListener('keydown', onKeyDown, true);
    if (options.restoreFocus !== false && previousFocus && previousFocus.isConnected) {
      previousFocus.focus({ preventScroll: true });
    }
  };
}

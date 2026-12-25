export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return false;
  }
  if (document.documentElement.classList.contains('vs-reduced-motion')) {
    return true;
  }
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
}

export function getPreferredScrollBehavior(): ScrollBehavior {
  return prefersReducedMotion() ? 'auto' : 'smooth';
}

export function scrollWindowToTop(): void {
  if (typeof window === 'undefined') return;
  window.scrollTo({ top: 0, behavior: getPreferredScrollBehavior() });
}

export function scrollElementIntoView(
  element: Element | null | undefined,
  block: ScrollLogicalPosition = 'start'
): void {
  if (!element) return;
  element.scrollIntoView({ behavior: getPreferredScrollBehavior(), block });
}

import type { Rotator } from '@/lib/rotator';

/** Pauses while the mouse is over `el`. Touch is ignored: a tap would leave it paused. */
export function pauseOnHover(el: HTMLElement, rotator: Rotator): void {
  el.addEventListener('pointerenter', (event) => {
    if (event.pointerType === 'mouse') rotator.pause('hover');
  });
  el.addEventListener('pointerleave', () => rotator.resume('hover'));
}

/** Pauses while the keyboard focus is inside `el`. Focus left by a click or a tap does not count. */
export function pauseOnFocus(el: HTMLElement, rotator: Rotator): void {
  el.addEventListener('focusin', (event) => {
    if (event.target instanceof Element && event.target.matches(':focus-visible')) {
      rotator.pause('focus');
    }
  });
  el.addEventListener('focusout', (event) => {
    if (!(event.relatedTarget instanceof Node && el.contains(event.relatedTarget))) {
      rotator.resume('focus');
    }
  });
}

/** Pauses while `el` is off screen; `onToggle` also hears about each change. */
export function pauseOffscreen(
  el: HTMLElement,
  rotator: Rotator,
  onToggle?: (visible: boolean) => void,
): void {
  if (!('IntersectionObserver' in window)) {
    onToggle?.(true);
    return;
  }
  rotator.pause('offscreen');
  new IntersectionObserver((entries) => {
    const visible = entries[entries.length - 1].isIntersecting;
    if (visible) rotator.resume('offscreen');
    else rotator.pause('offscreen');
    onToggle?.(visible);
  }).observe(el);
}

export const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)');

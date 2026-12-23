/**
 * Hero messages: they alternate on their own every 11 s and stop while the
 * pointer is over the text, the keyboard focus is inside or the hero is off
 * screen. With prefers-reduced-motion, or without this script, the three
 * messages are shown one after the other (CSS) and nothing rotates.
 */
import { Rotator } from '@/lib/rotator';
import { heroCells } from '@/scripts/hero-cells';
import { pauseOffscreen, pauseOnFocus, pauseOnHover, reducedMotion } from '@/scripts/auto-pause';

const root = document.querySelector<HTMLElement>('[data-hero]');
const panels = [...(root?.querySelectorAll<HTMLElement>('[data-hero-panel]') ?? [])];

if (root && panels.length > 1) {
  const motion = reducedMotion();
  const canvas = root.querySelector<HTMLCanvasElement>('[data-hero-cells]');
  const cells = canvas && heroCells(canvas, root, motion);
  const rotator = new Rotator({
    count: panels.length,
    interval: 11_000,
    autoplay: !motion.matches,
    onChange: (index) => {
      root.dataset.moved = '';
      panels.forEach((panel, i) => panel.toggleAttribute('data-active', i === index));
      cells?.show(index);
    },
  });

  root.querySelectorAll<HTMLElement>('[data-hero-text]').forEach((el) => pauseOnHover(el, rotator));
  pauseOnFocus(root, rotator);
  pauseOffscreen(root, rotator, (visible) => cells?.setVisible(visible));
  motion.addEventListener('change', () => rotator.setAutoplay(!motion.matches));
}

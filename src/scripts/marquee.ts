/**
 * Continuous carousels (Marquee.astro). The movement is a CSS animation; this script
 * gives every row the same speed and makes the side buttons move it one item.
 */
import { restingOffsets, stepFrom } from '@/lib/carousel';

const pxPerSecond = 30;
const slideMs = 450;
/** After a tap the row waits, so the item can be read. */
const holdMs = 6000;

for (const root of document.querySelectorAll<HTMLElement>('[data-marquee]')) {
  const view = root.querySelector<HTMLElement>('.marquee');
  const track = root.querySelector<HTMLElement>('.marquee-track');
  const group = root.querySelector<HTMLElement>('.marquee-group');
  if (!view || !track || !group) continue;

  // Until it is measured, the CSS default applies. The width changes with the screen.
  new ResizeObserver(() => {
    const width = group.getBoundingClientRect().width;
    if (width > 0) root.style.setProperty('--marquee-seconds', `${width / pxPerSecond}s`);
  }).observe(group);

  let frame = 0;
  let release = 0;
  /** Px of the running slide that are still to go. */
  let pending = 0;

  const slide = (direction: 1 | -1) => {
    // None with reduced motion, where the buttons are not shown either.
    const animation = track.getAnimations()[0];
    const duration = Number(animation?.effect?.getComputedTiming().duration);
    const loop = group.getBoundingClientRect().width;
    if (!animation || !(duration > 0) || !(loop > 0)) return;

    root.toggleAttribute('data-held', true);
    window.clearTimeout(release);
    release = window.setTimeout(() => root.removeAttribute('data-held'), holdMs);
    cancelAnimationFrame(frame);

    const origin = group.getBoundingClientRect().left;
    const items = [...group.children].map((item) => {
      const box = item.getBoundingClientRect();
      return { start: box.left - origin, width: box.width };
    });
    const gap = parseFloat(getComputedStyle(group).columnGap) || 0;
    const rests = restingOffsets(items, view.clientWidth, gap, loop);

    const time = Number(animation.currentTime) % duration;
    const from = (time / duration) * loop;
    // Quick taps add up: each one counts from where the previous slide was going.
    const heading = (((from + pending) % loop) + loop) % loop;
    const distance = pending + stepFrom(heading, rests, loop, direction);
    pending = distance;
    const started = performance.now();

    const draw = (now: number) => {
      const progress = Math.min(1, Math.max(0, (now - started) / slideMs));
      const moved = distance * (1 - (1 - progress) ** 3);
      pending = distance - moved;
      const offset = (((from + moved) % loop) + loop) % loop;
      animation.currentTime = (offset / loop) * duration;
      if (progress < 1) frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
  };

  root.querySelector('[data-marquee-prev]')?.addEventListener('click', () => slide(-1));
  root.querySelector('[data-marquee-next]')?.addEventListener('click', () => slide(1));
}

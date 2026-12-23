/**
 * Projects carousel: a native scrolling row that advances one project every
 * 6 s. It stops under the mouse, with the keyboard focus inside, while a finger
 * is on it or off screen, and does not advance with prefers-reduced-motion.
 */
import { Rotator } from '@/lib/rotator';
import { nextScroll } from '@/lib/scroll-row';
import { pauseOffscreen, pauseOnFocus, pauseOnHover, reducedMotion } from '@/scripts/auto-pause';

const root = document.querySelector<HTMLElement>('[data-projects]');
const list = root?.querySelector<HTMLElement>('[data-projects-list]');

if (root && list && list.children.length > 1) {
  const motion = reducedMotion();
  const [first, second] = [...list.children].map((item) => item as HTMLElement);

  const move = (direction: 1 | -1) =>
    list.scrollTo({
      left: nextScroll(list, second.offsetLeft - first.offsetLeft, direction),
      behavior: motion.matches ? 'auto' : 'smooth',
    });

  // Only the timer: the position is the scroll, which the visitor also moves.
  const rotator = new Rotator({
    count: list.children.length,
    interval: 6000,
    autoplay: !motion.matches,
    onChange: (_, reason) => {
      if (reason === 'auto') move(1);
    },
  });
  const restart = () => rotator.go(rotator.index);

  root.querySelector('[data-projects-prev]')?.addEventListener('click', () => {
    move(-1);
    restart();
  });
  root.querySelector('[data-projects-next]')?.addEventListener('click', () => {
    move(1);
    restart();
  });

  list.addEventListener('touchstart', () => rotator.pause('touch'), { passive: true });
  for (const end of ['touchend', 'touchcancel']) {
    list.addEventListener(end, () => {
      rotator.resume('touch');
      restart();
    });
  }

  pauseOnHover(root, rotator);
  pauseOnFocus(root, rotator);
  pauseOffscreen(root, rotator);
  motion.addEventListener('change', () => rotator.setAutoplay(!motion.matches));
}

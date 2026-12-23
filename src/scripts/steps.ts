/**
 * How the work is done: each step puts one piece of the logo in place, on its
 * own and in a loop (2 s per step, 3.6 s with the logo complete). Pointing at,
 * tapping or focusing a step shows it. With prefers-reduced-motion it starts
 * complete and only changes when the visitor picks a step.
 */
import { Rotator } from '@/lib/rotator';
import { pauseOffscreen, pauseOnFocus, pauseOnHover, reducedMotion } from '@/scripts/auto-pause';

const root = document.querySelector<HTMLElement>('[data-steps]');
const list = root?.querySelector<HTMLElement>('[data-step-list]');
const steps = [...(root?.querySelectorAll<HTMLButtonElement>('[data-step]') ?? [])];
const pieces = [...(root?.querySelectorAll<SVGPathElement>('[data-step-piece]') ?? [])];

if (list && steps.length > 1) {
  const motion = reducedMotion();

  const show = (index: number) => {
    steps.forEach((step, i) => {
      if (i === index) step.setAttribute('aria-current', 'step');
      else step.removeAttribute('aria-current');
      step.toggleAttribute('data-pending', i > index);
    });
    pieces.forEach((piece) =>
      piece.toggleAttribute('data-pending', Number(piece.dataset.stepPiece) > index),
    );
  };

  const rotator = new Rotator({
    count: steps.length,
    interval: (index) => (index === steps.length - 1 ? 3600 : 2000),
    autoplay: !motion.matches,
    onChange: show,
  });

  steps.forEach((step, i) => {
    step.disabled = false;
    const pick = () => {
      if (rotator.index !== i) rotator.go(i);
    };
    step.addEventListener('click', pick);
    step.addEventListener('focus', pick);
    step.addEventListener('pointerenter', (event) => {
      if (event.pointerType === 'mouse') pick();
    });
  });

  pauseOnHover(list, rotator);
  pauseOnFocus(list, rotator);
  pauseOffscreen(list, rotator);
  motion.addEventListener('change', () => rotator.setAutoplay(!motion.matches));
  if (motion.matches) rotator.go(steps.length - 1);
  else show(0);
}

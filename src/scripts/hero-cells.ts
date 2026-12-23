/**
 * Hero background: draws the dot grid and the cells that form the logo
 * (src/lib/logo-cells.ts). It only runs while the hero is on screen; with
 * prefers-reduced-motion the logo is drawn once, already formed.
 */
import {
  createCells,
  logoCenter,
  logoLayout,
  placeCell,
  stepCell,
  type Cell,
} from '@/lib/logo-cells';

const dotGap = 24;
const dotSize = 2.5;
/** Time the cells stay scattered before gathering on the other side. */
const scatterMs = 1200;
const frameMs = 1000 / 60;

export interface HeroCells {
  /** Scatters the cells and forms the logo on the side the message leaves free. */
  show(message: number): void;
  setVisible(visible: boolean): void;
}

export function heroCells(
  canvas: HTMLCanvasElement,
  root: HTMLElement,
  motion: MediaQueryList,
): HeroCells | null {
  const context = canvas.getContext('2d');
  if (!context) return null;

  const pieces = (JSON.parse(canvas.dataset.pieces ?? '[]') as string[]).map((d) => new Path2D(d));
  const style = getComputedStyle(canvas);
  const dotColor = style.getPropertyValue('--color-dot');
  const cellColor = style.getPropertyValue('--color-primary');

  let width = 0;
  let height = 0;
  let cells: Cell[] = [];
  let cellSize = 0;
  let message = 0;
  let formed = motion.matches;
  let visible = false;
  let pointer: [number, number] | null = null;
  let frame = 0;
  let last = 0;
  let gather: ReturnType<typeof setTimeout> | undefined;

  const build = () => {
    const first = cells.length === 0;
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    if (!width || !height) return;
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = width * ratio;
    canvas.height = height * ratio;

    const layout = logoLayout(width, height);
    context.setTransform(1, 0, 0, 1, 0, 0);
    cells = createCells(layout, (x, y) => pieces.some((p) => context.isPointInPath(p, x, y)));
    cellSize = (layout.size / layout.perSide) * 0.68;
    context.setTransform(ratio, 0, 0, ratio, 0, 0);

    const center = logoCenter(width, height, message);
    // A resize keeps the logo as it was; only the first time it starts scattered.
    for (const cell of cells) placeCell(cell, center, motion.matches || (!first && formed));
    draw(performance.now());
  };

  const draw = (now: number) => {
    context.clearRect(0, 0, width, height);
    context.globalAlpha = 1;
    context.fillStyle = dotColor;
    for (let x = dotGap / 2; x < width; x += dotGap) {
      for (let y = dotGap / 2; y < height; y += dotGap) {
        context.fillRect(x - dotSize / 2, y - dotSize / 2, dotSize, dotSize);
      }
    }
    context.fillStyle = cellColor;
    for (const cell of cells) {
      const wave = motion.matches
        ? 1
        : 0.88 + 0.12 * Math.sin((cell.x + cell.y) / 80 - (now / 1000) * 1.1);
      const size = dotSize + (cellSize * wave - dotSize) * cell.formed;
      context.globalAlpha = 0.22 + 0.78 * cell.formed;
      context.fillRect(cell.x - size / 2, cell.y - size / 2, size, size);
    }
  };

  const tick = (now: number) => {
    frame = 0;
    if (!visible || motion.matches) return;
    // Fixed steps, so the speed is the same on 60 and 120 Hz screens.
    const steps = Math.min(4, Math.floor((now - last) / frameMs));
    if (steps > 0) {
      last = steps === 4 ? now : last + steps * frameMs;
      const center = logoCenter(width, height, message);
      for (const cell of cells) {
        for (let i = 0; i < steps; i++) stepCell(cell, center, formed, pointer);
      }
      draw(now);
    }
    frame = requestAnimationFrame(tick);
  };

  const wake = () => {
    if (frame || !visible || motion.matches) return;
    last = performance.now();
    frame = requestAnimationFrame(tick);
  };

  const scatter = () => {
    clearTimeout(gather);
    formed = false;
    gather = setTimeout(() => (formed = true), scatterMs);
  };

  root.addEventListener('pointermove', (event) => {
    if (event.pointerType !== 'mouse') return;
    const box = canvas.getBoundingClientRect();
    pointer = [event.clientX - box.left, event.clientY - box.top];
  });
  root.addEventListener('pointerleave', () => (pointer = null));

  motion.addEventListener('change', () => {
    clearTimeout(gather);
    formed = true;
    message = motion.matches ? 0 : message;
    build();
    wake();
  });

  new ResizeObserver(build).observe(canvas);
  if (!motion.matches) scatter();

  return {
    show(next) {
      message = next;
      scatter();
    },
    setVisible(next) {
      visible = next;
      wake();
    },
  };
}

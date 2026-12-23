/**
 * Geometry and movement of the hero cells: a grid of dots where yellow cells
 * gather into the logo and scatter again. Pure functions; the canvas that
 * draws them is in src/scripts/hero-cells.ts.
 */

/** Below this width the logo goes above the text instead of beside it (`wide` breakpoint). */
export const wideFrom = 900;

export interface Cell {
  /** Place inside the logo, relative to its centre. */
  homeX: number;
  homeY: number;
  /** Distance from its place while scattered. */
  driftX: number;
  driftY: number;
  /** Current position, speed and how formed it is (0 scattered, 1 in place). */
  x: number;
  y: number;
  vx: number;
  vy: number;
  formed: number;
  stiffness: number;
}

export interface Layout {
  /** Side of the logo, in px. */
  size: number;
  /** Cells per side of the logo's bounding square. */
  perSide: number;
  /** Furthest a cell scatters from its place. */
  maxDrift: number;
}

export function logoLayout(width: number, height: number): Layout {
  return width < wideFrom
    ? { size: 236, perSide: 32, maxDrift: 36 }
    : { size: Math.min(height * 0.84, width * 0.42, 560), perSide: 42, maxDrift: 66 };
}

/** Centre of the logo: the side the message leaves free, or above the text on a phone. */
export function logoCenter(width: number, height: number, message: number): [number, number] {
  if (width < wideFrom) return [width / 2, 154];
  return [width * (message % 2 === 1 ? 0.225 : 0.755), Math.min(height / 2, 330)];
}

/** Cells whose centre falls inside the logo. `inside` takes 512 × 512 coordinates. */
export function createCells(
  { size, perSide, maxDrift }: Layout,
  inside: (x: number, y: number) => boolean,
  random: () => number = Math.random,
): Cell[] {
  const cells: Cell[] = [];
  for (let column = 0; column < perSide; column++) {
    for (let row = 0; row < perSide; row++) {
      const u = (column + 0.5) / perSide;
      const v = (row + 0.5) / perSide;
      if (!inside(u * 512, v * 512)) continue;
      const angle = random() * Math.PI * 2;
      const drift = 12 + random() * (maxDrift - 12);
      cells.push({
        homeX: (u - 0.5) * size,
        homeY: (v - 0.5) * size,
        driftX: Math.cos(angle) * drift,
        driftY: Math.sin(angle) * drift,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        formed: 0,
        stiffness: 0.0022 + random() * 0.0026,
      });
    }
  }
  return cells;
}

/** Puts a cell straight at its place, formed or scattered, without movement. */
export function placeCell(cell: Cell, [cx, cy]: readonly [number, number], formed: boolean): void {
  cell.x = cx + cell.homeX + (formed ? 0 : cell.driftX);
  cell.y = cy + cell.homeY + (formed ? 0 : cell.driftY);
  cell.vx = 0;
  cell.vy = 0;
  cell.formed = formed ? 1 : 0;
}

const pointerReach = 80;

/** Advances a cell 1/60 s: a critically damped spring, pushed away by the pointer. */
export function stepCell(
  cell: Cell,
  [cx, cy]: readonly [number, number],
  formed: boolean,
  pointer: readonly [number, number] | null,
): void {
  let targetX = cx + cell.homeX + (formed ? 0 : cell.driftX);
  let targetY = cy + cell.homeY + (formed ? 0 : cell.driftY);
  if (pointer) {
    const dx = targetX - pointer[0];
    const dy = targetY - pointer[1];
    const distance = Math.hypot(dx, dy);
    if (distance > 0 && distance < pointerReach) {
      const push = ((pointerReach - distance) * 0.3) / distance;
      targetX += dx * push;
      targetY += dy * push;
    }
  }
  const damping = 2 * Math.sqrt(cell.stiffness);
  cell.vx += (targetX - cell.x) * cell.stiffness - cell.vx * damping;
  cell.vy += (targetY - cell.y) * cell.stiffness - cell.vy * damping;
  cell.x += cell.vx;
  cell.y += cell.vy;
  cell.formed += ((formed ? 1 : 0) - cell.formed) * 0.035;
}

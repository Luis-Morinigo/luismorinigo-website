export interface Span {
  /** Distance from the start of the row, in px. */
  start: number;
  width: number;
}

/**
 * Offsets where the row rests with whole items on screen: as many as fit in
 * `view`, centered. A row repeats every `loop` px, so they are within [0, loop).
 */
export function restingOffsets(items: Span[], view: number, gap: number, loop: number): number[] {
  return items
    .map(({ start, width }) => {
      // 1 px of slack: widths come rounded from the browser.
      const fit = Math.max(1, Math.floor((view + gap + 1) / (width + gap)));
      const margin = (view - (fit * (width + gap) - gap)) / 2;
      return (((start - margin) % loop) + loop) % loop;
    })
    .sort((a, b) => a - b);
}

/** Px to move from `offset` to the next (1) or previous (-1) resting offset, across the loop. */
export function stepFrom(offset: number, rests: number[], loop: number, direction: 1 | -1): number {
  // Already resting there (within 1 px): the step goes to the following one.
  const distances = rests.map((rest) => {
    const ahead = ((((rest - offset) * direction) % loop) + loop) % loop;
    return ahead <= 1 ? ahead + loop : ahead;
  });
  return distances.length > 0 ? Math.min(...distances) * direction : 0;
}

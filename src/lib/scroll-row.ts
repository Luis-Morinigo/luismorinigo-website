export interface ScrollRow {
  scrollLeft: number;
  scrollWidth: number;
  clientWidth: number;
}

/** Tolerance for fractional scroll positions, in px. */
const edge = 8;

/**
 * Where a scrolling row goes when it moves one item: past the last one it
 * returns to the start, and before the first one it goes to the end.
 */
export function nextScroll(row: ScrollRow, itemWidth: number, direction: 1 | -1): number {
  const max = Math.max(0, row.scrollWidth - row.clientWidth);
  if (direction === 1 && row.scrollLeft >= max - edge) return 0;
  if (direction === -1 && row.scrollLeft <= edge) return max;
  return Math.min(max, Math.max(0, row.scrollLeft + direction * itemWidth));
}

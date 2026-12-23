import { describe, expect, it } from 'vitest';
import { nextScroll } from './scroll-row';

const row = (scrollLeft: number) => ({ scrollLeft, scrollWidth: 1552, clientWidth: 1160 });

describe('nextScroll', () => {
  it('moves one item, without going past the end or the start', () => {
    expect(nextScroll({ ...row(0), clientWidth: 370 }, 394, 1)).toBe(394);
    expect(nextScroll(row(0), 394, 1)).toBe(392);
    expect(nextScroll(row(200), 394, -1)).toBe(0);
  });

  it('returns to the start after the last item and to the end before the first', () => {
    expect(nextScroll(row(392), 394, 1)).toBe(0);
    expect(nextScroll(row(384), 394, 1)).toBe(0);
    expect(nextScroll(row(383), 394, 1)).toBe(392);
    expect(nextScroll(row(0), 394, -1)).toBe(392);
    expect(nextScroll(row(8), 394, -1)).toBe(392);
  });

  it('stays still when everything fits', () => {
    const wide = { scrollLeft: 0, scrollWidth: 800, clientWidth: 1160 };
    expect(nextScroll(wide, 394, 1)).toBe(0);
    expect(nextScroll(wide, 394, -1)).toBe(0);
  });
});

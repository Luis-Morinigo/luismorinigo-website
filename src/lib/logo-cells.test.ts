import { describe, expect, it } from 'vitest';
import { createCells, logoCenter, logoLayout, placeCell, stepCell, type Cell } from './logo-cells';

const layout = { size: 100, perSide: 4, maxDrift: 40 };
const cell = (): Cell =>
  createCells(
    layout,
    () => true,
    () => 0.5,
  )[0];

describe('logoLayout', () => {
  it('uses the phone size below 900 px and scales with the hero above', () => {
    expect(logoLayout(899, 900)).toEqual({ size: 236, perSide: 32, maxDrift: 36 });
    expect(logoLayout(900, 2000).size).toBeCloseTo(378);
    expect(logoLayout(1280, 500).size).toBeCloseTo(420);
    expect(logoLayout(2400, 2000).size).toBe(560);
  });
});

describe('logoCenter', () => {
  it('takes the side the message leaves free', () => {
    expect(logoCenter(1000, 600, 0)).toEqual([755, 300]);
    expect(logoCenter(1000, 600, 1)).toEqual([225, 300]);
    expect(logoCenter(1000, 600, 2)).toEqual([755, 300]);
  });

  it('stays near the top when the messages are stacked, and above the text on a phone', () => {
    expect(logoCenter(1000, 1800, 0)[1]).toBe(330);
    expect(logoCenter(360, 900, 1)).toEqual([180, 154]);
  });
});

describe('createCells', () => {
  it('keeps only the cells inside the logo, centred on it', () => {
    const cells = createCells(layout, (x) => x < 256);
    expect(cells).toHaveLength(8);
    expect(cells.every((c) => c.homeX < 0)).toBe(true);
    expect(cells[0]).toMatchObject({ homeX: -37.5, homeY: -37.5 });
  });

  it('scatters between 12 px and the maximum', () => {
    const drift = (random: number) => {
      const [c] = createCells(
        layout,
        () => true,
        () => random,
      );
      return Math.hypot(c.driftX, c.driftY);
    };
    expect(drift(0)).toBeCloseTo(12);
    expect(drift(1)).toBeCloseTo(40);
  });
});

describe('movement', () => {
  it('places a cell formed or scattered', () => {
    const c = cell();
    placeCell(c, [200, 100], true);
    expect([c.x, c.y, c.formed]).toEqual([162.5, 62.5, 1]);
    placeCell(c, [200, 100], false);
    expect(c.x).toBeCloseTo(162.5 + c.driftX);
    expect(c.formed).toBe(0);
  });

  it('settles in its place, without passing it', () => {
    const c = cell();
    placeCell(c, [200, 100], false);
    const from = c.x;
    for (let i = 0; i < 600; i++) {
      stepCell(c, [200, 100], true, null);
      expect(c.x).toBeGreaterThanOrEqual(Math.min(from, 162.5) - 0.01);
      expect(c.x).toBeLessThanOrEqual(Math.max(from, 162.5) + 0.01);
    }
    expect(c.x).toBeCloseTo(162.5, 1);
    expect(c.formed).toBeCloseTo(1, 3);
  });

  it('moves away from a near pointer and ignores a far one', () => {
    const near = cell();
    const far = cell();
    for (const c of [near, far]) placeCell(c, [200, 100], true);
    for (let i = 0; i < 300; i++) {
      stepCell(near, [200, 100], true, [152.5, 62.5]);
      stepCell(far, [200, 100], true, [0, 0]);
    }
    expect(near.x).toBeGreaterThan(170);
    expect(far.x).toBeCloseTo(162.5);
  });
});

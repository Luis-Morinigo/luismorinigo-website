import { describe, expect, it } from 'vitest';
import { restingOffsets, stepFrom } from './carousel';

const cards = [0, 120, 240].map((start) => ({ start, width: 100 }));

describe('restingOffsets', () => {
  it('centers one item when only one fits', () => {
    expect(restingOffsets(cards, 160, 20, 360)).toEqual([90, 210, 330]);
  });
  it('centers as many whole items as fit', () => {
    expect(restingOffsets(cards, 260, 20, 360)).toEqual([100, 220, 340]);
    expect(restingOffsets(cards, 219.5, 20, 360)[1]).toBeCloseTo(120.25);
  });
  it('centers an item wider than the view', () => {
    expect(restingOffsets(cards, 80, 20, 360)).toEqual([10, 130, 250]);
  });
});

describe('stepFrom', () => {
  const rests = [0, 120, 240];
  it('goes to the nearest one in each direction', () => {
    expect(stepFrom(50, rests, 360, 1)).toBe(70);
    expect(stepFrom(50, rests, 360, -1)).toBe(-50);
  });
  it('leaves the one where it rests', () => {
    expect(stepFrom(120, rests, 360, 1)).toBe(120);
    expect(stepFrom(120, rests, 360, -1)).toBe(-120);
    expect(stepFrom(119.5, rests, 360, 1)).toBe(120.5);
  });
  it('crosses the ends of the loop', () => {
    expect(stepFrom(300, rests, 360, 1)).toBe(60);
    expect(stepFrom(0, rests, 360, -1)).toBe(-120);
  });
  it('makes a full turn with a single item and stays without items', () => {
    expect(stepFrom(0, [0], 360, 1)).toBe(360);
    expect(stepFrom(0, [], 360, 1)).toBe(0);
  });
});

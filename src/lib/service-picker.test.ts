import { describe, expect, it } from 'vitest';
import { pickerSummary, selectAllState } from './service-picker';

const texts = { empty: 'Elegí', all: 'Todas' };

describe('pickerSummary', () => {
  it('invites to choose, lists the names or says all of them', () => {
    expect(pickerSummary([], 3, texts)).toBe('Elegí');
    expect(pickerSummary(['A'], 3, texts)).toBe('A');
    expect(pickerSummary(['A', 'C'], 3, texts)).toBe('A, C');
    expect(pickerSummary(['A', 'B', 'C'], 3, texts)).toBe('Todas');
  });
});

describe('selectAllState', () => {
  it('is checked only with every option and mixed with some', () => {
    expect(selectAllState(0, 3)).toEqual({ checked: false, indeterminate: false });
    expect(selectAllState(2, 3)).toEqual({ checked: false, indeterminate: true });
    expect(selectAllState(3, 3)).toEqual({ checked: true, indeterminate: false });
    expect(selectAllState(0, 0)).toEqual({ checked: false, indeterminate: false });
  });
});

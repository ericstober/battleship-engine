import { describe, it, expect } from 'vitest';
import { coordKey, parseKey, inBounds, neighbors } from '../src/coord';
import type { Coord } from '../src/types';

const keys = (cs: Coord[]) => cs.map(coordKey).sort();

describe('coordKey / parseKey', () => {
  it('round-trips', () => {
    expect(coordKey({ row: 3, col: 7 })).toBe('3,7');
    expect(parseKey('3,7')).toEqual({ row: 3, col: 7 });
  });

  it.each(['', '3', 'a,b', '1,2,3', '1, 2'])('rejects %j', (bad) => {
    expect(() => parseKey(bad)).toThrow(RangeError);
  });
});

describe('inBounds', () => {
  it('accepts every corner, rejects just outside', () => {
    for (const c of [
      { row: 0, col: 0 },
      { row: 0, col: 9 },
      { row: 9, col: 0 },
      { row: 9, col: 9 },
    ]) {
      expect(inBounds(c, 10)).toBe(true);
    }
    for (const c of [
      { row: -1, col: 0 },
      { row: 0, col: 10 },
      { row: 10, col: 5 },
    ]) {
      expect(inBounds(c, 10)).toBe(false);
    }
  });
});

describe('neighbors', () => {
  it('corner: 2 orthogonal, 3 with diagonals', () => {
    expect(keys(neighbors({ row: 0, col: 0 }, 10))).toEqual(['0,1', '1,0']);
    expect(keys(neighbors({ row: 0, col: 0 }, 10, { diagonal: true }))).toEqual([
      '0,1',
      '1,0',
      '1,1',
    ]);
  });

  it('center: 4 orthogonal, 8 with diagonals', () => {
    expect(neighbors({ row: 5, col: 5 }, 10)).toHaveLength(4);
    expect(neighbors({ row: 5, col: 5 }, 10, { diagonal: true })).toHaveLength(8);
  });
});

import { describe, it, expect } from 'vitest';
import { cellsOf } from '../src/board';
import { coordKey } from '../src/coord';

const ship = (row: number, col: number, orientation: 'H' | 'V', length: number) => ({
  id: 't',
  name: 't',
  length,
  origin: { row, col },
  orientation,
});

describe('cellsOf', () => {
  it('horizontal ships extend right', () => {
    expect(cellsOf(ship(2, 4, 'H', 3)).map(coordKey)).toEqual(['2,4', '2,5', '2,6']);
  });

  it('vertical ships extend down', () => {
    expect(cellsOf(ship(2, 4, 'V', 3)).map(coordKey)).toEqual(['2,4', '3,4', '4,4']);
  });

  it('does not bounds-check (canPlace does)', () => {
    expect(cellsOf(ship(9, 9, 'H', 3)).map(coordKey)).toEqual(['9,9', '9,10', '9,11']);
  });
});

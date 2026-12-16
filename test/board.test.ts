import { describe, it, expect } from 'vitest';
import { cellsOf, emptyBoard, canPlace, placeShip, placementProblem } from '../src/board';
import { coordKey } from '../src/coord';
import { PlacementError } from '../src/errors';
import type { Orientation } from '../src/types';

const at = (row: number, col: number, orientation: Orientation, length: number, id = 't') => ({
  id,
  name: id,
  length,
  origin: { row, col },
  orientation,
});

const LOOSE = { allowAdjacent: true };
const STRICT = { allowAdjacent: false };

describe('cellsOf', () => {
  it('horizontal ships extend right', () => {
    expect(cellsOf(at(2, 4, 'H', 3)).map(coordKey)).toEqual(['2,4', '2,5', '2,6']);
  });

  it('vertical ships extend down', () => {
    expect(cellsOf(at(2, 4, 'V', 3)).map(coordKey)).toEqual(['2,4', '3,4', '4,4']);
  });

  it('does not bounds-check (canPlace does)', () => {
    expect(cellsOf(at(9, 9, 'H', 3)).map(coordKey)).toEqual(['9,9', '9,10', '9,11']);
  });
});

describe('emptyBoard', () => {
  it('has no ships and no shots', () => {
    const b = emptyBoard(10);
    expect(b.size).toBe(10);
    expect(b.ships).toEqual([]);
    expect(b.shots.size).toBe(0);
  });
});

describe('canPlace: bounds', () => {
  const b = emptyBoard(10);

  it.each([
    [0, 0, 'H', true],
    [0, 5, 'H', true],
    [0, 6, 'H', false],
    [5, 0, 'V', true],
    [6, 0, 'V', false],
    [-1, 0, 'H', false],
    [0, -1, 'V', false],
  ] as const)('length 5 at (%i,%i) %s → %s', (row, col, o, ok) => {
    expect(canPlace(b, at(row, col, o, 5), LOOSE)).toBe(ok);
  });
});

describe('canPlace: overlap', () => {
  const b = placeShip(emptyBoard(10), at(0, 2, 'V', 3, 'sub'), LOOSE);

  it('rejects a crossing ship in either mode', () => {
    expect(canPlace(b, at(1, 0, 'H', 5), LOOSE)).toBe(false);
    expect(canPlace(b, at(1, 0, 'H', 5), STRICT)).toBe(false);
  });
});

describe('canPlace: adjacency', () => {
  // existing ship covers (5,5) and (5,6)
  const b = placeShip(emptyBoard(10), at(5, 5, 'H', 2, 'pt'), LOOSE);

  it('side-by-side: allowed loose, rejected strict', () => {
    expect(canPlace(b, at(6, 5, 'H', 2), LOOSE)).toBe(true);
    expect(canPlace(b, at(6, 5, 'H', 2), STRICT)).toBe(false);
  });

  it('diagonal touch counts as touching', () => {
    expect(canPlace(b, at(6, 7, 'H', 2), STRICT)).toBe(false);
  });

  it('a one-cell gap is fine in strict mode', () => {
    expect(canPlace(b, at(7, 5, 'H', 2), STRICT)).toBe(true);
  });
});

describe('placeShip', () => {
  it('returns a new board and leaves the original untouched', () => {
    const before = emptyBoard(10);
    const after = placeShip(before, at(0, 0, 'H', 3), LOOSE);
    expect(after.ships).toHaveLength(1);
    expect(before.ships).toHaveLength(0);
    expect(after).not.toBe(before);
  });

  const withA = placeShip(emptyBoard(10), at(0, 0, 'H', 3, 'a'), LOOSE);

  it.each([
    ['out of bounds', emptyBoard(10), at(0, 8, 'H', 3, 'x'), LOOSE, /out of bounds/],
    ['overlap', withA, at(0, 1, 'V', 2, 'x'), LOOSE, /overlaps 'a'/],
    ['adjacent', withA, at(1, 0, 'H', 2, 'x'), STRICT, /touches 'a'/],
    ['duplicate id', withA, at(5, 5, 'H', 2, 'a'), LOOSE, /already placed/],
    ['zero length', emptyBoard(10), at(0, 0, 'H', 0, 'x'), LOOSE, /positive integer/],
  ] as const)('throws PlacementError on %s', (_, board, ship, rules, message) => {
    expect(() => placeShip(board, ship, rules)).toThrow(PlacementError);
    expect(() => placeShip(board, ship, rules)).toThrow(message);
  });

  it('canPlace never throws, placementProblem explains', () => {
    const b = emptyBoard(10);
    expect(() => canPlace(b, at(-5, -5, 'H', 3), LOOSE)).not.toThrow();
    expect(placementProblem(b, at(0, 9, 'H', 2), LOOSE)).toMatch(/out of bounds/);
    expect(placementProblem(b, at(0, 0, 'H', 2), LOOSE)).toBeNull();
  });
});

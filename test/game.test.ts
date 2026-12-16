import { describe, it, expect } from 'vitest';
import { fire, isDefeated, shipAt } from '../src/game';
import { emptyBoard, placeShip, cellsOf } from '../src/board';
import { randomFleet } from '../src/fleet';
import { DEFAULT_CONFIG } from '../src/config';
import { createRng } from '../src/rng';
import { ShotError } from '../src/errors';
import type { Board, Coord, Orientation } from '../src/types';

const at = (row: number, col: number, orientation: Orientation, length: number, id: string) => ({
  id,
  name: id,
  length,
  origin: { row, col },
  orientation,
});
const LOOSE = { allowAdjacent: true };

// destroyer 'd' at (0,0)-(0,1); cruiser 'c' at (5,5)-(7,5)
const twoShips: Board = [at(0, 0, 'H', 2, 'd'), at(5, 5, 'V', 3, 'c')].reduce(
  (b, s) => placeShip(b, s, LOOSE),
  emptyBoard(10),
);

/** Fire a sequence of shots, returning the final board and every result. */
const volley = (board: Board, targets: Coord[]) =>
  targets.reduce(
    (acc, t) => {
      const { board, result } = fire(acc.board, t);
      return { board, results: [...acc.results, result] };
    },
    { board, results: [] as ReturnType<typeof fire>['result'][] },
  );

describe('fire', () => {
  it('reports a miss and records it without touching the original board', () => {
    const { board, result } = fire(twoShips, { row: 9, col: 9 });
    expect(result).toEqual({ kind: 'miss' });
    expect(board.shots.get('9,9')).toEqual({ kind: 'miss' });
    expect(twoShips.shots.size).toBe(0);
  });

  it('reports a hit with the ship id', () => {
    expect(fire(twoShips, { row: 6, col: 5 }).result).toEqual({ kind: 'hit', shipId: 'c' });
  });

  it('reports sunk on the last cell, in either order', () => {
    const forward = volley(twoShips, [
      { row: 0, col: 0 },
      { row: 0, col: 1 },
    ]);
    const backward = volley(twoShips, [
      { row: 0, col: 1 },
      { row: 0, col: 0 },
    ]);
    for (const { results } of [forward, backward]) {
      expect(results).toEqual([
        { kind: 'hit', shipId: 'd' },
        { kind: 'sunk', shipId: 'd' },
      ]);
    }
  });

  it('records the sinking shot as sunk and earlier shots as hit', () => {
    const { board } = volley(twoShips, [
      { row: 0, col: 0 },
      { row: 0, col: 1 },
    ]);
    expect(board.shots.get('0,0')).toEqual({ kind: 'hit', shipId: 'd' });
    expect(board.shots.get('0,1')).toEqual({ kind: 'sunk', shipId: 'd' });
  });

  it.each([
    { row: -1, col: 0 },
    { row: 10, col: 0 },
    { row: 0, col: 10 },
    { row: 1.5, col: 2 },
  ])('rejects out-of-bounds shot %o', (target) => {
    expect(() => fire(twoShips, target)).toThrow(ShotError);
    expect(() => fire(twoShips, target)).toThrow(/out of bounds/);
  });

  it('rejects repeated shots, on water or on a ship', () => {
    for (const target of [
      { row: 9, col: 9 },
      { row: 0, col: 0 },
    ]) {
      const { board } = fire(twoShips, target);
      expect(() => fire(board, target)).toThrow(/already fired/i);
    }
  });
});

describe('shipAt', () => {
  it('finds the ship covering a cell, or undefined for water', () => {
    expect(shipAt(twoShips, { row: 7, col: 5 })?.id).toBe('c');
    expect(shipAt(twoShips, { row: 4, col: 5 })).toBeUndefined();
  });
});

describe('isDefeated', () => {
  it('is true only once every ship is sunk', () => {
    expect(isDefeated(twoShips)).toBe(false);
    const oneSunk = volley(twoShips, [
      { row: 0, col: 0 },
      { row: 0, col: 1 },
    ]).board;
    expect(isDefeated(oneSunk)).toBe(false);
    const allSunk = volley(oneSunk, cellsOf(at(5, 5, 'V', 3, 'c'))).board;
    expect(isDefeated(allSunk)).toBe(true);
  });
});

describe('a full game against a random fleet', () => {
  it('sinks exactly 5 ships with 17 ship hits, defeated on the final ship cell', () => {
    const rng = createRng(42);
    const fleet = randomFleet(DEFAULT_CONFIG, rng);
    const everyCell = Array.from({ length: 100 }, (_, i) => ({
      row: Math.floor(i / 10),
      col: i % 10,
    }))
      .map((c) => ({ c, k: rng.next() }))
      .sort((a, b) => a.k - b.k)
      .map(({ c }) => c);

    let board = fleet;
    let shipShots = 0;
    let sunk = 0;
    for (const target of everyCell) {
      expect(isDefeated(board)).toBe(false);
      const outcome = fire(board, target);
      board = outcome.board;
      if (outcome.result.kind !== 'miss') shipShots++;
      if (outcome.result.kind === 'sunk') sunk++;
      if (shipShots === 17) break;
    }
    expect(sunk).toBe(5);
    expect(isDefeated(board)).toBe(true);
  });
});

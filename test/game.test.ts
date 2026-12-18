import { describe, it, expect } from 'vitest';
import { fire, isDefeated, shipAt } from '../src/game';
import { cellsOf } from '../src/board';
import { randomFleet } from '../src/fleet';
import { DEFAULT_CONFIG } from '../src/config';
import { createRng } from '../src/rng';
import { ShotError } from '../src/errors';
import { at, shuffledCells, TWO_SHIPS, volley } from './helpers';

describe('fire', () => {
  it('reports a miss and records it without touching the original board', () => {
    const { board, result } = fire(TWO_SHIPS, { row: 9, col: 9 });
    expect(result).toEqual({ kind: 'miss' });
    expect(board.shots.get('9,9')).toEqual({ kind: 'miss' });
    expect(TWO_SHIPS.shots.size).toBe(0);
  });

  it('reports a hit with the ship id', () => {
    expect(fire(TWO_SHIPS, { row: 6, col: 5 }).result).toEqual({ kind: 'hit', shipId: 'c' });
  });

  it('reports sunk on the last cell, in either order', () => {
    const forward = volley(TWO_SHIPS, [
      { row: 0, col: 0 },
      { row: 0, col: 1 },
    ]);
    const backward = volley(TWO_SHIPS, [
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
    const { board } = volley(TWO_SHIPS, [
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
    expect(() => fire(TWO_SHIPS, target)).toThrow(ShotError);
    expect(() => fire(TWO_SHIPS, target)).toThrow(/out of bounds/);
  });

  it('rejects repeated shots, on water or on a ship', () => {
    for (const target of [
      { row: 9, col: 9 },
      { row: 0, col: 0 },
    ]) {
      const { board } = fire(TWO_SHIPS, target);
      expect(() => fire(board, target)).toThrow(/already fired/i);
    }
  });
});

describe('shipAt', () => {
  it('finds the ship covering a cell, or undefined for water', () => {
    expect(shipAt(TWO_SHIPS, { row: 7, col: 5 })?.id).toBe('c');
    expect(shipAt(TWO_SHIPS, { row: 4, col: 5 })).toBeUndefined();
  });
});

describe('isDefeated', () => {
  it('is true only once every ship is sunk', () => {
    expect(isDefeated(TWO_SHIPS)).toBe(false);
    const oneSunk = volley(TWO_SHIPS, [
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
    const everyCell = shuffledCells(10, rng);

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

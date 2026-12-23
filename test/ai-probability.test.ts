import { describe, it, expect } from 'vitest';
import { bestCells, densityMap, probabilityShooter } from '../src/ai/probability';
import { playSolo } from '../src/sim/playSolo';
import { emptyBoard, placeShip } from '../src/board';
import { randomFleet } from '../src/fleet';
import { toOpponentView } from '../src/view';
import { coordKey } from '../src/coord';
import { DEFAULT_CONFIG, CLASSIC_FLEET, type GameConfig } from '../src/config';
import { createRng } from '../src/rng';
import type { Coord } from '../src/types';
import { at, LOOSE, shoot, spec, TWO_SHIPS } from './helpers';

const c = (row: number, col: number): Coord => ({ row, col });
const keys = (cells: Coord[]) => cells.map(coordKey).sort();
const score = (grid: number[][], p: Coord) => grid[p.row]?.[p.col] ?? NaN;

/** A 10×10 board holding the classic fleet, laid out in rows 0–4 (positions don't matter here). */
const classic = CLASSIC_FLEET.reduce(
  (b, s, i) => placeShip(b, { ...s, origin: c(i * 2, 0), orientation: 'H' }, LOOSE),
  emptyBoard(10),
);

describe('densityMap', () => {
  it('counts placements exactly on a tiny board', () => {
    // One destroyer on 3×3: corner cells are covered by 2 placements, edges by 3, center by 4.
    const board = placeShip(emptyBoard(3), at(0, 0, 'H', 2, 'd'), LOOSE);
    expect(densityMap(toOpponentView(board))).toEqual([
      [2, 3, 2],
      [3, 4, 3],
      [2, 3, 2],
    ]);
  });

  it('peaks in the center of an empty classic board', () => {
    const grid = densityMap(toOpponentView(classic));
    const centers = [c(4, 4), c(4, 5), c(5, 4), c(5, 5)];
    const top = Math.max(...grid.flat());
    for (const p of centers) expect(score(grid, p)).toBe(top);
    expect(score(grid, c(0, 0))).toBeLessThan(top / 3);
  });

  it('is symmetric on an empty board', () => {
    const grid = densityMap(toOpponentView(classic));
    for (let r = 0; r < 10; r++) {
      for (let col = 0; col < 10; col++) {
        expect(score(grid, c(r, col))).toBe(score(grid, c(9 - r, 9 - col)));
        expect(score(grid, c(r, col))).toBe(score(grid, c(col, r)));
      }
    }
  });

  it('scores fired cells 0 and drops placements through a miss', () => {
    const board = placeShip(emptyBoard(3), at(0, 0, 'H', 2, 'd'), LOOSE);
    const grid = densityMap(toOpponentView(shoot(board, [c(1, 1)]))); // center miss
    // each edge cell loses its one placement through the center; corners keep both
    expect(grid).toEqual([
      [2, 2, 2],
      [2, 0, 2],
      [2, 2, 2],
    ]);
  });

  it('never puts weight on a sunk ship’s cells', () => {
    const view = toOpponentView(shoot(TWO_SHIPS, [c(0, 0), c(0, 1)])); // sink d
    const grid = densityMap(view);
    expect(score(grid, c(0, 0))).toBe(0);
    expect(score(grid, c(0, 1))).toBe(0);
    // with d gone only the length-3 cruiser counts: (0,2) is reachable by 1 horizontal
    // placement (0,2)-(0,4) and 1 vertical (0,2)-(2,2); the ones through d's cells are blocked
    expect(score(grid, c(0, 2))).toBe(2);
  });
});

describe('targeting falls out of the density', () => {
  it('a lone hit: every best cell is a neighbor of it', () => {
    const best = bestCells(toOpponentView(shoot(TWO_SHIPS, [c(6, 5)])));
    expect(best.length).toBeGreaterThan(0);
    for (const p of best) expect(Math.abs(p.row - 6) + Math.abs(p.col - 5)).toBe(1);
  });

  it('a hit on the top edge pushes the score sideways, where the ship has room', () => {
    // Only a cruiser, hit at (0,5). Through that hit: 3 horizontal placements, 1 vertical.
    const board = placeShip(emptyBoard(10), at(0, 4, 'H', 3, 'c'), LOOSE);
    const view = toOpponentView(shoot(board, [c(0, 5)]));
    expect(keys(bestCells(view))).toEqual(keys([c(0, 4), c(0, 6)]));
    const grid = densityMap(view);
    expect(score(grid, c(0, 4))).toBeGreaterThan(score(grid, c(1, 5)));
  });

  it('two hits in a line: the best cells are the line ends', () => {
    const view = toOpponentView(shoot(TWO_SHIPS, [c(5, 5), c(6, 5)]));
    expect(keys(bestCells(view))).toEqual(keys([c(4, 5), c(7, 5)]));
  });
});

describe('probabilityShooter', () => {
  it('opens in the center', () => {
    const shot = probabilityShooter.nextShot(toOpponentView(classic), createRng(1));
    expect(keys([shot])[0]).toMatch(/^[45],[45]$/);
  });

  it('is pure: same view and same seed give the same shot', () => {
    const view = toOpponentView(shoot(TWO_SHIPS, [c(6, 5)]));
    expect(probabilityShooter.nextShot(view, createRng(4))).toEqual(
      probabilityShooter.nextShot(view, createRng(4)),
    );
  });

  it('works on a length-1 fleet', () => {
    const config: GameConfig = { size: 3, fleet: [spec('p', 1)], allowAdjacent: true };
    const { shots } = playSolo(probabilityShooter, randomFleet(config, createRng(1)), createRng(2));
    expect(shots).toBeLessThanOrEqual(9);
  });
});

describe('playSolo + probabilityShooter (fuzz)', () => {
  const run = (config: GameConfig, seed: number) => {
    const rng = createRng(seed);
    let total = 0;
    for (let i = 0; i < 500; i++) {
      const { shots, board } = playSolo(probabilityShooter, randomFleet(config, rng), rng);
      expect(board.shots.size).toBe(shots);
      total += shots;
    }
    return total / 500;
  };

  it('finishes 500 games, averaging ~44 shots (beats parity)', () => {
    const mean = run(DEFAULT_CONFIG, 2026);
    expect(mean).toBeGreaterThan(38); // much lower would mean it's seeing ships it shouldn't
    expect(mean).toBeLessThan(48); // parity averages ~51
  }, 60_000);

  it('also finishes 500 no-touching games', () => {
    const mean = run({ ...DEFAULT_CONFIG, allowAdjacent: false }, 2027);
    expect(mean).toBeGreaterThan(38);
    expect(mean).toBeLessThan(48);
  }, 60_000);
});

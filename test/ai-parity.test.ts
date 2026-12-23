import { describe, it, expect } from 'vitest';
import { parityCells, parityShooter } from '../src/ai/parity';
import { playSolo } from '../src/sim/playSolo';
import { cellsOf } from '../src/board';
import { randomFleet } from '../src/fleet';
import { toOpponentView } from '../src/view';
import { coordKey, parseKey } from '../src/coord';
import { DEFAULT_CONFIG, type GameConfig } from '../src/config';
import { createRng } from '../src/rng';
import type { Board, Coord, Orientation } from '../src/types';
import { allCells, shoot, TWO_SHIPS } from './helpers';

const c = (row: number, col: number): Coord => ({ row, col });

/** Every distinct cell the shooter picks for this board across 200 seeds. */
const picks = (board: Board) => {
  const view = toOpponentView(board);
  const seen = new Set<string>();
  for (let seed = 0; seed < 200; seed++) {
    seen.add(coordKey(parityShooter.nextShot(view, createRng(seed))));
  }
  return [...seen].sort();
};

describe('parityCells', () => {
  it('uses every 2nd cell while a length-2 ship is afloat', () => {
    const cells = parityCells(toOpponentView(TWO_SHIPS)); // d (2) and c (3) afloat
    expect(cells).toHaveLength(50);
    expect(cells.every((p) => (p.row + p.col) % 2 === 0)).toBe(true);
  });

  it('widens to every 3rd cell once only length-3 ships remain', () => {
    const view = toOpponentView(shoot(TWO_SHIPS, [c(0, 0), c(0, 1)])); // sink d
    const expected = allCells(10).filter(
      (p) => (p.row + p.col) % 3 === 0 && !view.shots.has(coordKey(p)),
    );
    expect(parityCells(view)).toEqual(expected);
  });

  it('every possible placement of every remaining ship covers a parity cell', () => {
    const view = toOpponentView(TWO_SHIPS);
    const parity = new Set(parityCells(view).map(coordKey));
    const orientations: Orientation[] = ['H', 'V'];
    for (const spec of view.remaining) {
      for (const origin of allCells(10)) {
        for (const orientation of orientations) {
          const cells = cellsOf({ origin, orientation, length: spec.length });
          if (cells.some((p) => p.row > 9 || p.col > 9)) continue; // off the board
          expect(cells.some((p) => parity.has(coordKey(p)))).toBe(true);
        }
      }
    }
  });
});

describe('parityShooter', () => {
  it('hunts only on parity cells', () => {
    const chosen = picks(TWO_SHIPS);
    expect(chosen.length).toBeGreaterThan(20);
    for (const { row, col } of chosen.map(parseKey)) expect((row + col) % 2).toBe(0);
  });

  it('targeting overrides parity: a lone hit tries all four neighbors', () => {
    expect(picks(shoot(TWO_SHIPS, [c(6, 5)]))).toEqual(['5,5', '6,4', '6,6', '7,5']);
  });

  it('is pure: same view and same seed give the same shot', () => {
    const view = toOpponentView(TWO_SHIPS);
    expect(parityShooter.nextShot(view, createRng(3))).toEqual(
      parityShooter.nextShot(view, createRng(3)),
    );
  });
});

describe('playSolo + parityShooter (fuzz)', () => {
  const run = (config: GameConfig, seed: number) => {
    const rng = createRng(seed);
    let total = 0;
    for (let i = 0; i < 1_000; i++) {
      const { shots, board } = playSolo(parityShooter, randomFleet(config, rng), rng);
      expect(board.shots.size).toBe(shots);
      total += shots;
    }
    return total / 1_000;
  };

  it('finishes 1,000 games, averaging ~51 shots (beats hunt/target)', () => {
    const mean = run(DEFAULT_CONFIG, 2026);
    expect(mean).toBeGreaterThan(45);
    expect(mean).toBeLessThan(56); // hunt/target averages ~59
  }, 60_000);

  it('also finishes 1,000 no-touching games', () => {
    const mean = run({ ...DEFAULT_CONFIG, allowAdjacent: false }, 2027);
    expect(mean).toBeGreaterThan(45);
    expect(mean).toBeLessThan(56);
  }, 60_000);
});

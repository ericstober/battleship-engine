import { describe, it, expect } from 'vitest';
import { huntTargetShooter, targetCandidates, unresolvedHits } from '../src/ai/huntTarget';
import { playSolo } from '../src/sim/playSolo';
import { emptyBoard, placeShip } from '../src/board';
import { randomFleet } from '../src/fleet';
import { toOpponentView } from '../src/view';
import { coordKey } from '../src/coord';
import { DEFAULT_CONFIG, type GameConfig } from '../src/config';
import { createRng } from '../src/rng';
import type { Board, Coord } from '../src/types';
import { at, LOOSE, shoot, TWO_SHIPS } from './helpers';

const c = (row: number, col: number): Coord => ({ row, col });
const keys = (cells: Coord[]) => cells.map(coordKey).sort();

/** Every distinct cell the shooter picks for this board across 200 seeds. */
const picks = (board: Board) => {
  const view = toOpponentView(board);
  const seen = new Set<string>();
  for (let seed = 0; seed < 200; seed++) {
    seen.add(coordKey(huntTargetShooter.nextShot(view, createRng(seed))));
  }
  return [...seen].sort();
};

describe('unresolvedHits', () => {
  it('lists hits on ships still afloat, not misses or sunk cells', () => {
    // d at (0,0)-(0,1) sunk; one hit on c at (6,5); one miss
    const board = shoot(TWO_SHIPS, [c(0, 0), c(0, 1), c(6, 5), c(9, 9)]);
    expect(unresolvedHits(toOpponentView(board))).toEqual([c(6, 5)]);
  });
});

describe('targetCandidates', () => {
  it('is empty with no unresolved hits (hunt mode)', () => {
    expect(targetCandidates(toOpponentView(shoot(TWO_SHIPS, [c(9, 9)])))).toEqual([]);
  });

  it('a lone hit: all four neighbors', () => {
    const board = shoot(TWO_SHIPS, [c(6, 5)]);
    expect(keys(targetCandidates(toOpponentView(board)))).toEqual(
      keys([c(5, 5), c(7, 5), c(6, 4), c(6, 6)]),
    );
  });

  it('a hit in the corner: only in-bounds neighbors', () => {
    const board = shoot(TWO_SHIPS, [c(0, 0)]);
    expect(keys(targetCandidates(toOpponentView(board)))).toEqual(keys([c(0, 1), c(1, 0)]));
  });

  it('two hits in a line: only the two ends, never sideways', () => {
    const board = shoot(TWO_SHIPS, [c(5, 5), c(6, 5)]);
    expect(keys(targetCandidates(toOpponentView(board)))).toEqual(keys([c(4, 5), c(7, 5)]));
  });

  it('a line blocked at one end: only the open end', () => {
    const board = shoot(TWO_SHIPS, [c(4, 5), c(5, 5), c(6, 5)]); // (4,5) is a miss
    expect(keys(targetCandidates(toOpponentView(board)))).toEqual(keys([c(7, 5)]));
  });

  it('a false line (two side-by-side ships) blocked at both ends falls back to neighbors', () => {
    // A: (2,2)-(3,2) vertical; B: (2,3)-(3,3) vertical. Hits at (2,2),(2,3) look like a row.
    const board = [at(2, 2, 'V', 2, 'a'), at(2, 3, 'V', 2, 'b')].reduce(
      (b, s) => placeShip(b, s, LOOSE),
      emptyBoard(10),
    );
    const shot = shoot(board, [c(2, 2), c(2, 3), c(2, 1), c(2, 4)]); // both row ends miss
    expect(keys(targetCandidates(toOpponentView(shot)))).toEqual(
      keys([c(1, 2), c(3, 2), c(1, 3), c(3, 3)]),
    );
  });
});

describe('huntTargetShooter', () => {
  it('only ever picks target candidates while a hit is unresolved', () => {
    expect(picks(shoot(TWO_SHIPS, [c(5, 5), c(6, 5)]))).toEqual(keys([c(4, 5), c(7, 5)]));
  });

  it('goes back to hunting anywhere once the ship is sunk', () => {
    const afterSink = picks(shoot(TWO_SHIPS, [c(0, 0), c(0, 1)]));
    expect(afterSink.length).toBeGreaterThan(50); // spread over the board, not stuck near (0,0)
  });

  it('is pure: same view and same seed give the same shot', () => {
    const view = toOpponentView(shoot(TWO_SHIPS, [c(6, 5)]));
    expect(huntTargetShooter.nextShot(view, createRng(9))).toEqual(
      huntTargetShooter.nextShot(view, createRng(9)),
    );
  });
});

describe('playSolo + huntTargetShooter (fuzz)', () => {
  const run = (config: GameConfig, seed: number) => {
    const rng = createRng(seed);
    const counts: number[] = [];
    for (let i = 0; i < 1_000; i++) {
      const { shots, board } = playSolo(huntTargetShooter, randomFleet(config, rng), rng);
      expect(board.shots.size).toBe(shots);
      counts.push(shots);
    }
    return counts.reduce((a, b) => a + b, 0) / counts.length;
  };

  it('finishes 1,000 games with no repeats, averaging ~60 shots', () => {
    const mean = run(DEFAULT_CONFIG, 2026);
    expect(mean).toBeGreaterThan(52); // much lower would mean it's seeing ships it shouldn't
    expect(mean).toBeLessThan(66);
  }, 60_000);

  it('also finishes 1,000 no-touching games', () => {
    const mean = run({ ...DEFAULT_CONFIG, allowAdjacent: false }, 2027);
    expect(mean).toBeGreaterThan(52);
    expect(mean).toBeLessThan(66);
  }, 60_000);
});

import { describe, it, expect } from 'vitest';
import { unfiredCells, requireUnfired } from '../src/ai/shooter';
import { randomShooter } from '../src/ai/random';
import { playSolo } from '../src/sim/playSolo';
import { emptyBoard } from '../src/board';
import { randomFleet } from '../src/fleet';
import { toOpponentView } from '../src/view';
import { DEFAULT_CONFIG } from '../src/config';
import { createRng } from '../src/rng';
import { GameError } from '../src/errors';
import { allCells, shoot, TWO_SHIPS } from './helpers';

describe('unfiredCells', () => {
  it('lists every cell on a fresh board, in row-major order', () => {
    expect(unfiredCells(toOpponentView(emptyBoard(3)))).toEqual(allCells(3));
  });

  it('skips cells already fired at', () => {
    const view = toOpponentView(
      shoot(TWO_SHIPS, [
        { row: 0, col: 0 },
        { row: 9, col: 9 },
      ]),
    );
    const cells = unfiredCells(view);
    expect(cells).toHaveLength(98);
    expect(cells).not.toContainEqual({ row: 0, col: 0 });
    expect(cells).not.toContainEqual({ row: 9, col: 9 });
  });

  it('requireUnfired throws a GameError when nothing is left', () => {
    const full = toOpponentView(shoot(emptyBoard(2), allCells(2)));
    expect(() => requireUnfired(full)).toThrow(GameError);
  });
});

describe('randomShooter', () => {
  it('picks the only cell left', () => {
    const view = toOpponentView(shoot(emptyBoard(3), allCells(3).slice(0, 8)));
    expect(randomShooter.nextShot(view, createRng(1))).toEqual({ row: 2, col: 2 });
  });

  it('is pure: same view and same seed give the same shot', () => {
    const view = toOpponentView(TWO_SHIPS);
    expect(randomShooter.nextShot(view, createRng(5))).toEqual(
      randomShooter.nextShot(view, createRng(5)),
    );
  });
});

describe('playSolo + randomShooter (fuzz)', () => {
  it('finishes 1,000 games with no repeated or illegal shots, averaging ~95 shots', () => {
    const rng = createRng(2026);
    const counts: number[] = [];
    for (let i = 0; i < 1_000; i++) {
      const { shots, board } = playSolo(randomShooter, randomFleet(DEFAULT_CONFIG, rng), rng);
      expect(board.shots.size).toBe(shots); // every shot landed on a distinct cell
      counts.push(shots);
    }
    const mean = counts.reduce((a, b) => a + b, 0) / counts.length;
    expect(Math.min(...counts)).toBeGreaterThanOrEqual(17);
    expect(Math.max(...counts)).toBeLessThanOrEqual(100);
    expect(mean).toBeGreaterThan(93);
    expect(mean).toBeLessThan(98);
  }, 60_000);
});

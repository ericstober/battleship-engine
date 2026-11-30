import { describe, it, expect } from 'vitest';
import { randomFleet, legalPlacements } from '../src/fleet';
import { emptyBoard, placeShip } from '../src/board';
import { DEFAULT_CONFIG, type GameConfig } from '../src/config';
import { createRng } from '../src/rng';
import { ConfigError, PlacementError } from '../src/errors';
import type { Board } from '../src/types';

const STRICT: GameConfig = { ...DEFAULT_CONFIG, allowAdjacent: false };
const ship = (id: string, length: number) => ({ id, name: id, length });

/** Re-place every ship on an empty board — throws if any placement breaks the rules. */
const replay = (board: Board, config: GameConfig) =>
  board.ships.reduce((b, s) => placeShip(b, s, config), emptyBoard(board.size));

describe('legalPlacements', () => {
  it('counts every position for a length-2 ship on an empty 3×3 board', () => {
    // 2 per row horizontally × 3 rows + 2 per column vertically × 3 cols = 12
    expect(legalPlacements(emptyBoard(3), ship('d', 2), DEFAULT_CONFIG)).toHaveLength(12);
  });

  it('does not double-count a length-1 ship', () => {
    expect(legalPlacements(emptyBoard(3), ship('p', 1), DEFAULT_CONFIG)).toHaveLength(9);
  });
});

describe('randomFleet', () => {
  it('places the whole fleet legally', () => {
    const board = randomFleet(DEFAULT_CONFIG, createRng(1));
    expect(board.ships.map((s) => s.id).sort()).toEqual(
      DEFAULT_CONFIG.fleet.map((s) => s.id).sort(),
    );
    expect(() => replay(board, DEFAULT_CONFIG)).not.toThrow();
  });

  it('respects allowAdjacent: false', () => {
    const board = randomFleet(STRICT, createRng(2));
    expect(() => replay(board, STRICT)).not.toThrow();
  });

  it('is deterministic per seed', () => {
    expect(randomFleet(DEFAULT_CONFIG, createRng(7))).toEqual(
      randomFleet(DEFAULT_CONFIG, createRng(7)),
    );
    expect(randomFleet(DEFAULT_CONFIG, createRng(7))).not.toEqual(
      randomFleet(DEFAULT_CONFIG, createRng(8)),
    );
  });

  it('fills a board exactly when it is possible', () => {
    const tight: GameConfig = {
      size: 3,
      fleet: [ship('a', 3), ship('b', 3), ship('c', 3)],
      allowAdjacent: true,
    };
    expect(randomFleet(tight, createRng(3)).ships).toHaveLength(3);
  });

  it('throws PlacementError when no arrangement exists', () => {
    // three length-3 ships fit a 3×3 board only by touching
    const impossible: GameConfig = {
      size: 3,
      fleet: [ship('a', 3), ship('b', 3), ship('c', 3)],
      allowAdjacent: false,
    };
    expect(() => randomFleet(impossible, createRng(3), { maxAttempts: 10 })).toThrow(
      PlacementError,
    );
  });

  it('validates the config first', () => {
    expect(() => randomFleet({ ...DEFAULT_CONFIG, size: 0 }, createRng(1))).toThrow(ConfigError);
  });
});

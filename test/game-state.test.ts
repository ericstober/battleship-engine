import { describe, it, expect } from 'vitest';
import { newGame, newRandomGame, takeTurn, opponent, isDefeated } from '../src/game';
import { emptyBoard, placeShip } from '../src/board';
import { DEFAULT_CONFIG, type GameConfig } from '../src/config';
import { createRng, type Rng } from '../src/rng';
import { ConfigError, GameError, ShotError } from '../src/errors';
import type { Board, Coord, Orientation } from '../src/types';

const at = (row: number, col: number, orientation: Orientation, length: number, id: string) => ({
  id,
  name: id,
  length,
  origin: { row, col },
  orientation,
});

// Tiny game: 4×4 board, one destroyer each — wins in two hits.
const TINY: GameConfig = {
  size: 4,
  fleet: [{ id: 'd', name: 'Destroyer', length: 2 }],
  allowAdjacent: true,
};
const tinyBoard = (row: number, col: number): Board =>
  placeShip(emptyBoard(4), at(row, col, 'H', 2, 'd'), TINY);

const shuffledCells = (size: number, rng: Rng): Coord[] =>
  Array.from({ length: size * size }, (_, i) => ({ row: Math.floor(i / size), col: i % size }))
    .map((c) => ({ c, k: rng.next() }))
    .sort((a, b) => a.k - b.k)
    .map(({ c }) => c);

describe('newGame', () => {
  it('starts with player 0, no winner, empty history', () => {
    const g = newGame(TINY, [tinyBoard(0, 0), tinyBoard(3, 2)]);
    expect(g.turn).toBe(0);
    expect(g.winner).toBeNull();
    expect(g.history).toEqual([]);
  });

  it('can start with player 1', () => {
    expect(newGame(TINY, [tinyBoard(0, 0), tinyBoard(3, 2)], { firstPlayer: 1 }).turn).toBe(1);
  });

  it.each([
    ['wrong board size', [emptyBoard(5), tinyBoard(3, 2)], /5x5.*expects 4x4/],
    ['missing ship', [emptyBoard(4), tinyBoard(3, 2)], /fleet is \[\], config expects \[d\]/],
    [
      'board already shot at',
      [
        { ...tinyBoard(0, 0), shots: new Map([['1,1', { kind: 'miss' as const }]]) },
        tinyBoard(3, 2),
      ],
      /shots/i,
    ],
  ] as const)('rejects %s', (_, boards, message) => {
    expect(() => newGame(TINY, boards)).toThrow(ConfigError);
    expect(() => newGame(TINY, boards)).toThrow(message);
  });
});

describe('takeTurn', () => {
  const start = newGame(TINY, [tinyBoard(0, 0), tinyBoard(3, 2)]);

  it("fires at the opponent's board, not your own", () => {
    const { state } = takeTurn(start, { row: 3, col: 2 });
    expect(state.boards[1].shots.get('3,2')).toEqual({ kind: 'hit', shipId: 'd' });
    expect(state.boards[0].shots.size).toBe(0);
  });

  it('alternates turns after a hit and after a miss', () => {
    const afterHit = takeTurn(start, { row: 3, col: 2 }).state;
    expect(afterHit.turn).toBe(1);
    const afterMiss = takeTurn(afterHit, { row: 2, col: 2 }).state;
    expect(afterMiss.turn).toBe(0);
  });

  it('lets both players fire at the same coordinate on their own targets', () => {
    const s1 = takeTurn(start, { row: 1, col: 1 }).state;
    expect(() => takeTurn(s1, { row: 1, col: 1 })).not.toThrow();
  });

  it('rejects an illegal shot and leaves the state usable', () => {
    const s1 = takeTurn(takeTurn(start, { row: 1, col: 1 }).state, { row: 2, col: 2 }).state;
    const snapshot = structuredClone(s1);

    expect(() => takeTurn(s1, { row: 1, col: 1 })).toThrow(ShotError);
    expect(s1).toEqual(snapshot);
    expect(() => takeTurn(s1, { row: 1, col: 2 })).not.toThrow();
  });

  it('declares a winner and refuses further shots', () => {
    let s = start;
    for (const t of [
      { row: 3, col: 2 }, // p0 hit
      { row: 2, col: 2 }, // p1 miss
      { row: 3, col: 3 }, // p0 sinks → wins
    ]) {
      s = takeTurn(s, t).state;
    }
    expect(s.winner).toBe(0);
    expect(() => takeTurn(s, { row: 0, col: 0 })).toThrow(GameError);
    expect(() => takeTurn(s, { row: 0, col: 0 })).toThrow(/over/i);
  });

  it('records every shot in order', () => {
    const s = takeTurn(takeTurn(start, { row: 3, col: 2 }).state, { row: 2, col: 2 }).state;
    expect(s.history).toEqual([
      { shooter: 0, target: { row: 3, col: 2 }, result: { kind: 'hit', shipId: 'd' } },
      { shooter: 1, target: { row: 2, col: 2 }, result: { kind: 'miss' } },
    ]);
  });
});

describe('a full random game', () => {
  it('ends with exactly one consistent winner', () => {
    const rng = createRng(7);
    let state = newRandomGame(DEFAULT_CONFIG, rng);
    const queues: [Coord[], Coord[]] = [shuffledCells(10, rng), shuffledCells(10, rng)];

    while (state.winner === null) {
      const target = queues[state.turn].shift();
      if (!target) throw new Error('ran out of cells without a winner');
      state = takeTurn(state, target).state;
    }

    const winner = state.winner;
    expect(isDefeated(state.boards[opponent(winner)])).toBe(true);
    expect(isDefeated(state.boards[winner])).toBe(false);

    const shotsBy = (p: 0 | 1) => state.history.filter((h) => h.shooter === p).length;
    // player 0 shot first: if they won they took one extra shot, otherwise equal
    expect(shotsBy(0) - shotsBy(1)).toBe(winner === 0 ? 1 : 0);
  });
});

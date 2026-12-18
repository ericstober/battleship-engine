import { describe, it, expect } from 'vitest';
import { toOpponentView, viewFor } from '../src/view';
import { newGame, takeTurn } from '../src/game';
import { emptyBoard, placeShip } from '../src/board';
import { randomFleet } from '../src/fleet';
import { DEFAULT_CONFIG } from '../src/config';
import { createRng } from '../src/rng';
import { at, TWO_SHIPS, shoot, shuffledCells } from './helpers';
import type { OpponentView } from '../src/types';

/** JSON that includes Map contents (plain JSON.stringify turns a Map into {}). */
const toJson = (value: unknown) =>
  JSON.stringify(value, (_, v: unknown) => (v instanceof Map ? Object.fromEntries(v) : v));

describe('toOpponentView', () => {
  it('shows nothing but specs before any shots', () => {
    const view = toOpponentView(TWO_SHIPS);
    expect(view.size).toBe(10);
    expect(view.shots.size).toBe(0);
    expect(view.sunk).toEqual([]);
    expect(view.remaining).toEqual([
      { id: 'd', name: 'd', length: 2 },
      { id: 'c', name: 'c', length: 3 },
    ]);
  });

  it('strips positions from remaining ships', () => {
    for (const spec of toOpponentView(TWO_SHIPS).remaining) {
      expect(Object.keys(spec).sort()).toEqual(['id', 'length', 'name']);
    }
  });

  it('shows misses', () => {
    const view = toOpponentView(shoot(TWO_SHIPS, [{ row: 9, col: 9 }]));
    expect(view.shots.get('9,9')).toEqual({ kind: 'miss' });
  });

  it('hides which ship a hit belongs to', () => {
    const view = toOpponentView(shoot(TWO_SHIPS, [{ row: 5, col: 5 }]));
    expect(view.shots.get('5,5')).toEqual({ kind: 'hit' });
    expect(view.shots.get('5,5')).not.toHaveProperty('shipId');
  });

  it('reveals a sunk ship: every cell marked, outline listed, removed from remaining', () => {
    const view = toOpponentView(
      shoot(TWO_SHIPS, [
        { row: 0, col: 0 },
        { row: 0, col: 1 },
      ]),
    );
    expect(view.shots.get('0,0')).toEqual({ kind: 'sunk', shipId: 'd' }); // hit before it sank
    expect(view.shots.get('0,1')).toEqual({ kind: 'sunk', shipId: 'd' });
    expect(view.sunk).toEqual([at(0, 0, 'H', 2, 'd')]);
    expect(view.remaining.map((s) => s.id)).toEqual(['c']);
  });

  it('is a snapshot: later shots do not change an earlier view', () => {
    const view = toOpponentView(TWO_SHIPS);
    shoot(TWO_SHIPS, [{ row: 9, col: 9 }]);
    expect(view.shots.size).toBe(0);
  });
});

describe('viewFor', () => {
  it("shows a player their opponent's board", () => {
    const game = newGame(
      { size: 10, fleet: [{ id: 'd', name: 'd', length: 2 }], allowAdjacent: true },
      [
        placeShip(emptyBoard(10), at(0, 0, 'H', 2, 'd'), { allowAdjacent: true }),
        placeShip(emptyBoard(10), at(9, 0, 'H', 2, 'd'), { allowAdjacent: true }),
      ],
    );
    const { state } = takeTurn(game, { row: 9, col: 0 }); // player 0 hits player 1
    expect(viewFor(state, 0).shots.get('9,0')).toEqual({ kind: 'hit' });
    expect(viewFor(state, 1).shots.size).toBe(0);
  });
});

describe('fog of war (property)', () => {
  it('never leaks afloat ship positions or identities, across 200 mid-game boards', () => {
    const rng = createRng(2026);

    for (let game = 0; game < 200; game++) {
      const fleet = randomFleet(DEFAULT_CONFIG, rng);
      const targets = shuffledCells(10, rng).slice(0, rng.int(100));
      const board = shoot(fleet, targets);
      const view: OpponentView = toOpponentView(board);

      // 1. Nothing outside `sunk` mentions a position.
      const { sunk, ...rest } = view;
      expect(toJson(rest)).not.toMatch(/origin|orientation/);

      // 2. Every plain hit is anonymous.
      for (const mark of view.shots.values()) {
        if (mark.kind === 'hit') expect(mark).not.toHaveProperty('shipId');
      }

      // 3. sunk + remaining account for the whole fleet, with no overlap.
      const ids = [...sunk.map((s) => s.id), ...view.remaining.map((s) => s.id)].sort();
      expect(ids).toEqual(DEFAULT_CONFIG.fleet.map((s) => s.id).sort());
    }
  });
});

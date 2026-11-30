import { describe, it, expect } from 'vitest';
import { randomFleet } from '../src/fleet';
import { DEFAULT_CONFIG, type GameConfig } from '../src/config';
import { createRng } from '../src/rng';
import type { Board } from '../src/types';

/**
 * Independent oracle. Deliberately does NOT use cellsOf, canPlace, or coord helpers,
 * so a bug in the engine can't hide by agreeing with itself.
 * Returns a list of problems; empty means the board is legal.
 */
function audit(board: Board, config: GameConfig): string[] {
  const problems: string[] = [];
  const owner = Array.from({ length: board.size }, () =>
    Array<string | undefined>(board.size).fill(undefined),
  );

  for (const s of board.ships) {
    for (let i = 0; i < s.length; i++) {
      const r = s.origin.row + (s.orientation === 'V' ? i : 0);
      const c = s.origin.col + (s.orientation === 'H' ? i : 0);
      const row = owner[r];
      if (row === undefined || c < 0 || c >= board.size) {
        problems.push(`${s.id} off board at ${r},${c}`);
        continue;
      }
      if (row[c] !== undefined) problems.push(`${s.id} overlaps ${row[c]} at ${r},${c}`);
      row[c] = s.id;
    }
  }

  const expectedIds = config.fleet.map((s) => s.id).sort();
  const actualIds = board.ships.map((s) => s.id).sort();
  if (actualIds.join() !== expectedIds.join()) problems.push(`fleet ids ${actualIds.join()}`);

  const occupied = owner.flat().filter((id) => id !== undefined).length;
  const expected = config.fleet.reduce((sum, s) => sum + s.length, 0);
  if (occupied !== expected) problems.push(`${occupied} occupied cells, expected ${expected}`);

  if (!config.allowAdjacent) {
    owner.forEach((row, r) =>
      row.forEach((id, c) => {
        if (id === undefined) return;
        for (let dr = -1; dr <= 1; dr++) {
          for (let dc = -1; dc <= 1; dc++) {
            const near = owner[r + dr]?.[c + dc];
            if (near !== undefined && near !== id)
              problems.push(`${id} touches ${near} at ${r},${c}`);
          }
        }
      }),
    );
  }
  return problems;
}

function checkMany(config: GameConfig, count: number, seed: number) {
  const rng = createRng(seed);
  const hits = Array.from({ length: config.size }, () => Array<number>(config.size).fill(0));

  for (let i = 0; i < count; i++) {
    const board = randomFleet(config, rng);
    const problems = audit(board, config);
    if (problems.length > 0) expect.fail(`fleet #${i}: ${problems.join('; ')}`);

    for (const s of board.ships) {
      for (let k = 0; k < s.length; k++) {
        const r = s.origin.row + (s.orientation === 'V' ? k : 0);
        const c = s.origin.col + (s.orientation === 'H' ? k : 0);
        const row = hits[r];
        if (row) row[c] = (row[c] ?? 0) + 1;
      }
    }
  }
  return hits;
}

describe('randomFleet (property)', () => {
  it('10,000 default fleets are all legal and cover every cell', () => {
    const hits = checkMany(DEFAULT_CONFIG, 10_000, 2026);
    const neverUsed = hits.flatMap((row, r) =>
      row.flatMap((n, c) => (n === 0 ? [`${r},${c}`] : [])),
    );
    expect(neverUsed).toEqual([]);
  }, 60_000);

  it('1,000 no-touching fleets are all legal', () => {
    checkMany({ ...DEFAULT_CONFIG, allowAdjacent: false }, 1_000, 2027);
  }, 60_000);
});

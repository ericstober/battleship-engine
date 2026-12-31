import type { Coord, OpponentView, Orientation } from '../types';
import type { Shooter } from './shooter';
import { requireUnfired } from './shooter';
import { parseKey } from '../coord';

/** How much more a placement counts for each unresolved hit it passes through. */
export const HIT_WEIGHT = 50;

const BOTH: readonly Orientation[] = ['H', 'V'];
const ONE: readonly Orientation[] = ['H'];
const OPEN = 0;
const HIT = 1;
const BLOCKED = 2;

/**
 * For every unfired cell, a score: how many ways the remaining ships could still cover it.
 * A placement is possible if it stays on the board and covers no miss and no sunk cell.
 * Placements through unresolved hits are weighted ×HIT_WEIGHT per hit, so targeting falls
 * out of the same math as hunting. Returned as a size×size grid; fired cells score 0.
 */
export function densityMap(view: OpponentView): number[][] {
  const { size } = view;
  const grid = Array.from({ length: size }, () => Array<number>(size).fill(0));

  // Read the view once into a flat array, so the hot loop does no string building:
  // 0 = unfired, 1 = unresolved hit, 2 = blocked (miss or sunk).
  const cell = new Uint8Array(size * size);
  for (const [key, mark] of view.shots) {
    const { row, col } = parseKey(key);
    cell[row * size + col] = mark.kind === 'hit' ? HIT : BLOCKED;
  }

  for (const ship of view.remaining) {
    const orientations = ship.length === 1 ? ONE : BOTH;
    for (const orientation of orientations) {
      const dr = orientation === 'V' ? 1 : 0;
      const dc = orientation === 'H' ? 1 : 0;
      const step = dr * size + dc; // index distance between consecutive cells of the ship
      const maxRow = size - 1 - dr * (ship.length - 1);
      const maxCol = size - 1 - dc * (ship.length - 1);

      for (let row = 0; row <= maxRow; row++) {
        for (let col = 0; col <= maxCol; col++) {
          const first = row * size + col;
          let hits = 0;
          let blocked = false;
          for (let i = 0; i < ship.length && !blocked; i++) {
            const state = cell[first + i * step];
            if (state === HIT) hits++;
            else if (state === BLOCKED) blocked = true;
          }
          if (blocked) continue;

          const weight = HIT_WEIGHT ** hits;
          for (let i = 0; i < ship.length; i++) {
            const index = first + i * step;
            if (cell[index] !== OPEN) continue; // only unfired cells get a score
            const line = grid[row + dr * i];
            const c = col + dc * i;
            if (line) line[c] = (line[c] ?? 0) + weight;
          }
        }
      }
    }
  }
  return grid;
}

/** The unfired cells with the highest density score (ties included). */
export function bestCells(view: OpponentView): Coord[] {
  const grid = densityMap(view);
  let best = 0;
  let cells: Coord[] = [];
  grid.forEach((line, row) =>
    line.forEach((score, col) => {
      if (score > best) {
        best = score;
        cells = [{ row, col }];
      } else if (score === best && score > 0) {
        cells.push({ row, col });
      }
    }),
  );
  return cells;
}

/** Fires at the most likely cell; random among ties. Hunting and targeting are the same rule. */
export const probabilityShooter: Shooter = {
  name: 'probability',
  nextShot: (view, rng) => {
    const cells = bestCells(view);
    return rng.pick(cells.length > 0 ? cells : requireUnfired(view));
  },
};

import type { Coord, OpponentView, Orientation } from '../types';
import type { Shooter } from './shooter';
import { requireUnfired } from './shooter';
import { coordKey } from '../coord';

/** How much more a placement counts for each unresolved hit it passes through. */
export const HIT_WEIGHT = 50;

const BOTH: readonly Orientation[] = ['H', 'V'];
const ONE: readonly Orientation[] = ['H'];

/**
 * For every unfired cell, a score: how many ways the remaining ships could still cover it.
 * A placement is possible if it stays on the board and covers no miss and no sunk cell.
 * Placements through unresolved hits are weighted ×HIT_WEIGHT per hit, so targeting falls
 * out of the same math as hunting. Returned as a size×size grid; fired cells score 0.
 */
export function densityMap(view: OpponentView): number[][] {
  const { size, shots } = view;
  const grid = Array.from({ length: size }, () => Array<number>(size).fill(0));

  for (const ship of view.remaining) {
    const orientations = ship.length === 1 ? ONE : BOTH;
    for (const orientation of orientations) {
      const dr = orientation === 'V' ? 1 : 0;
      const dc = orientation === 'H' ? 1 : 0;
      const maxRow = size - 1 - dr * (ship.length - 1);
      const maxCol = size - 1 - dc * (ship.length - 1);

      for (let row = 0; row <= maxRow; row++) {
        for (let col = 0; col <= maxCol; col++) {
          let hits = 0;
          let blocked = false;
          for (let i = 0; i < ship.length && !blocked; i++) {
            const mark = shots.get(coordKey({ row: row + dr * i, col: col + dc * i }));
            if (mark === undefined) continue;
            if (mark.kind === 'hit') hits++;
            else blocked = true; // miss, or a ship already sunk there
          }
          if (blocked) continue;

          const weight = HIT_WEIGHT ** hits;
          for (let i = 0; i < ship.length; i++) {
            const r = row + dr * i;
            const c = col + dc * i;
            const line = grid[r];
            if (line && !shots.has(coordKey({ row: r, col: c }))) {
              line[c] = (line[c] ?? 0) + weight;
            }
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

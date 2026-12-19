import type { Coord, OpponentView } from '../types';
import type { Rng } from '../rng';
import { coordKey } from '../coord';
import { GameError } from '../errors';

/**
 * A computer player. Gets only what a human would see, plus an RNG for tie-breaking.
 * Contract: return an in-bounds cell that hasn't been fired at. Keep no state between calls.
 */
export interface Shooter {
  readonly name: string;
  nextShot(view: OpponentView, rng: Rng): Coord;
}

/** Every cell not yet fired at, in row-major order (stable order keeps seeded runs reproducible) */
export function unfiredCells(view: OpponentView): Coord[] {
  const cells: Coord[] = [];
  for (let row = 0; row < view.size; row++) {
    for (let col = 0; col < view.size; col++) {
      if (!view.shots.has(coordKey({ row, col }))) cells.push({ row, col });
    }
  }
  return cells;
}

/** Like unfiredCells, but throws a clear error instead of letting rng.pick fail on an empty list. */
export function requireUnfired(view: OpponentView): Coord[] {
  const cells = unfiredCells(view);
  if (cells.length === 0) {
    throw new GameError('No unfired cells left: the game should already be over');
  }
  return cells;
}

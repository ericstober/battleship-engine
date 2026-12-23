import type { Coord, OpponentView } from '../types';
import type { Shooter } from './shooter';
import { requireUnfired, unfiredCells } from './shooter';
import { targetCandidates } from './huntTarget';

/**
 * Unfired cells on the diagonal stripes (row + col) % k === 0, where k is the shortest ship
 * still afloat. Any k cells in a row or column cover every remainder mod k, so every ship
 * that's still hiding must cover at least one of these cells.
 */
export function parityCells(view: OpponentView): Coord[] {
  if (view.remaining.length === 0) return [];
  const step = Math.min(...view.remaining.map((s) => s.length));
  return unfiredCells(view).filter((c) => (c.row + c.col) % step === 0);
}

/**
 * Hunt/target, but hunting only on parity cells. The stripes widen as small ships sink:
 * every 2nd cell while the destroyer is afloat, every 3rd once only length 3+ ships remain.
 */
export const parityShooter: Shooter = {
  name: 'parity',
  nextShot: (view, rng) => {
    const targets = targetCandidates(view);
    if (targets.length > 0) return rng.pick(targets);
    const hunt = parityCells(view);
    return rng.pick(hunt.length > 0 ? hunt : requireUnfired(view));
  },
};

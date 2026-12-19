import type { Board } from '../types';
import type { Rng } from '../rng';
import type { Shooter } from '../ai/shooter';
import { fire, isDefeated } from '../game';
import { toOpponentView } from '../view';

export type SoloResult = { readonly shots: number; readonly board: Board };

/**
 * One shooter vs one fleet until it's sunk. The shooter only ever sees the fog-of-war view.
 * Can't loop forever: every iteration either fires at a new cell or throws (fire rejects repeats).
 */
export function playSolo(shooter: Shooter, fleet: Board, rng: Rng): SoloResult {
  let board = fleet;
  let shots = 0;
  while (!isDefeated(board)) {
    const target = shooter.nextShot(toOpponentView(board), rng);
    board = fire(board, target).board;
    shots++;
  }
  return { shots, board };
}

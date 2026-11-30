import type { Board, Orientation, PlacedShip, ShipSpec } from './types';
import type { GameConfig } from './config';
import type { Rng } from './rng';
import { validateConfig } from './config';
import { emptyBoard, placeShip, placementChecker, type PlacementRules } from './board';
import { PlacementError } from './errors';

const BOTH: readonly Orientation[] = ['H', 'V'];
const ONE: readonly Orientation[] = ['H'];

/** Every legal placement of `spec` on `board`. */
export function legalPlacements(board: Board, spec: ShipSpec, rules: PlacementRules): PlacedShip[] {
  const check = placementChecker(board, rules);
  const orientations = spec.length === 1 ? ONE : BOTH;
  const options: PlacedShip[] = [];

  for (const orientation of orientations) {
    // Only origins where the ship stays on the board.
    const maxRow = orientation === 'V' ? board.size - spec.length : board.size - 1;
    const maxCol = orientation === 'H' ? board.size - spec.length : board.size - 1;

    for (let row = 0; row <= maxRow; row++) {
      for (let col = 0; col <= maxCol; col++) {
        const candidate = { ...spec, origin: { row, col }, orientation };
        if (check(candidate) === null) options.push(candidate);
      }
    }
  }
  return options;
}

/** One attempt at placing the fleet; null if an earlier choice boxed us in. */
function tryPlaceFleet(config: GameConfig, rng: Rng): Board | null {
  const longestFirst = [...config.fleet].sort((a, b) => b.length - a.length);
  let board = emptyBoard(config.size);

  for (const spec of longestFirst) {
    const options = legalPlacements(board, spec, config);
    if (options.length === 0) return null;
    board = placeShip(board, rng.pick(options), config);
  }
  return board;
}

export function randomFleet(config: GameConfig, rng: Rng, { maxAttempts = 100 } = {}): Board {
  validateConfig(config);

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const board = tryPlaceFleet(config, rng);
    if (board) return board;
  }
  throw new PlacementError(
    `Could not place the fleet on a ${config.size}x${config.size} board after ${maxAttempts} attempts`,
  );
}

import type { Board, Coord, PlacedShip } from './types';
import { coordKey, inBounds, neighbors } from './coord';
import { PlacementError } from './errors';

type ShipShape = Pick<PlacedShip, 'origin' | 'orientation' | 'length'>;
export type PlacementRules = { readonly allowAdjacent: boolean };

export function cellsOf({ origin, orientation, length }: ShipShape): Coord[] {
  return Array.from({ length }, (_, i) =>
    orientation === 'H'
      ? { row: origin.row, col: origin.col + i }
      : { row: origin.row + i, col: origin.col },
  );
}

export const emptyBoard = (size: number): Board => ({ size, ships: [], shots: new Map() });

/** Map of "row,col" → id of the ship covering that cell. */
function occupancy(board: Board): Map<string, string> {
  const occupied = new Map<string, string>();
  for (const ship of board.ships) {
    for (const c of cellsOf(ship)) occupied.set(coordKey(c), ship.id);
  }
  return occupied;
}

/** Builds occupancy once; returns a fast checker for many candidate placements on the same board. */
export function placementChecker(board: Board, { allowAdjacent }: PlacementRules) {
  const occupied = occupancy(board);

  return (shape: ShipShape): string | null => {
    if (!Number.isInteger(shape.length) || shape.length <= 0) {
      return `length must be a positive integer, got ${shape.length}`;
    }
    const cells = cellsOf(shape);

    for (const c of cells) {
      if (!inBounds(c, board.size)) return `cell ${coordKey(c)} is out of bounds`;
      const other = occupied.get(coordKey(c));
      if (other !== undefined) return `overlaps '${other}' at ${coordKey(c)}`;
    }

    if (!allowAdjacent) {
      for (const c of cells) {
        for (const n of neighbors(c, board.size, { diagonal: true })) {
          const other = occupied.get(coordKey(n));
          if (other !== undefined) return `touches '${other}' at ${coordKey(n)}`;
        }
      }
    }
    return null;
  };
}

/** null if legal; otherwise a human-readable reason. */
export const placementProblem = (board: Board, shape: ShipShape, rules: PlacementRules) =>
  placementChecker(board, rules)(shape);

export const canPlace = (board: Board, shape: ShipShape, rules: PlacementRules): boolean =>
  placementProblem(board, shape, rules) === null;

export function placeShip(board: Board, ship: PlacedShip, rules: PlacementRules): Board {
  if (board.ships.some((s) => s.id === ship.id)) {
    throw new PlacementError(`Ship '${ship.id}' is already placed`);
  }
  const problem = placementProblem(board, ship, rules);
  if (problem !== null) throw new PlacementError(`Cannot place '${ship.id}': ${problem}`);
  return { ...board, ships: [...board.ships, ship] };
}

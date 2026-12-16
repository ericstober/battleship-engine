import type { Board, Coord, PlacedShip, ShotResult } from './types';
import { cellsOf } from './board';
import { coordKey, inBounds } from './coord';
import { ShotError } from './errors';

export type FireOutcome = { readonly board: Board; readonly result: ShotResult };

// The ship covering 'c', or undefined for open water.
export function shipAt(board: Board, c: Coord): PlacedShip | undefined {
  return board.ships.find((ship) =>
    cellsOf(ship).some((cell) => cell.row === c.row && cell.col === c.col),
  );
}

// What a shot at 'target' would announce, given the shots already on the board.
function resolveShot(board: Board, target: Coord, key: string): ShotResult {
  const ship = shipAt(board, target);
  if (!ship) return { kind: 'miss' };

  const restAlreadyHit = cellsOf(ship).every((c) => {
    const k = coordKey(c);
    return k === key || board.shots.has(k);
  });
  return restAlreadyHit ? { kind: 'sunk', shipId: ship.id } : { kind: 'hit', shipId: ship.id };
}

// Fire at 'target'. Returns a new board and the result; throws ShotError on an illegal shot.
export function fire(board: Board, target: Coord): FireOutcome {
  const key = coordKey(target);

  if (
    !Number.isInteger(target.row) ||
    !Number.isInteger(target.col) ||
    !inBounds(target, board.size)
  ) {
    throw new ShotError(`Shot at ${key} is out of bounds`);
  }
  if (board.shots.has(key)) {
    throw new ShotError(`Already fired at ${key}`);
  }

  const result = resolveShot(board, target, key);
  const shots = new Map(board.shots).set(key, result);
  return { board: { ...board, shots }, result };
}

// True when every cell of every ship has been fired on.
export function isDefeated(board: Board): boolean {
  return board.ships.every((ship) => cellsOf(ship).every((c) => board.shots.has(coordKey(c))));
}

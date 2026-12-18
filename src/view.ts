import type { Board, OpponentView, ShipSpec, ViewMark } from './types';
import { cellsOf } from './board';
import { coordKey } from './coord';
import { opponent, type GameState, type PlayerIndex } from './game';

/** What a player is allowed to see of `board` (their opponent's fleet). */
export function toOpponentView(board: Board): OpponentView {
  const isSunk = (ship: Board['ships'][number]) =>
    cellsOf(ship).every((c) => board.shots.has(coordKey(c)));

  const sunk = board.ships.filter(isSunk);
  const afloat = board.ships.filter((s) => !isSunk(s));

  // Every cell of a sunk ship → its id, so earlier hits get upgraded to 'sunk'.
  const sunkCellOwner = new Map<string, string>();
  for (const ship of sunk) {
    for (const c of cellsOf(ship)) sunkCellOwner.set(coordKey(c), ship.id);
  }

  const shots = new Map<string, ViewMark>();
  for (const [key, result] of board.shots) {
    if (result.kind === 'miss') {
      shots.set(key, { kind: 'miss' });
      continue;
    }
    const owner = sunkCellOwner.get(key);
    shots.set(key, owner === undefined ? { kind: 'hit' } : { kind: 'sunk', shipId: owner });
  }

  // Rebuild specs field by field: spreading a PlacedShip would carry its position along.
  const remaining: ShipSpec[] = afloat.map(({ id, name, length }) => ({ id, name, length }));

  return { size: board.size, shots, remaining, sunk };
}

/** What `player` sees of their opponent's board. */
export const viewFor = (state: GameState, player: PlayerIndex): OpponentView =>
  toOpponentView(state.boards[opponent(player)]);

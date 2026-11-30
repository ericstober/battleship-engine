import type { Coord, PlacedShip } from './types';

type ShipShape = Pick<PlacedShip, 'origin' | 'orientation' | 'length'>;

export function cellsOf({ origin, orientation, length }: ShipShape): Coord[] {
  return Array.from({ length }, (_, i) =>
    orientation === 'H'
      ? { row: origin.row, col: origin.col + i }
      : { row: origin.row + i, col: origin.col },
  );
}

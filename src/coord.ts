import type { Coord } from './types';

export const coordKey = ({ row, col }: Coord): string => `${row},${col}`;

export function parseKey(key: string): Coord {
  const match = /^(-?\d+),(-?\d+)$/.exec(key);
  if (!match) throw new RangeError(`Malformed coord key '${key}'`);
  return { row: Number(match[1]), col: Number(match[2]) };
}

export const inBounds = ({ row, col }: Coord, size: number): boolean =>
  row >= 0 && row < size && col >= 0 && col < size;

const ORTHOGONAL = [
  [-1, 0],
  [1, 0],
  [0, -1],
  [0, 1],
] as const;
const DIAGONAL = [
  [-1, -1],
  [-1, 1],
  [1, -1],
  [1, 1],
] as const;

export function neighbors(c: Coord, size: number, { diagonal = false } = {}): Coord[] {
  const deltas = diagonal ? [...ORTHOGONAL, ...DIAGONAL] : ORTHOGONAL;
  return deltas
    .map(([dr, dc]) => ({ row: c.row + dr, col: c.col + dc }))
    .filter((n) => inBounds(n, size));
}

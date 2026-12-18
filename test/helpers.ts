import { emptyBoard, placeShip } from '../src/board';
import { fire } from '../src/game';
import type { Rng } from '../src/rng';
import type { Board, Coord, Orientation, ShotResult } from '../src/types';

export const LOOSE = { allowAdjacent: true } as const;
export const STRICT = { allowAdjacent: false } as const;

/** A ship spec whose name is its id — readable in failure output. */
export const spec = (id: string, length: number) => ({ id, name: id, length });

/** A placed ship. `id` defaults to 't' for tests that don't care. */
export const at = (
  row: number,
  col: number,
  orientation: Orientation,
  length: number,
  id = 't',
) => ({
  ...spec(id, length),
  origin: { row, col },
  orientation,
});

/** Destroyer 'd' at (0,0)-(0,1); cruiser 'c' at (5,5)-(7,5). Safe to share: boards are immutable. */
export const TWO_SHIPS: Board = [at(0, 0, 'H', 2, 'd'), at(5, 5, 'V', 3, 'c')].reduce(
  (b, s) => placeShip(b, s, LOOSE),
  emptyBoard(10),
);

/** Every cell of a size×size board, row by row. */
export const allCells = (size: number): Coord[] =>
  Array.from({ length: size * size }, (_, i) => ({ row: Math.floor(i / size), col: i % size }));

/** Every cell in a seeded random order. */
export const shuffledCells = (size: number, rng: Rng): Coord[] =>
  allCells(size)
    .map((c) => ({ c, k: rng.next() }))
    .sort((a, b) => a.k - b.k)
    .map(({ c }) => c);

/** Fire a sequence of shots; returns the final board. */
export const shoot = (board: Board, targets: Coord[]): Board =>
  targets.reduce((b, t) => fire(b, t).board, board);

/** Fire a sequence of shots; returns the final board and every result in order. */
export const volley = (board: Board, targets: Coord[]) =>
  targets.reduce<{ board: Board; results: ShotResult[] }>(
    (acc, t) => {
      const { board: next, result } = fire(acc.board, t);
      return { board: next, results: [...acc.results, result] };
    },
    { board, results: [] },
  );

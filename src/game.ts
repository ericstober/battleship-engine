import { validateConfig } from './config';
import { randomFleet } from './fleet';
import { ConfigError, GameError, ShotError } from './errors';
import { cellsOf } from './board';
import { coordKey, inBounds } from './coord';
import type { GameConfig } from './config';
import type { Rng } from './rng';
import type { Board, Coord, PlacedShip, ShotResult } from './types';

export type PlayerIndex = 0 | 1;
export const opponent = (p: PlayerIndex): PlayerIndex => (p === 0 ? 1 : 0);

export type ShotRecord = {
  readonly shooter: PlayerIndex;
  readonly target: Coord;
  readonly result: ShotResult;
};

export type GameState = {
  readonly config: GameConfig;
  /** boards[i] is player i's own fleet; player i fired at boards[opponent(i)]. */
  readonly boards: readonly [Board, Board];
  /** Who fires next. */
  readonly turn: PlayerIndex;
  readonly winner: PlayerIndex | null;
  readonly history: readonly ShotRecord[];
};

export type TurnOutcome = {
  readonly state: GameState;
  readonly result: ShotResult;
};

export type FireOutcome = {
  readonly board: Board;
  readonly result: ShotResult;
};

function checkBoard(config: GameConfig, board: Board, player: PlayerIndex): void {
  const label = `Player ${player}`;
  if (board.size !== config.size) {
    throw new ConfigError(
      `${label}'s board is ${board.size}x${board.size}, config expects ${config.size}x${config.size}`,
    );
  }
  const expected = config.fleet
    .map((s) => s.id)
    .sort()
    .join(', ');
  const actual = board.ships
    .map((s) => s.id)
    .sort()
    .join(', ');
  if (actual !== expected) {
    throw new ConfigError(`${label}'s fleet is [${actual}], config expects [${expected}]`);
  }
  if (board.shots.size > 0) {
    throw new ConfigError(`${label}'s board already has shots on it`);
  }
}

export function newGame(
  config: GameConfig,
  boards: readonly [Board, Board],
  { firstPlayer = 0 }: { firstPlayer?: PlayerIndex } = {},
): GameState {
  validateConfig(config);
  checkBoard(config, boards[0], 0);
  checkBoard(config, boards[1], 1);
  return {
    config,
    boards,
    turn: firstPlayer,
    winner: null,
    history: [],
  };
}

/** Convenience for simulations: both fleets placed randomly from one RNG. */
export function newRandomGame(
  config: GameConfig,
  rng: Rng,
  options?: { firstPlayer?: PlayerIndex },
): GameState {
  return newGame(config, [randomFleet(config, rng), randomFleet(config, rng)], options);
}

const withBoard = (
  boards: readonly [Board, Board],
  i: PlayerIndex,
  board: Board,
): readonly [Board, Board] => (i === 0 ? [board, boards[1]] : [boards[0], board]);

/** The current player fires at `target`. Throws GameError if the game is over, ShotError if the shot is illegal. */
export function takeTurn(state: GameState, target: Coord): TurnOutcome {
  if (state.winner !== null) {
    throw new GameError(`Game is over: player ${state.winner} won`);
  }

  const shooter = state.turn;
  const defender = opponent(shooter);
  const { board, result } = fire(state.boards[defender], target);
  const winner = isDefeated(board) ? shooter : null;

  return {
    state: {
      ...state,
      boards: withBoard(state.boards, defender, board),
      turn: winner === null ? defender : shooter,
      winner,
      history: [...state.history, { shooter, target, result }],
    },
    result,
  };
}

/** The ship covering 'c', or undefined for open water. */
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

/** Fire at 'target'. Returns a new board and the result; throws ShotError on an illegal shot. */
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

/** True when every cell of every ship has been fired on. */
export function isDefeated(board: Board): boolean {
  return board.ships.every((ship) => cellsOf(ship).every((c) => board.shots.has(coordKey(c))));
}

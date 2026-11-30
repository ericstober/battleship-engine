import type { ShipSpec } from './types';
import { ConfigError } from './errors';

export type GameConfig = {
  readonly size: number;
  readonly fleet: readonly ShipSpec[];
  readonly allowAdjacent: boolean;
};

export const CLASSIC_FLEET: readonly ShipSpec[] = [
  { id: 'carrier', name: 'Carrier', length: 5 },
  { id: 'battleship', name: 'Battleship', length: 4 },
  { id: 'cruiser', name: 'Cruiser', length: 3 },
  { id: 'submarine', name: 'Submarine', length: 3 },
  { id: 'destroyer', name: 'Destroyer', length: 2 },
];

export const DEFAULT_CONFIG: GameConfig = {
  size: 10,
  fleet: CLASSIC_FLEET,
  allowAdjacent: true,
};

/** Throws ConfigError if the config can't describe a playable game. */
export function validateConfig(config: GameConfig): void {
  const { size, fleet } = config;

  if (!Number.isInteger(size) || size <= 0) {
    throw new ConfigError(`Board size must be a positive integer, got ${size}`);
  }

  if (fleet.length === 0) {
    throw new ConfigError('Fleet must contain at least one ship');
  }

  const seenIds = new Set<string>();
  let totalCells = 0;

  for (const ship of fleet) {
    if (!Number.isInteger(ship.length) || ship.length <= 0) {
      throw new ConfigError(
        `Ship '${ship.id}' length must be a positive integer, got ${ship.length}`,
      );
    }

    if (ship.length > size) {
      throw new ConfigError(
        `Ship '${ship.id}' has length ${ship.length} but board size is ${size}`,
      );
    }

    if (seenIds.has(ship.id)) {
      throw new ConfigError(`Duplicate ship id '${ship.id}'`);
    }

    seenIds.add(ship.id);
    totalCells += ship.length;
  }

  if (totalCells > size * size) {
    throw new ConfigError(
      `Fleet needs ${totalCells} cells but a ${size}x${size} board only has ${size}x${size}`,
    );
  }
}

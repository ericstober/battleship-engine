import type { Shooter } from '../ai/shooter';
import type { GameConfig } from '../config';
import { DEFAULT_CONFIG } from '../config';
import { randomFleet } from '../fleet';
import { createRng } from '../rng';
import { playSolo } from './playSolo';
import { summarize, type Stats } from './stats';

export type SimulateOptions = {
  readonly games: number;
  readonly seed: number;
  readonly config?: GameConfig;
};

export type SimulationResult = {
  readonly shooter: string;
  readonly shots: readonly number[];
  readonly stats: Stats;
  readonly msPerGame: number;
};

/**
 * Game i's fleet comes from its own RNG seeded by (seed, i), separate from the shooter's RNG.
 * So every shooter run with the same seed faces the exact same fleets, game by game:
 * a fair, paired comparison, and adding a shooter never changes another one's numbers.
 */
export const fleetSeed = (seed: number, game: number) => (seed * 1_000_003 + game) >>> 0;

export function simulate(shooter: Shooter, options: SimulateOptions): SimulationResult {
  const { games, seed, config = DEFAULT_CONFIG } = options;
  if (!Number.isInteger(games) || games <= 0) {
    throw new RangeError(`games must be a positive integer, got ${games}`);
  }

  const shooterRng = createRng(seed ^ 0x5bd1e995);
  const shots: number[] = [];
  const start = performance.now();

  for (let i = 0; i < games; i++) {
    const fleet = randomFleet(config, createRng(fleetSeed(seed, i)));
    shots.push(playSolo(shooter, fleet, shooterRng).shots);
  }

  return {
    shooter: shooter.name,
    shots,
    stats: summarize(shots),
    msPerGame: (performance.now() - start) / games,
  };
}

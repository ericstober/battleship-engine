export const VERSION = '0.0.0';
export * from './types';
export * from './errors';
export { DEFAULT_CONFIG, CLASSIC_FLEET, validateConfig, type GameConfig } from './config';
export { createRng, type Rng } from './rng';
export { coordKey, parseKey, inBounds, neighbors } from './coord';
export {
  emptyBoard,
  cellsOf,
  canPlace,
  placeShip,
  placementProblem,
  type PlacementRules,
} from './board';
export { randomFleet, legalPlacements } from './fleet';
export { fire, isDefeated, shipAt, type FireOutcome } from './game';

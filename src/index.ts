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
export {
  fire,
  isDefeated,
  shipAt,
  newGame,
  newRandomGame,
  takeTurn,
  opponent,
  type FireOutcome,
  type GameState,
  type PlayerIndex,
  type ShotRecord,
  type TurnOutcome,
} from './game';
export { toOpponentView, viewFor } from './view';
export { unfiredCells, requireUnfired, type Shooter } from './ai/shooter';
export { randomShooter } from './ai/random';
export { playSolo, type SoloResult } from './sim/playSolo';
export { huntTargetShooter, targetCandidates, unresolvedHits } from './ai/huntTarget';
export { parityShooter, parityCells } from './ai/parity';
export { probabilityShooter, densityMap, bestCells, HIT_WEIGHT } from './ai/probability';
export { simulate, fleetSeed, type SimulateOptions, type SimulationResult } from './sim/simulate';
export { summarize, BUCKET, type Stats } from './sim/stats';

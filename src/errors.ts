export class BattleshipError extends Error {
  override name = 'BattleshipError';
}

export class ConfigError extends BattleshipError {
  override name = 'ConfigError';
}

export class PlacementError extends BattleshipError {
  override name = 'PlacementError';
}

export class ShotError extends BattleshipError {
  override name = 'ShotError';
}

export class GameError extends BattleshipError {
  override name = 'GameError';
}

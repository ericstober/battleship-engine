import { describe, it, expect } from 'vitest';
import { DEFAULT_CONFIG, validateConfig, type GameConfig } from '../src/config';
import { ConfigError } from '../src/errors';

const withChanges = (changes: Partial<GameConfig>): GameConfig => ({
  ...DEFAULT_CONFIG,
  ...changes,
});
const ship = (id: string, length: number) => ({ id, name: id, length });

describe('validateConfig', () => {
  it('accepts the default config', () => {
    expect(() => validateConfig(DEFAULT_CONFIG)).not.toThrow();
  });

  it.each([0, -1, 2.5, NaN])('rejects board size %s', (size) => {
    expect(() => validateConfig(withChanges({ size }))).toThrow(ConfigError);
  });

  it('rejects an empty fleet', () => {
    expect(() => validateConfig(withChanges({ fleet: [] }))).toThrow(ConfigError);
  });

  it.each([0, -2, 1.5])('rejects ship length %s', (length) => {
    expect(() => validateConfig(withChanges({ fleet: [ship('a', length)] }))).toThrow(ConfigError);
  });

  it('rejects a ship longer than the board', () => {
    expect(() => validateConfig(withChanges({ size: 4, fleet: [ship('a', 5)] }))).toThrow(
      /length 5.*size is 4/,
    );
  });

  it('rejects duplicate ship ids', () => {
    expect(() => validateConfig(withChanges({ fleet: [ship('a', 2), ship('a', 3)] }))).toThrow(
      /duplicate/i,
    );
  });

  it('rejects a fleet with more cells than the board', () => {
    expect(() =>
      validateConfig(withChanges({ size: 2, fleet: [ship('a', 2), ship('b', 2), ship('c', 1)] })),
    ).toThrow(/needs 5 cells.*only has 4/);
  });
});

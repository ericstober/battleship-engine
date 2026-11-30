export interface Rng {
  /** Float in [0, 1). */
  next(): number;
  /** Integer in [0, maxExclusive). Throws RangeError unless maxExclusive is a positive integer. */
  int(maxExclusive: number): number;
  /** Uniformly random element. Throws RangeError on an empty array. */
  pick<T>(items: readonly T[]): T;
}

/**
 * Seeded PRNG (mulberry32). Same seed → same sequence, on every machine.
 * Not cryptographically secure — fine for games and simulations.
 */
export function createRng(seed: number): Rng {
  let state = seed >>> 0;

  const next = (): number => {
    state = (state + 0x6d2b79f5) | 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  const int = (maxExclusive: number): number => {
    if (!Number.isInteger(maxExclusive) || maxExclusive <= 0) {
      throw new RangeError(`int() needs a positive integer, got ${maxExclusive}`);
    }
    return Math.floor(next() * maxExclusive);
  };

  const pick = <T>(items: readonly T[]): T => {
    if (items.length === 0) {
      throw new RangeError('pick() needs a non-empty array');
    }
    // Safe: int() guarantees 0 <= index < items.length.
    return items[int(items.length)] as T;
  };

  return { next, int, pick };
}

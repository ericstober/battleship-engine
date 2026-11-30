import { describe, it, expect } from 'vitest';
import { createRng } from '../src/rng';

const take = (n: number, f: () => number) => Array.from({ length: n }, f);

describe('createRng', () => {
  it('is deterministic for the same seed', () => {
    const a = createRng(42),
      b = createRng(42);
    expect(take(1000, a.next)).toEqual(take(1000, b.next));
  });

  it('differs across seeds', () => {
    expect(take(10, createRng(1).next)).not.toEqual(take(10, createRng(2).next));
  });

  it('locks the algorithm output', () => {
    expect(take(3, createRng(12345).next)).toMatchInlineSnapshot(`
      [
        0.9797282677609473,
        0.3067522644996643,
        0.484205421525985,
      ]
    `);
  });

  it('next() stays in [0, 1)', () => {
    const rng = createRng(7);
    for (const x of take(10_000, rng.next)) {
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThan(1);
    }
  });

  it('int() is roughly uniform', () => {
    const rng = createRng(99);
    const counts = new Map<number, number>();
    for (let i = 0; i < 60_000; i++) {
      const k = rng.int(6);
      counts.set(k, (counts.get(k) ?? 0) + 1);
    }
    expect([...counts.keys()].sort()).toEqual([0, 1, 2, 3, 4, 5]);
    for (const c of counts.values()) expect(Math.abs(c - 10_000)).toBeLessThan(500);
  });

  it('int() rejects bad bounds', () => {
    const rng = createRng(1);
    for (const bad of [0, -3, 2.5, NaN]) expect(() => rng.int(bad)).toThrow(RangeError);
  });

  it('pick() returns members and rejects empty arrays', () => {
    const rng = createRng(3);
    const items = ['a', 'b', 'c'] as const;
    for (let i = 0; i < 100; i++) expect(items).toContain(rng.pick(items));
    expect(() => rng.pick([])).toThrow(RangeError);
  });
});

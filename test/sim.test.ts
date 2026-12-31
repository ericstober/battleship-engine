import { describe, it, expect } from 'vitest';
import { summarize } from '../src/sim/stats';
import { simulate, fleetSeed } from '../src/sim/simulate';
import { toCsv, toJson, SHOOTERS } from '../src/sim/bench';
import { randomShooter } from '../src/ai/random';
import { probabilityShooter } from '../src/ai/probability';
import { randomFleet } from '../src/fleet';
import { DEFAULT_CONFIG } from '../src/config';
import { createRng } from '../src/rng';

describe('summarize', () => {
  it('computes the stats of a small hand-checked sample', () => {
    const s = summarize([50, 40, 42, 61, 45, 44, 47, 43, 90, 48]);
    expect(s.games).toBe(10);
    expect(s.mean).toBe(51);
    expect(s.median).toBe(45); // 5th of 10 sorted values (nearest rank)
    expect(s.p90).toBe(61); // 9th of 10
    expect(s.min).toBe(40);
    expect(s.max).toBe(90);
    expect(Object.fromEntries(s.histogram)).toEqual({ 40: 4, 45: 3, 50: 1, 60: 1, 90: 1 });
  });

  it('histogram buckets add up to the game count', () => {
    const s = summarize(Array.from({ length: 100 }, (_, i) => 17 + i));
    expect([...s.histogram.values()].reduce((a, b) => a + b, 0)).toBe(100);
  });

  it('rejects an empty sample', () => {
    expect(() => summarize([])).toThrow(RangeError);
  });
});

describe('simulate', () => {
  it('is reproducible per seed', () => {
    const a = simulate(randomShooter, { games: 50, seed: 7 });
    const b = simulate(randomShooter, { games: 50, seed: 7 });
    expect(a.shots).toEqual(b.shots);
    expect(simulate(randomShooter, { games: 50, seed: 8 }).shots).not.toEqual(a.shots);
  });

  it('derives each game’s fleet from (seed, game) alone', () => {
    const fleet = (seed: number, game: number) =>
      randomFleet(DEFAULT_CONFIG, createRng(fleetSeed(seed, game)));
    expect(fleet(1, 0)).toEqual(fleet(1, 0));
    expect(fleet(1, 0)).not.toEqual(fleet(1, 1));
    expect(fleet(1, 0)).not.toEqual(fleet(2, 0));
  });

  it('pairs games fairly: probability beats random on (almost) every same fleet', () => {
    const random = simulate(randomShooter, { games: 100, seed: 3 }).shots;
    const prob = simulate(probabilityShooter, { games: 100, seed: 3 }).shots;
    const wins = prob.filter((s, i) => s < (random[i] ?? 0)).length;
    expect(wins).toBeGreaterThan(90);
  });

  it('rejects a bad game count', () => {
    expect(() => simulate(randomShooter, { games: 0, seed: 1 })).toThrow(RangeError);
  });
});

describe('bench output', () => {
  const results = SHOOTERS.map((s) => simulate(s, { games: 20, seed: 1 }));

  it('benchmarks all four AIs, in order', () => {
    expect(results.map((r) => r.shooter)).toEqual([
      'random',
      'hunt-target',
      'parity',
      'probability',
    ]);
  });

  it('CSV has a header and one row per histogram bucket', () => {
    const lines = toCsv(results).trim().split('\n');
    expect(lines[0]).toBe('shooter,bucket_start,bucket_end,games');
    const buckets = results.reduce((n, r) => n + r.stats.histogram.size, 0);
    expect(lines).toHaveLength(buckets + 1);
  });

  it('JSON round-trips with plain-object histograms', () => {
    const parsed = JSON.parse(toJson(results, 20, 1)) as {
      games: number;
      results: { shooter: string; histogram: Record<string, number> }[];
    };
    expect(parsed.games).toBe(20);
    expect(Object.values(parsed.results[0]?.histogram ?? {}).reduce((a, b) => a + b, 0)).toBe(20);
  });
});

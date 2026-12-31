/**
 * Benchmark CLI: npm run bench [-- --games 10000 --seed 2026]
 * Runs every AI against the same seeded fleets and writes bench/results.json and bench/results.csv.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import type { Shooter } from '../ai/shooter';
import { randomShooter } from '../ai/random';
import { huntTargetShooter } from '../ai/huntTarget';
import { parityShooter } from '../ai/parity';
import { probabilityShooter } from '../ai/probability';
import { simulate, type SimulationResult } from './simulate';
import { BUCKET } from './stats';

export const SHOOTERS: readonly Shooter[] = [
  randomShooter,
  huntTargetShooter,
  parityShooter,
  probabilityShooter,
];

/** One CSV row per (shooter, histogram bucket): easy to chart in a spreadsheet. */
export function toCsv(results: readonly SimulationResult[]): string {
  const lines = ['shooter,bucket_start,bucket_end,games'];
  for (const r of results) {
    for (const [start, count] of [...r.stats.histogram].sort((a, b) => a[0] - b[0])) {
      lines.push(`${r.shooter},${start},${start + BUCKET - 1},${count}`);
    }
  }
  return lines.join('\n') + '\n';
}

export function toJson(results: readonly SimulationResult[], games: number, seed: number): string {
  return JSON.stringify(
    {
      games,
      seed,
      results: results.map(({ shooter, stats, msPerGame }) => ({
        shooter,
        ...stats,
        histogram: Object.fromEntries(stats.histogram),
        msPerGame: Number(msPerGame.toFixed(3)),
      })),
    },
    null,
    2,
  );
}

function main() {
  const { values } = parseArgs({
    options: {
      games: { type: 'string', default: '10000' },
      seed: { type: 'string', default: '2026' },
    },
  });
  const games = Number(values.games);
  const seed = Number(values.seed);

  console.log(`Benchmarking ${SHOOTERS.length} AIs × ${games} games (seed ${seed})\n`);
  const results = SHOOTERS.map((shooter) => {
    const r = simulate(shooter, { games, seed });
    const { mean, median, p90, min, max } = r.stats;
    console.log(
      `${shooter.name.padEnd(12)} mean ${mean.toFixed(1).padStart(5)}  median ${median}  p90 ${p90}  ` +
        `range ${min}–${max}  (${r.msPerGame.toFixed(2)} ms/game)`,
    );
    return r;
  });

  mkdirSync('bench', { recursive: true });
  writeFileSync('bench/results.json', toJson(results, games, seed));
  writeFileSync('bench/results.csv', toCsv(results));
  console.log('\nWrote bench/results.json and bench/results.csv');
}

if (import.meta.url === `file://${process.argv[1]}`) main();

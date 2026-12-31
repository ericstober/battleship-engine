export type Stats = {
  readonly games: number;
  readonly mean: number;
  readonly median: number;
  readonly p90: number;
  readonly min: number;
  readonly max: number;
  /** Games per 5-shot bucket, keyed by the bucket's lower bound: 40 = 40–44 shots. */
  readonly histogram: ReadonlyMap<number, number>;
};

export const BUCKET = 5;

/** Nearest-rank percentile of an ascending-sorted list: the smallest value ≥ p% of games. */
function percentile(sorted: readonly number[], p: number): number {
  const rank = Math.max(1, Math.ceil((p / 100) * sorted.length));
  return sorted[rank - 1] ?? NaN;
}

export function summarize(shots: readonly number[]): Stats {
  if (shots.length === 0) throw new RangeError('summarize() needs at least one game');
  const sorted = [...shots].sort((a, b) => a - b);
  const histogram = new Map<number, number>();
  for (const s of sorted) {
    const bucket = Math.floor(s / BUCKET) * BUCKET;
    histogram.set(bucket, (histogram.get(bucket) ?? 0) + 1);
  }
  return {
    games: sorted.length,
    mean: sorted.reduce((a, b) => a + b, 0) / sorted.length,
    median: percentile(sorted, 50),
    p90: percentile(sorted, 90),
    min: sorted[0] ?? NaN,
    max: sorted.at(-1) ?? NaN,
    histogram,
  };
}

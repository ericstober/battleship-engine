import type { Coord, OpponentView } from '../types';
import type { Shooter } from './shooter';
import { requireUnfired } from './shooter';
import { coordKey, inBounds, neighbors, parseKey } from '../coord';

const AXES = [
  [0, 1], // horizontal
  [1, 0], // vertical
] as const;

const isHit = (view: OpponentView, c: Coord) => view.shots.get(coordKey(c))?.kind === 'hit';
const isOpen = (view: OpponentView, c: Coord) =>
  inBounds(c, view.size) && !view.shots.has(coordKey(c));

/** Hits on ships still afloat. Sunk ships are marked 'sunk', so they never show up here. */
export function unresolvedHits(view: OpponentView): Coord[] {
  return [...view.shots].filter(([, mark]) => mark.kind === 'hit').map(([key]) => parseKey(key));
}

/** Open cells at either end of every run of 2+ hits in a row or column. */
function lineEnds(view: OpponentView, hits: Coord[]): Coord[] {
  const ends: Coord[] = [];
  for (const h of hits) {
    for (const [dr, dc] of AXES) {
      // Only measure each run once, from its first cell.
      if (isHit(view, { row: h.row - dr, col: h.col - dc })) continue;

      let length = 1;
      while (isHit(view, { row: h.row + dr * length, col: h.col + dc * length })) length++;
      if (length < 2) continue;

      const before = { row: h.row - dr, col: h.col - dc };
      const after = { row: h.row + dr * length, col: h.col + dc * length };
      for (const end of [before, after]) if (isOpen(view, end)) ends.push(end);
    }
  }
  return ends;
}

/** Drop duplicates (two hits can share a neighbor) so no cell gets double the chance. */
const unique = (cells: Coord[]): Coord[] => [
  ...new Map(cells.map((c) => [coordKey(c), c])).values(),
];

/** Where to shoot when there are unresolved hits: extend a line if there is one, else any neighbor. */
export function targetCandidates(view: OpponentView): Coord[] {
  const hits = unresolvedHits(view);
  const ends = lineEnds(view, hits);
  if (ends.length > 0) return unique(ends);
  return unique(hits.flatMap((h) => neighbors(h, view.size).filter((n) => isOpen(view, n))));
}

/**
 * Hunt: fire at random until something is hit.
 * Target: work outward from unresolved hits, following a line once two hits line up.
 * Stateless: everything is re-derived from the view on each call.
 */
export const huntTargetShooter: Shooter = {
  name: 'hunt-target',
  nextShot: (view, rng) => {
    const candidates = targetCandidates(view);
    return rng.pick(candidates.length > 0 ? candidates : requireUnfired(view));
  },
};

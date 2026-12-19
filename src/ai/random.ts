import type { Shooter } from './shooter';
import { requireUnfired } from './shooter';

/** Baseline: a uniformly random unfired cell. Expect ~95 shots to win on a classic boards. */
export const randomShooter: Shooter = {
  name: 'random',
  nextShot: (view, rng) => rng.pick(requireUnfired(view)),
};

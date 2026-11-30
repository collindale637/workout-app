import type { Suggestion } from "./progression";

/*
  What the dock's weight and reps wheels start on for the next set of a lift (Collin, Nov 30, 2026):
  - Set 1: the suggestion (double progression from last time, or the starting estimate for a new lift).
  - Set 2 and later: the suggested reps again, with the weight you actually used on your last set today (if you
    changed it, that's the real weight for today). Before this, later sets copied your last set's reps too, so one
    short set (10 of 12) carried into every set after it.
  Weights are pounds.
*/

type Prev = { weight: number | null; reps: number | null };

export type PrefillArgs = {
  /** Your last working (non-warm-up) set of this exercise today, if any. */
  lastToday: Prev | undefined;
  /** The same set number last time (else the last set last time), if there's history. */
  sameSetLastTime: Prev | undefined;
  /** Today's suggestion from last time's sets, or null with no history. */
  suggestion: Suggestion | null;
  /** Starting-weight estimate for a lift you've never logged, or null. */
  estimate: number | null;
  repMin: number | null;
  repMax: number | null;
};

export function prefillSet(a: PrefillArgs): { weight: number | null; reps: number | null } {
  const target = a.repMax ?? a.repMin ?? null;
  const reps = a.suggestion?.reps ?? a.sameSetLastTime?.reps ?? target;
  if (a.lastToday) return { weight: a.lastToday.weight, reps: reps ?? a.lastToday.reps };
  const weight = a.suggestion && a.suggestion.weight !== null ? a.suggestion.weight : (a.sameSetLastTime?.weight ?? a.estimate ?? null);
  return { weight, reps };
}

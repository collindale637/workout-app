import type { Units } from "./db/types";

// Weights are stored in pounds and distances in miles; these convert for display and input.
const LB_PER_KG = 2.2046226218;
const KM_PER_MI = 1.609344;

export const toDisplayWeight = (lb: number, units: Units) =>
  units === "kg" ? Math.round((lb / LB_PER_KG) * 4) / 4 : Math.round(lb * 100) / 100;

export const fromDisplayWeight = (value: number, units: Units) =>
  units === "kg" ? Math.round(value * LB_PER_KG * 100) / 100 : value;

export const toDisplayDistance = (mi: number, units: Units) =>
  units === "kg" ? Math.round(mi * KM_PER_MI * 100) / 100 : Math.round(mi * 100) / 100;

export const fromDisplayDistance = (value: number, units: Units) =>
  units === "kg" ? value / KM_PER_MI : value;

export const weightUnit = (units: Units) => (units === "kg" ? "kg" : "lb");
export const distanceUnit = (units: Units) => (units === "kg" ? "km" : "mi");

/** Default plus/minus step for the weight buttons. */
/**
 * Two-handle cable lifts (cable crossover, cable flys, rear-delt crossovers): logged as the weight on one side's stack
 * (Collin, Nov 30, 2026), like dumbbells.
 */
export const isPerSide = (ex: { name: string } | null | undefined) =>
  Boolean(ex && /cable/i.test(ex.name) && /cross.?over|\bfl(y|ye|yes|ies)\b/i.test(ex.name) && !/one[- ]arm|single[- ]arm|curl/i.test(ex.name));

/**
 * The weight shown is per hand ("LB EACH"): a dumbbell in each hand, or one side of a two-handle cable lift.
 * Labels, and volume counts both sides.
 */
export const isPerHand = (ex: { name: string } | null | undefined) =>
  Boolean(ex && ((/dumbbell/i.test(ex.name) && !/one[- ]arm|single[- ]arm|goblet|pullover|concentration|one dumbbell|kickback|overhead.*extension/i.test(ex.name)) || isPerSide(ex)));

export const weightStep = (units: Units) => (units === "kg" ? 2.5 : 5);

/** Wheel number: "100", "102.5", "92.25". */
export const wheelNumber = (v: number) => (Number.isInteger(v) ? String(v) : String(Math.round(v * 100) / 100));

/**
 * Values for the dock's weight wheel, in display units: 0 to 1,000 lb (450 kg) in plate steps. A value off the
 * steps (typed 102.5) is slotted in so it can be shown. Bodyweight lifts start at BW (null) instead of 0; any
 * other lift starts with "—" (null) only while no weight is set.
 *
 * `keep`: an off-step value to keep on the wheel even after you scroll off it (the set's starting weight, e.g. a
 * suggested 47.5). Without it the list lost a row the moment you left 47.5, every row below shifted up one, and the
 * same finger position read one step heavier: one notch from 47.5 landed on 55, not 50 (Dec 2026).
 */
export function weightWheel(shown: number | null, bodyweight: boolean, units: Units, keep: number | null = null) {
  const step = weightStep(units);
  const max = units === "kg" ? 450 : 1000;
  const grid: number[] = [];
  for (let v = bodyweight ? step : 0; v <= max + 1e-9; v += step) grid.push(Math.round(v * 100) / 100);
  for (const extra of [shown, keep]) {
    if (extra !== null && extra > 0 && !grid.some((g) => Math.abs(g - extra) < 1e-6)) grid.push(extra);
  }
  grid.sort((a, b) => a - b);
  const values: (number | null)[] = bodyweight || shown === null ? [null, ...grid] : grid;
  const index = shown === null || (bodyweight && shown === 0) ? 0 : values.findIndex((v) => v !== null && Math.abs(v - shown) < 1e-6);
  return { values, index: Math.max(0, index) };
}

/** Values for the reps wheel: 1 to 50 (plus any typed value above that), with "—" (null) only while unset. */
export function repsWheel(reps: number | null) {
  const grid = Array.from({ length: 50 }, (_, i) => i + 1);
  if (reps !== null && reps > 50) grid.push(reps);
  const values: (number | null)[] = reps === null || reps < 1 ? [null, ...grid] : grid;
  const index = reps === null || reps < 1 ? 0 : values.indexOf(reps);
  return { values, index: Math.max(0, index) };
}

/**
 * Values for the seconds wheel (timed holds): 1 s steps to a minute, then 5 s steps to 5 minutes. A timed or typed value
 * off those steps (47 s, 6:10) is slotted in so the wheel can land on it. "—" (null) only while unset.
 */
export function secondsWheel(sec: number | null) {
  const grid = [...Array.from({ length: 60 }, (_, i) => i + 1), ...Array.from({ length: 48 }, (_, i) => 65 + i * 5)];
  if (sec !== null && sec >= 1 && !grid.includes(sec)) {
    grid.push(sec);
    grid.sort((a, b) => a - b);
  }
  const values: (number | null)[] = sec === null || sec < 1 ? [null, ...grid] : grid;
  const index = sec === null || sec < 1 ? 0 : values.indexOf(sec);
  return { values, index: Math.max(0, index) };
}

/** "185", "92.5", "BW" */
/** Axis label: whole numbers, with one decimal only when the tick needs it (180.5). */
export function formatTick(v: number) {
  return Math.abs(v - Math.round(v)) < 0.05 ? String(Math.round(v)) : v.toFixed(1);
}

export function formatWeight(lb: number | null, units: Units) {
  if (lb === null || lb === undefined) return "BW";
  const v = toDisplayWeight(lb, units);
  return Number.isInteger(v) ? String(v) : v.toFixed(v * 10 === Math.round(v * 10) ? 1 : 2);
}

/** 3725 -> "1:02:05", 605 -> "10:05" */
export function formatDuration(totalSec: number) {
  const s = Math.max(0, Math.floor(totalSec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const mm = h ? String(m).padStart(2, "0") : String(m);
  return `${h ? `${h}:` : ""}${mm}:${String(sec).padStart(2, "0")}`;
}

/** Total weight moved: sum of weight × reps for working and drop sets (pounds). */
export function volumeLb(sets: { weight: number | null; reps: number | null; type: string }[]) {
  return sets.reduce((sum, s) => (s.type === "warmup" ? sum : sum + (s.weight ?? 0) * (s.reps ?? 0)), 0);
}

/**
 * Weight moved across a workout's sets, counting both dumbbells on per-hand lifts (the weight logged is per
 * dumbbell). `wexs` maps each set to its exercise; `perHand` says which exercises are per-hand.
 * Bodyweight sets have no external load, so they add nothing (see `hasBodyweightSets`).
 */
export function volumeBy(
  sets: { workout_exercise_id: string; weight: number | null; reps: number | null; type: string }[],
  wexs: { id: string; exercise_id: string }[],
  perHand: (exerciseId: string) => boolean,
) {
  const exOf = new Map(wexs.map((w) => [w.id, w.exercise_id]));
  return sets.reduce((sum, s) => {
    if (s.type === "warmup") return sum;
    const ex = exOf.get(s.workout_exercise_id);
    return sum + (s.weight ?? 0) * (s.reps ?? 0) * (ex && perHand(ex) ? 2 : 1);
  }, 0);
}

/** Any working set done with no added weight (push-ups, pull-ups): volume doesn't count your bodyweight. */
export const hasBodyweightSets = (sets: { weight: number | null; reps: number | null; type: string }[]) =>
  sets.some((s) => s.type !== "warmup" && !(s.weight ?? 0) && (s.reps ?? 0) > 0);

export const VOLUME_NOTE = "Weight moved counts added weight (both dumbbells), not your bodyweight.";

/** An estimated max, rounded to a whole pound (or half kilo): the decimals are noise. */
export const formatMax = (lb: number, units: Units) =>
  units === "kg" ? String(Math.round((lb / LB_PER_KG) * 2) / 2) : String(Math.round(lb));

/** Epley estimated one-rep max. */
export const estimate1RM = (weight: number, reps: number) => (reps <= 1 ? weight : weight * (1 + reps / 30));

// Height is stored in inches (like weights in lb); these convert for display and input.
const CM_PER_IN = 2.54;

export const inchesToCm = (inches: number) => Math.round(inches * CM_PER_IN * 10) / 10;
export const cmToInches = (cm: number) => Math.round((cm / CM_PER_IN) * 10) / 10;

/** 70.5 -> { ft: 5, inch: 10.5 } */
export function splitFeetInches(inches: number) {
  const ft = Math.floor(inches / 12);
  return { ft, inch: Math.round((inches - ft * 12) * 10) / 10 };
}

/** 70.5 -> `5'10.5"` (lb users) or "179 cm" (kg users). */
export function formatHeight(inches: number | null, units: Units) {
  if (inches === null || inches === undefined) return "";
  if (units === "kg") return `${Math.round(inches * CM_PER_IN)} cm`;
  const { ft, inch } = splitFeetInches(inches);
  return `${ft}'${Number.isInteger(inch) ? inch : inch.toFixed(1)}"`;
}

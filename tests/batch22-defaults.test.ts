import { describe, expect, it } from "vitest";
import { prefillSet } from "@/lib/set-prefill";
import { bestE1rmOf, estimateStarting, estimateStartingWeight, strengthProfile, type LiftInfo, type StartingProfile } from "@/lib/starting-weights";
import { isPerHand, isPerSide } from "@/lib/units";

const needs = (...ids: string[]) => ids.map((equipment_id) => ({ exercise_id: "x", option_group: 0, equipment_id }));
const man: StartingProfile = { bodyweightLb: 180, heightIn: 70, sex: "male", experience: "intermediate" };

const bench: LiftInfo = { name: "Barbell Bench Press", pattern: "horizontal_push", primaryMuscles: ["chest"], needs: needs("barbell", "flat_bench"), gymRows: null };
const inclineDb: LiftInfo = { name: "Incline Dumbbell Press", pattern: "horizontal_push", primaryMuscles: ["chest"], needs: needs("dumbbells", "adjustable_bench"), gymRows: null };
const squat: LiftInfo = { name: "Barbell Squat", pattern: "squat", primaryMuscles: ["quads"], needs: needs("barbell", "power_rack"), gymRows: null };
const legPress: LiftInfo = { name: "Leg Press", pattern: "squat", primaryMuscles: ["quads"], needs: needs("leg_press"), gymRows: null };
const crossover: LiftInfo = { name: "Cable Crossover", pattern: "isolation", primaryMuscles: ["chest"], needs: needs("cable_crossover", "cable_pulley"), gymRows: null };

describe("prefillSet: the wheels start on the suggestion", () => {
  const sug = { weight: 100, reps: 8, change: "up" as const, from: 95 };
  it("set 1 is the suggestion", () => {
    expect(prefillSet({ lastToday: undefined, sameSetLastTime: { weight: 95, reps: 10 }, suggestion: sug, estimate: null, repMin: 8, repMax: 10 })).toEqual({ weight: 100, reps: 8 });
  });
  it("set 1 of a new lift is the estimate at the top of the range", () => {
    expect(prefillSet({ lastToday: undefined, sameSetLastTime: undefined, suggestion: null, estimate: 40, repMin: 12, repMax: 12 })).toEqual({ weight: 40, reps: 12 });
  });
  it("later sets keep today's weight but go back to the suggested reps", () => {
    expect(prefillSet({ lastToday: { weight: 105, reps: 6 }, sameSetLastTime: { weight: 95, reps: 10 }, suggestion: sug, estimate: null, repMin: 8, repMax: 10 })).toEqual({ weight: 105, reps: 8 });
    // A new lift: a short first set (10 of 12) doesn't carry into set 2.
    expect(prefillSet({ lastToday: { weight: 40, reps: 10 }, sameSetLastTime: undefined, suggestion: null, estimate: null, repMin: 12, repMax: 12 })).toEqual({ weight: 40, reps: 12 });
  });
  it("with no target or suggestion, later sets copy your last reps", () => {
    expect(prefillSet({ lastToday: { weight: 50, reps: 9 }, sameSetLastTime: undefined, suggestion: null, estimate: null, repMin: null, repMax: null })).toEqual({ weight: 50, reps: 9 });
  });
});

describe("strength from other lifts", () => {
  const est = (lift: LiftInfo, strength: ReturnType<typeof strengthProfile> | null, who: StartingProfile | null = man) =>
    estimateStarting({ ...lift, repMin: 8, repMax: 10, who, strength });

  it("bestE1rmOf uses Epley on working sets of up to 15 reps", () => {
    expect(bestE1rmOf([{ weight: 200, reps: 5, type: "working" }, { weight: 100, reps: 20, type: "working" }, { weight: 300, reps: 3, type: "warmup" }])).toBeCloseTo(233.33, 1);
    expect(bestE1rmOf([{ weight: 225, reps: 1, type: "working" }])).toBe(225);
  });

  it("a stronger-than-expected bench raises a new dumbbell press estimate", () => {
    const base = est(inclineDb, null)!.weight;
    const strong = strengthProfile([{ ...bench, e1rm: 280 }], man); // model says ~180
    const e = est(inclineDb, strong)!;
    expect(e.fromLifts).toBe(true);
    expect(e.weight).toBeGreaterThan(base);
    const weak = strengthProfile([{ ...bench, e1rm: 110 }], man);
    expect(est(inclineDb, weak)!.weight).toBeLessThan(base);
  });

  it("uses the same kind first, then the same half of the body, and only partly the other half", () => {
    const p = strengthProfile([{ ...bench, e1rm: 270 }], man);
    expect(p.byKind.get("bench")).toBeCloseTo(1.5, 2);
    expect(p.upper).toBeCloseTo(1.5, 2);
    expect(p.lower).toBeNull();
    const base = est(legPress, null)!.weight;
    const fromUpper = est(legPress, p)!.weight;
    expect(fromUpper).toBeGreaterThan(base);
    // Partial: less than the full 1.5× (allowing for rounding to 5s).
    expect(fromUpper).toBeLessThan(base * 1.5);
    // A logged squat beats the upper-body signal for leg press.
    const withSquat = strengthProfile([{ ...bench, e1rm: 270 }, { ...squat, e1rm: 225 }], man);
    expect(withSquat.lower).toBeCloseTo(1, 2);
    expect(Math.abs(est(legPress, withSquat)!.weight - base)).toBeLessThanOrEqual(10);
  });

  it("works without a bodyweight once other lifts are logged", () => {
    const p = strengthProfile([{ ...bench, e1rm: 225 }], null);
    expect(estimateStartingWeight({ ...inclineDb, repMin: 8, repMax: 10, who: null, strength: null })).toBeNull();
    const w = estimateStartingWeight({ ...inclineDb, repMin: 8, repMax: 10, who: null, strength: p })!;
    expect(w).toBeGreaterThan(20);
    expect(w).toBeLessThan(80);
    // Same answer whatever the bodyweight: it cancels out.
    const withBw = estimateStartingWeight({ ...inclineDb, repMin: 8, repMax: 10, who: { ...man, bodyweightLb: 240, heightIn: 76 }, strength: strengthProfile([{ ...bench, e1rm: 225 }], { ...man, bodyweightLb: 240, heightIn: 76 }) })!;
    expect(withBw).toBe(w);
  });

  it("caps silly ratios", () => {
    const p = strengthProfile([{ ...bench, e1rm: 5000 }], man);
    expect(p.byKind.get("bench")).toBe(2.5);
  });
});

describe("two-handle cable lifts are per side", () => {
  it("recognizes cable crossovers and flys, not single-arm or curls", () => {
    for (const n of ["Cable Crossover", "Low-to-High Cable Fly", "Incline Cable Flye", "Flat Bench Cable Flyes", "Cable Rear Delt Fly", "Reverse Cable Crossover"]) expect(isPerSide({ name: n }), n).toBe(true);
    for (const n of ["Single-Arm Cable Fly", "One-Arm Cable Fly", "Cable Crossover Curl", "Cable Row", "Pec Deck", "Dumbbell Fly"]) expect(isPerSide({ name: n }), n).toBe(false);
    expect(isPerHand({ name: "Cable Crossover" })).toBe(true); // "LB EACH"
  });

  it("halves the cable crossover estimate to one side", () => {
    const perSide = estimateStartingWeight({ ...crossover, repMin: 12, repMax: 12, who: man })!;
    const pecDeck = estimateStartingWeight({ name: "Cable Chest Press", pattern: "horizontal_push", primaryMuscles: ["chest"], needs: needs("cable_crossover"), gymRows: null, repMin: 12, repMax: 12, who: man });
    expect(perSide).toBeGreaterThanOrEqual(10);
    expect(perSide).toBeLessThanOrEqual(30);
    expect(pecDeck).not.toBe(perSide);
  });
});

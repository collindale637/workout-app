import { describe, expect, it } from "vitest";
import { weightWheel } from "@/lib/units";

/*
  Dec 2026: "weight logged differently than what is selected." One cause: when the set started on a weight off the
  5 lb steps (47.5), scrolling off it removed its row, every row below moved up one, and the wheel jumped a notch.
  `keep` holds the set's starting weight on the list so the rows never move while you scroll.
*/
describe("weight wheel rows stay put while you scroll", () => {
  it("keeps the starting weight's row after you scroll off it", () => {
    const start = weightWheel(47.5, false, "lb", 47.5);
    const after = weightWheel(50, false, "lb", 47.5);
    expect(after.values).toEqual(start.values);
    expect(after.index).toBe(start.index + 1);
    expect(after.values[after.index]).toBe(50);
  });

  it("without keep the list shrinks by a row (the old behaviour this guards against)", () => {
    const start = weightWheel(47.5, false, "lb");
    const after = weightWheel(50, false, "lb");
    expect(after.values.length).toBe(start.values.length - 1);
    // The row one below 47.5 used to be 50; in the new list that same row is 55.
    expect(after.values[start.index + 1]).toBe(55);
  });

  it("holds both a typed value and the starting value", () => {
    const w = weightWheel(102.5, false, "lb", 47.5);
    expect(w.values).toContain(47.5);
    expect(w.values).toContain(102.5);
    expect(w.values[w.index]).toBe(102.5);
  });

  it("an on-step keep changes nothing", () => {
    expect(weightWheel(50, false, "lb", 45).values).toEqual(weightWheel(50, false, "lb").values);
  });

  it("bodyweight lifts still start at BW", () => {
    const w = weightWheel(null, true, "lb", null);
    expect(w.values[0]).toBeNull();
    expect(w.index).toBe(0);
  });
});

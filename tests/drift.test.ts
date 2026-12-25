import { describe, expect, it } from "vitest";
import { driftAdjustedLevel, driftAdjustedP90, estimate, type Profile } from "@/lib/model";
import ev from "@/model/evaluation.json";

const example: Profile = { age: 52, female: true, region: 3, income: 4, coverage: "private", health: 3, mental: 2, conditions: ["HIBPDX", "CHOLDX"] };

describe("drift-adjusted cushion", () => {
  it("finds the stated level that covered 9 in 10 in the 2023 test year", () => {
    const lv = driftAdjustedLevel(ev.calibration);
    // stated 90% covered 88.58%, stated 92.5% covered 91.25%: interpolating to 90% gives about 91.3%
    expect(lv).toBeGreaterThan(0.912);
    expect(lv).toBeLessThan(0.915);
  });
  it("interpolates exactly on a made-up curve and falls back when the target is never crossed", () => {
    expect(driftAdjustedLevel([{ level: 0.8, observed: 0.7 }, { level: 0.9, observed: 0.8 }, { level: 1, observed: 0.95 }], 0.9)).toBeCloseTo(0.9667, 3);
    expect(driftAdjustedLevel([{ level: 0.9, observed: 0.95 }], 0.9)).toBe(0.9);
  });
  it("is at least the stated 9-in-10 cushion", () => {
    expect(driftAdjustedP90(example, driftAdjustedLevel(ev.calibration))).toBeGreaterThanOrEqual(estimate(example).cushions.p90);
  });
});

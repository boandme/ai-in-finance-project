import { describe, expect, it } from "vitest";
import { estimate, whatMoves, type Profile } from "@/lib/model";

const example: Profile = { age: 52, female: true, region: 3, income: 4, coverage: "private", health: 3, mental: 2, conditions: ["HIBPDX", "CHOLDX"] };

describe("what moves the cushion", () => {
  it("starts from the person's own 9-in-10 cushion", () => {
    expect(whatMoves(example).p90).toBe(estimate(example).cushions.p90);
  });
  it("lists only answers that change the group, largest change first, each with its own group's amount", () => {
    const m = whatMoves(example);
    expect(m.rows.length).toBeGreaterThan(0);
    for (let k = 1; k < m.rows.length; k++) expect(Math.abs(m.rows[k - 1].diff)).toBeGreaterThanOrEqual(Math.abs(m.rows[k].diff));
    for (const r of m.rows) { expect(r.diff).not.toBe(0); expect(r.p90 - m.p90).toBe(r.diff); expect(r.n).toBeGreaterThan(0); }
  });
  it("never suggests a different coverage type", () => {
    for (const r of whatMoves(example).rows) expect(r.change).not.toMatch(/coverage|Medicaid|Medicare|uninsured/i);
  });
  it("leaving a condition off can only use conditions the person has", () => {
    const rows = whatMoves(example).rows.filter((r) => r.change.startsWith("without"));
    for (const r of rows) expect(["without high blood pressure", "without high cholesterol"]).toContain(r.change);
  });
});
